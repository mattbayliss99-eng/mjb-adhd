import { useEffect } from "react";
import { pickRoast } from "@/data/roasts";
import { playTone } from "@/lib/audio";
import { stepReminder } from "@/lib/alarm-engine";
import { refreshPrivate, todayKey, useHydrated, usePrivate, type Alarm } from "@/lib/session";

function announce(alarm: Alarm, roast: string) {
  if (alarm.silent) return;
  try {
    playTone(alarm.tone);
    navigator.vibrate?.([200, 100, 200]);
  } catch {
    // A blocked audio or vibration API must not suppress the visible alert.
  }
  try {
    if (alarm.speak && "speechSynthesis" in window) {
      const speech = new SpeechSynthesisUtterance(roast);
      speech.lang = "en-GB";
      window.speechSynthesis.speak(speech);
    }
  } catch {
    // Speech may be unavailable.
  }
  try {
    if (document.hidden && "Notification" in window && Notification.permission === "granted") {
      new Notification(alarm.label, { body: roast, tag: alarm.id, icon: "/media/mjb-emblem.jpg" });
    }
  } catch {
    // Only use existing notification permission where supported.
  }
}

export function AlarmWatch() {
  const hydrated = useHydrated();
  useEffect(() => {
    if (!hydrated) return;
    let active = true;
    let pending = false;

    function evaluateLatest() {
      if (!active) return;
      refreshPrivate();
      const state = usePrivate.getState();
      const alerts: [Alarm, string][] = [];
      const now = Date.now();
      const alarms = state.alarms.map((original) => {
        if (state.groups.some((g) => g.id === original.groupId && g.paused)) return original;
        const { alarm, fired } = stepReminder(original, now);
        if (!fired) return alarm;
        const roast = pickRoast(original);
        alerts.push([original, roast]);
        return { ...alarm, roast, late: fired.late, lastFiredDate: todayKey() };
      });
      if (alarms.some((alarm, i) => alarm !== state.alarms[i])) usePrivate.setState({ alarms });
      for (const [alarm, roast] of alerts) announce(alarm, roast);
    }

    // Only contend for a lock when there is something to commit. The winner
    // persists the next timestamp before sounding, so subsequent tabs see it.
    function tick() {
      if (!active || pending) return;
      const { alarms, groups } = usePrivate.getState();
      const now = Date.now();
      const needsWork = alarms.some((a) => {
        if (!a.enabled || groups.some((g) => g.id === a.groupId && g.paused)) return false;
        if (a.status === "due") return a.retryAt != null && a.retryAt <= now && !!a.retryMinutes;
        return (a.snoozeUntil ?? a.nextAt ?? 0) <= now;
      });
      if (!needsWork) return;
      function foregroundOnly() {
        if (!document.hidden && document.hasFocus()) evaluateLatest();
      }
      try {
        if (!navigator.locks?.request) return foregroundOnly();
        pending = true;
        void navigator.locks
          .request("mjb-reminder-clock", { ifAvailable: true }, (lock) => {
            if (lock) evaluateLatest();
          })
          .catch(foregroundOnly)
          .finally(() => {
            pending = false;
          });
      } catch {
        // Access to the lock manager can itself be blocked by browser policy.
        pending = false;
        foregroundOnly();
      }
    }

    function wake() {
      refreshPrivate();
      tick();
    }
    wake();
    const id = window.setInterval(tick, 1000);
    document.addEventListener("visibilitychange", wake);
    window.addEventListener("focus", wake);
    window.addEventListener("pageshow", wake);
    return () => {
      active = false;
      window.clearInterval(id);
      document.removeEventListener("visibilitychange", wake);
      window.removeEventListener("focus", wake);
      window.removeEventListener("pageshow", wake);
    };
  }, [hydrated]);
  return null;
}
