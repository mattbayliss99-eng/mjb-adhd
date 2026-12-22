/**
 * Pure alarm scheduling. Replaces alarm-watch.tsx's approach of comparing
 * `alarm.time === "HH:MM"` once a second, which silently MISSES an alarm if
 * the tab is throttled/backgrounded during that minute (browsers clamp timers
 * in hidden tabs to ≥1 min, and freeze them entirely on mobile).
 *
 * Here every alarm stores an absolute `nextAt` timestamp. On each tick — and
 * on `visibilitychange`/`focus`/`pageshow` — anything with nextAt <= now fires,
 * flagged `late` if it was missed by more than LATE_MS. No minute is ever lost.
 * DST-safe: uses local wall-clock construction via Date#setHours.
 */
export const LATE_MS = 90_000;

export type Schedulable = {
  id: string;
  time: string; // "HH:MM" local
  enabled: boolean;
  /** Optional ISO weekdays 1–7 (Mon–Sun). Empty/undefined = every day. */
  days?: readonly number[];
  nextAt: number | null;
  snoozeUntil: number | null;
};

export function nextFireAt(alarm: Pick<Schedulable, "time" | "days">, after: number): number {
  const [h, m] = alarm.time.split(":").map(Number);
  const d = new Date(after);
  for (let i = 0; i < 8; i += 1) {
    const c = new Date(d.getFullYear(), d.getMonth(), d.getDate() + i, h, m, 0, 0);
    const iso = ((c.getDay() + 6) % 7) + 1;
    // Some existing browser stores imported Sunday as 0 before backup validation was corrected.
    const allowed = !alarm.days?.length || alarm.days.includes(iso) || (iso === 7 && alarm.days.includes(0));
    if (c.getTime() > after && allowed) return c.getTime();
  }
  throw new Error(`No valid day for alarm at ${alarm.time}`);
}

export type Firing = { id: string; late: boolean; dueAt: number };

/** Returns which alarms fire now and the patched schedule. Never mutates input. */
export function evaluate<T extends Schedulable>(alarms: readonly T[], now: number): { fired: Firing[]; next: T[] } {
  const fired: Firing[] = [];
  const next = alarms.map((a) => {
    if (!a.enabled) return a;
    if (a.nextAt == null && a.snoozeUntil == null) return { ...a, nextAt: nextFireAt(a, now) };
    const due = a.snoozeUntil ?? a.nextAt!;
    if (now < due) return a;
    fired.push({ id: a.id, late: now - due > LATE_MS, dueAt: due });
    // Schedule the following occurrence from the due time, not "now", so a
    // device asleep for 3 days fires once (late), not three times.
    return { ...a, snoozeUntil: null, nextAt: nextFireAt(a, Math.max(due, now - 1)) };
  });
  return { fired, next };
}

export function snooze<T extends Schedulable>(alarm: T, now: number, minutes = 5): T {
  return { ...alarm, snoozeUntil: now + minutes * 60_000, ...("retryAt" in alarm ? { retryAt: null } : {}) };
}

export function describeIn(ms: number): string {
  const m = Math.max(0, Math.round(ms / 60_000));
  if (m < 1) return "in under a minute";
  if (m < 60) return `in ${m} min`;
  const h = Math.floor(m / 60);
  return m % 60 ? `in ${h}h ${m % 60}m` : `in ${h}h`;
}

export const RETRY_MINUTES = [1, 5, 10, 15, 30] as const;
export type RetryMinutes = (typeof RETRY_MINUTES)[number];

export type ReminderOptions = {
  /** Missing on older reminders, which recur and play a tone as before. */
  once?: boolean;
  silent?: boolean;
  retryMinutes?: RetryMinutes;
  retryAt?: number | null;
};

type Reminder = Schedulable & ReminderOptions & { status: string };

/** One automatic retry per alert. A manual snooze starts a fresh alert. */
export function stepReminder<T extends Reminder>(alarm: T, now: number) {
  if (!alarm.enabled) return { alarm };
  if (alarm.status === "due") {
    const at = alarm.retryAt;
    if (at == null || !alarm.retryMinutes || at > now) return { alarm };
    return { alarm: { ...alarm, retryAt: null }, fired: { dueAt: at, late: now - at > LATE_MS } };
  }
  const { next, fired } = evaluate([alarm], now);
  if (!fired.length) return { alarm: next[0] };
  return {
    alarm: {
      ...next[0],
      status: "due" as const,
      nextAt: alarm.once ? null : next[0].nextAt,
      retryAt: alarm.retryMinutes ? now + alarm.retryMinutes * 60_000 : null,
    },
    fired: fired[0],
  };
}

export function finishReminder(alarm: Reminder, status: "dismissed" | "completed", now: number) {
  return {
    enabled: !alarm.once && alarm.enabled,
    nextAt: alarm.once ? null : nextFireAt(alarm, now),
    status,
    retryAt: null,
    snoozeUntil: null,
    snoozes: 0,
    roast: undefined,
    late: false,
  };
}
