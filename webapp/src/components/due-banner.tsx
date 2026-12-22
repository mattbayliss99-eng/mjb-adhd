import { useEffect, useState } from "react";
import { todayKey, usePrivate } from "@/lib/session";
import { finishReminder, snooze } from "@/lib/alarm-engine";
import { DONE_PRAISE } from "@/data/roasts";

export function DueBanner() {
  const alarms = usePrivate((state) => state.alarms);
  const patchAlarm = usePrivate((state) => state.patchAlarm);
  const [praise, setPraise] = useState<string | null>(null);
  const groups = usePrivate((state) => state.groups);
  const due = alarms.filter(
    (alarm) =>
      alarm.enabled &&
      alarm.status === "due" &&
      !groups.some((group) => group.id === alarm.groupId && group.paused),
  );
  useEffect(() => {
    if (!praise) return;
    const timer = window.setTimeout(() => setPraise(null), 4000);
    return () => window.clearTimeout(timer);
  }, [praise]);
  if (due.length === 0 && !praise) return null;
  return (
    <div
      className="no-print sticky top-14 z-30 max-h-[48dvh] overflow-y-auto border-b border-line-strong bg-surface-2 px-4 py-3 [overflow-wrap:anywhere]"
      role={due.length ? "alert" : "status"}
    >
      {praise ? <p className="m-0 font-serif text-2xl text-ink">{praise}</p> : null}
      {due.map((alarm) => (
        <div key={alarm.id} className="mb-3 last:mb-0">
          <p className="kicker m-0">
            {alarm.late ? "Delayed reminder" : "Reminder"}
            {alarm.retryAt
              ? " · one more alert at " +
                new Date(alarm.retryAt).toLocaleTimeString("en-GB", {
                  hour: "2-digit",
                  minute: "2-digit",
                })
              : ""}
          </p>
          <p className="m-0 font-serif text-2xl text-ink">{alarm.label}</p>
          {alarm.roast ? <p className="mt-1 text-sm text-muted">{alarm.roast}</p> : null}
          <div className="mt-2 flex flex-wrap gap-2">
            <button
              type="button"
              className="btn"
              onClick={() =>
                patchAlarm(alarm.id, {
                  ...snooze(alarm, Date.now()),
                  status: "snoozed",
                  snoozes: alarm.snoozes + 1,
                  roast: undefined,
                })
              }
            >
              Snooze 5 min
            </button>
            <button
              type="button"
              className="btn"
              onClick={() =>
                patchAlarm(alarm.id, {
                  ...finishReminder(alarm, "dismissed", Date.now()),
                  lastActionDate: todayKey(),
                })
              }
            >
              Dismiss
            </button>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => {
                const line = DONE_PRAISE[alarm.snoozes % DONE_PRAISE.length];
                setPraise(line);
                patchAlarm(alarm.id, {
                  ...finishReminder(alarm, "completed", Date.now()),
                  lastActionDate: todayKey(),
                });
              }}
            >
              Done it
            </button>
          </div>
        </div>
      ))}
    </div>
  );
}
