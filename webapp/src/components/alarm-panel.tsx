import { useRef, useState } from "react";
import { AlarmClock, Volume2 } from "lucide-react";
import { PRESETS, type Mood } from "@/data/roasts";
import { playTone } from "@/lib/audio";
import { askToKeepData, makeAlarm, reminderId } from "@/lib/make-alarm";
import { finishReminder, nextFireAt, RETRY_MINUTES, type RetryMinutes } from "@/lib/alarm-engine";
import { readReminder } from "@/lib/reminder-text";
import {
  COLOURS,
  clockKey,
  shiftTime,
  todayKey,
  usePrivate,
  usePrefs,
  type Alarm,
  type ToneName,
} from "@/lib/session";
import { AlarmDictation } from "./alarm-dictation";

const TONES = { chime: "Chime", pulse: "Pulse", bell: "Bell" };
const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

function defaultTime() {
  const date = new Date();
  date.setMinutes(date.getMinutes() + 15 - (date.getMinutes() % 15), 0, 0);
  return clockKey(date);
}

function fresh() {
  return { ...makeAlarm({ label: "", time: defaultTime(), mood: "gentle" }), once: true };
}

function when(at: number) {
  const date = new Date(at);
  const now = new Date();
  const tomorrow = new Date(now);
  tomorrow.setDate(now.getDate() + 1);
  const day =
    todayKey(date) === todayKey(now)
      ? "Today"
      : todayKey(date) === todayKey(tomorrow)
        ? "Tomorrow"
        : date.toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" });
  return day + " at " + clockKey(date);
}

function repeatName(alarm: Alarm) {
  if (alarm.once) return "Once";
  if (!alarm.days?.length) return "Every day";
  if (alarm.days.join() === "1,2,3,4,5") return "Weekdays";
  return alarm.days.map((day) => DAYS[(day || 7) - 1]).join(", ");
}

function schedule(draft: Alarm, time: string): Alarm {
  return {
    ...draft,
    time,
    enabled: true,
    status: "scheduled",
    nextAt: nextFireAt({ ...draft, time }, Date.now()),
    snoozeUntil: null,
    retryAt: null,
    snoozes: 0,
    late: false,
    roast: undefined,
    lastActionDate: null,
    lastFiredDate: null,
  };
}

function alertName(alarm: Alarm) {
  return alarm.silent ? "On-screen only" : TONES[alarm.tone] + (alarm.speak ? " + speech" : "");
}

export function AlarmPanel() {
  const light = usePrefs((s) => s.theme === "ink");
  const alarms = usePrivate((s) => s.alarms);
  const groups = usePrivate((s) => s.groups);
  const upsert = usePrivate((s) => s.upsertAlarm);
  const patch = usePrivate((s) => s.patchAlarm);
  const remove = usePrivate((s) => s.removeAlarm);
  const rename = usePrivate((s) => s.renameGroup);
  const pause = usePrivate((s) => s.toggleGroup);
  const [draft, setDraft] = useState<Alarm>(fresh);
  const [listening, setListening] = useState(false);
  const [literal, setLiteral] = useState(false);
  const [message, setMessage] = useState("");
  const [copies, setCopies] = useState(3);
  const [interval, setIntervalMinutes] = useState(60);
  const heading = useRef<HTMLHeadingElement>(null);
  const advanced = useRef<HTMLDetailsElement>(null);
  const existing = alarms.find((a) => a.id === draft.id);
  const command = literal ? { label: draft.label.trim() } : readReminder(draft.label);
  const time = command.time ?? draft.time;
  const valid =
    !command.error && /^([01]\d|2[0-3]):[0-5]\d$/.test(time) && command.label.length <= 200;
  const group = groups.find((g) => g.id === draft.groupId);
  function scheduleUnchanged(current: Alarm | undefined) {
    return (
      current?.enabled &&
      current.time === time &&
      !!current.once === !!draft.once &&
      current.days?.join() === draft.days?.join()
    );
  }
  const unchanged = scheduleUnchanged(existing);
  const next = valid
    ? (unchanged && (existing?.snoozeUntil ?? existing?.nextAt)) ||
      nextFireAt({ ...draft, time }, Date.now())
    : null;

  function update(change: Partial<Alarm>) {
    setMessage("");
    setDraft((previous) => ({ ...previous, ...change }));
  }
  function setCommand(label: string) {
    setLiteral(false);
    update({ label });
  }
  function start(alarm?: Alarm) {
    setDraft(alarm ? { ...alarm, days: alarm.days?.map((day) => day || 7) } : fresh());
    setLiteral(Boolean(alarm));
    setMessage("");
    if (advanced.current) advanced.current.open = false;
    heading.current?.focus({ preventScroll: true });
    heading.current?.scrollIntoView({ block: "start" });
  }
  function save(count = 1) {
    if (listening || !valid || !group || !next) return;
    const name = command.label || "Reminder";
    if (count !== 1 && (name.length > 196 || !Number.isInteger(count) || count < 2 || count > 5)) {
      setMessage("Use a shorter name and choose 2 to 5 copies.");
      return;
    }
    const current = usePrivate.getState().alarms.find((a) => a.id === draft.id);
    const candidate = {
      ...draft,
      label: name,
      time,
      custom: draft.custom.map((line) => line.trim()).filter(Boolean),
    };
    if (count === 1) {
      // Sound or label edits must not dismiss a due alert or undo a manual snooze.
      const alarm =
        scheduleUnchanged(current) && current
          ? {
              ...candidate,
              status: current.status,
              enabled: current.enabled,
              nextAt: current.nextAt,
              snoozeUntil: current.snoozeUntil,
              snoozes: current.snoozes,
              roast: current.roast,
              late: current.late,
              retryAt:
                current.retryMinutes === draft.retryMinutes
                  ? current.retryAt
                  : current.status === "due" && draft.retryMinutes
                    ? Date.now() + draft.retryMinutes * 60000
                    : null,
              lastFiredDate: current.lastFiredDate,
              lastActionDate: current.lastActionDate,
            }
          : schedule(candidate, time);
      upsert(alarm);
    } else {
      for (let i = 0; i < count; i++) {
        upsert(
          schedule(
            { ...candidate, id: reminderId(), label: name + " · " + (i + 1) },
            shiftTime(time, i * interval),
          ),
        );
      }
    }
    askToKeepData();
    start();
    setMessage(
      (count > 1 ? count + " reminders saved" : name + " saved") +
        (group.paused ? " · group paused." : "."),
    );
  }
  const sorted = alarms
    .map((a) => {
      const paused = groups.some((g) => g.id === a.groupId && g.paused);
      const at =
        !a.enabled || paused
          ? Infinity
          : a.status === "due"
            ? 0
            : (a.snoozeUntil ?? a.nextAt ?? nextFireAt(a, Date.now()));
      return { alarm: a, paused, at };
    })
    .sort((a, b) => a.at - b.at);

  return (
    <section aria-labelledby="reminders" className="min-w-0 [overflow-wrap:anywhere]">
      <div className="card grid gap-3">
        <h2
          ref={heading}
          tabIndex={-1}
          id="reminders"
          className="m-0 flex scroll-mt-20 items-center gap-2 text-2xl"
        >
          <AlarmClock size={23} aria-hidden="true" className="shrink-0 text-gold-2" />
          {existing ? "Edit reminder" : "Set a reminder"}
        </h2>
        <label className="field">
          <span>Reminder</span>
          <input
            className="input"
            autoComplete="off"
            maxLength={300}
            placeholder="Drink water at 4:30 pm"
            value={draft.label}
            disabled={listening}
            onChange={(e) => setCommand(e.target.value)}
          />
        </label>
        <AlarmDictation key={draft.id} onText={setCommand} onListening={setListening} />
        {command.error && (
          <div>
            <p className="text-sm text-danger" role="status">
              {command.error}
            </p>
            <button className="btn" type="button" onClick={() => setLiteral(true)}>
              Use just as a name
            </button>
          </div>
        )}
        {command.label.length > 200 && (
          <p role="alert" className="text-sm text-danger">
            Keep the name to 200 characters.
          </p>
        )}
        <div className="grid min-w-0 gap-3 sm:grid-cols-2">
          <label className="field">
            <span>Time</span>
            <input
              className="input min-w-0"
              style={{ colorScheme: light ? "light" : "dark" }}
              type="time"
              required
              value={time}
              onChange={(e) => {
                if (command.time) setLiteral(true);
                update({ label: command.time ? command.label : draft.label, time: e.target.value });
              }}
            />
          </label>
          <label className="field">
            <span>Notification</span>
            <select
              className="select"
              value={draft.silent ? "silent" : draft.speak ? "spoken" : "tone"}
              onChange={(e) =>
                update({ silent: e.target.value === "silent", speak: e.target.value === "spoken" })
              }
            >
              <option value="tone">Tone + banner</option>
              <option value="spoken">Tone + speech + banner</option>
              <option value="silent">On-screen only</option>
            </select>
          </label>
        </div>
        {draft.speak && !("speechSynthesis" in window) && (
          <p className="m-0 text-sm text-muted">
            Speech is unavailable here. The tone and banner still work.
          </p>
        )}
        <label className="field">
          <span>If left unanswered</span>
          <select
            className="select"
            value={draft.retryMinutes ?? 0}
            onChange={(e) =>
              update({
                retryMinutes: (Number(e.target.value) || undefined) as RetryMinutes | undefined,
              })
            }
          >
            <option value="0">No retry</option>
            {RETRY_MINUTES.map((n) => (
              <option key={n} value={n}>
                Retry once after {n} min
              </option>
            ))}
          </select>
        </label>
        <p className="m-0 text-sm text-ink" aria-live="polite">
          {next ? (
            <>
              {command.label || "Reminder"} ·{" "}
              {unchanged && existing?.status === "due" ? "Due now" : when(next)} ·{" "}
              {repeatName(draft)}
            </>
          ) : (
            "Choose a valid time to continue."
          )}
          {group?.paused && <strong className="block text-danger">This group is paused.</strong>}
        </p>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            className="btn btn-primary grow"
            disabled={!valid || listening || !group}
            onClick={() => save()}
          >
            {existing ? (existing.enabled ? "Save changes" : "Schedule again") : "Save reminder"}
          </button>
          {existing && (
            <button type="button" className="btn" disabled={listening} onClick={() => start()}>
              Cancel
            </button>
          )}
        </div>
        <p className="m-0 text-sm text-ok empty:hidden" role="status">
          {message}
        </p>
        <details ref={advanced} className="min-w-0 border-t border-line">
          <summary className="min-h-11 cursor-pointer pt-3 pb-1 text-gold-2">
            More options · repeat, tone and style
          </summary>
          <div className="mt-3 grid min-w-0 gap-3">
            <label className="field">
              <span>Repeat</span>
              <select
                className="select"
                value={draft.once ? "once" : draft.days?.length ? "days" : "daily"}
                onChange={(e) =>
                  update({
                    once: e.target.value === "once",
                    days: e.target.value === "days" ? [1, 2, 3, 4, 5] : undefined,
                  })
                }
              >
                <option value="once">Once</option>
                <option value="daily">Every day</option>
                <option value="days">Choose days</option>
              </select>
            </label>
            {!draft.once && draft.days?.length ? (
              <fieldset className="min-w-0">
                <legend className="kicker">Repeat on</legend>
                <div className="flex flex-wrap gap-2">
                  {DAYS.map((name, i) => {
                    const days = draft.days ?? [];
                    const day = i + 1;
                    const on = days.includes(day);
                    return (
                      <button
                        type="button"
                        key={day}
                        className={on ? "btn btn-primary" : "btn"}
                        aria-pressed={on}
                        disabled={on && days.length === 1}
                        onClick={() =>
                          update({
                            days: on
                              ? days.filter((d) => d !== day)
                              : [...days, day].sort((a, b) => a - b),
                          })
                        }
                      >
                        {name}
                      </button>
                    );
                  })}
                </div>
              </fieldset>
            ) : null}
            {!draft.silent && (
              <div className="flex flex-wrap items-end gap-2">
                <label className="field grow">
                  <span>Tone</span>
                  <select
                    className="select"
                    value={draft.tone}
                    onChange={(e) => update({ tone: e.target.value as ToneName })}
                  >
                    {Object.entries(TONES).map(([id, name]) => (
                      <option key={id} value={id}>
                        {name}
                      </option>
                    ))}
                  </select>
                </label>
                <button type="button" className="btn" onClick={() => playTone(draft.tone)}>
                  <Volume2 size={16} aria-hidden="true" /> Preview
                </button>
              </div>
            )}
            <label className="field">
              <span>Group</span>
              <select
                className="select"
                value={draft.groupId}
                onChange={(e) => update({ groupId: e.target.value })}
              >
                {groups.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.name}
                    {g.paused ? " (paused)" : ""}
                  </option>
                ))}
              </select>
            </label>
            <label className="field">
              <span>Mood</span>
              <select
                className="select"
                value={draft.mood}
                onChange={(e) => update({ mood: e.target.value as Mood })}
              >
                <option value="gentle">Gentle</option>
                <option value="cheeky">Cheeky</option>
                <option value="savage">Savage</option>
              </select>
            </label>
            <label className="field">
              <span>Add your own line</span>
              <input
                className="input"
                value={draft.custom[0] ?? ""}
                onChange={(e) => update({ custom: [e.target.value, ...draft.custom.slice(1)] })}
              />
            </label>
            <fieldset className="min-w-0">
              <legend className="kicker">Colour</legend>
              <div className="flex flex-wrap gap-2">
                {COLOURS.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    className={draft.colour === item.id ? "btn btn-primary" : "btn"}
                    aria-pressed={draft.colour === item.id}
                    onClick={() => update({ colour: item.id })}
                  >
                    <span className={"swatch " + item.swatch} aria-hidden="true" />
                    {item.label}
                  </button>
                ))}
              </div>
            </fieldset>
            <button
              className="btn"
              type="button"
              aria-pressed={draft.urgent}
              onClick={() => update({ urgent: !draft.urgent })}
            >
              {draft.urgent ? "Marked urgent" : "Mark urgent"}
            </button>
            <details>
              <summary className="min-h-11 cursor-pointer py-2 text-gold-2">Use a preset</summary>
              <div className="flex flex-wrap gap-2">
                {PRESETS.map((p) => (
                  <button
                    className="btn"
                    key={p.label}
                    type="button"
                    onClick={() => {
                      setLiteral(true);
                      update({ label: p.label, mood: p.mood, time });
                    }}
                  >
                    {p.label}
                  </button>
                ))}
              </div>
            </details>
            {!existing && (
              <details>
                <summary className="min-h-11 cursor-pointer py-2 text-gold-2">
                  Create several reminders
                </summary>
                <div className="grid min-w-0 gap-3">
                  <label className="field">
                    <span>Copies, 2 to 5</span>
                    <input
                      className="input"
                      type="number"
                      value={copies}
                      min={2}
                      max={5}
                      onChange={(e) => setCopies(Number(e.target.value))}
                    />
                  </label>
                  <label className="field">
                    <span>Minutes apart</span>
                    <select
                      className="select"
                      value={interval}
                      onChange={(e) => setIntervalMinutes(Number(e.target.value))}
                    >
                      <option value={30}>30</option>
                      <option value={60}>60</option>
                    </select>
                  </label>
                  <button
                    type="button"
                    className="btn"
                    disabled={
                      !valid ||
                      listening ||
                      !group ||
                      copies < 2 ||
                      copies > 5 ||
                      !Number.isInteger(copies)
                    }
                    onClick={() => save(copies)}
                  >
                    Save as a short run
                  </button>
                </div>
              </details>
            )}
            <button
              className="btn"
              type="button"
              onClick={() => {
                if (advanced.current) advanced.current.open = false;
                heading.current?.focus({ preventScroll: true });
                heading.current?.scrollIntoView({ block: "start" });
              }}
            >
              Back to review
            </button>
          </div>
        </details>
        <p className="m-0 text-sm text-muted">
          Keep MJB open. Browsers can delay alerts or block sound. Use a phone alarm for anything
          essential. “Done” records only that you tapped it.
        </p>
      </div>
      {sorted.length > 0 && (
        <section aria-labelledby="all-reminders">
          <h3 id="all-reminders" className="my-3 text-xl">
            Your reminders
          </h3>
          <ul className="m-0 grid list-none gap-2 p-0">
            {sorted.map(({ alarm: a, paused, at }) => (
              <li key={a.id} className="card">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <p className="m-0 flex items-center gap-2 text-lg text-ink">
                      <span
                        className={
                          "swatch shrink-0 " + COLOURS.find((c) => c.id === a.colour)?.swatch
                        }
                        aria-hidden="true"
                      />
                      {a.urgent ? "Urgent · " : ""}
                      {a.label}
                    </p>
                    <p className="m-0 text-sm text-gold-2">
                      {paused
                        ? "Group paused"
                        : !a.enabled
                          ? a.status === "completed"
                            ? "Completed"
                            : "Off"
                          : at === 0
                            ? "Due now"
                            : (a.status === "snoozed" ? "Snoozed · " : "") + when(at)}
                    </p>
                  </div>
                  <button
                    type="button"
                    className="btn"
                    disabled={listening}
                    onClick={() => start(a)}
                    aria-label={"Edit " + a.label}
                  >
                    Edit
                  </button>
                </div>
                <p className="my-2 text-sm text-muted">
                  {repeatName(a)} · {alertName(a)}
                  {a.retryMinutes ? " · Retry once after " + a.retryMinutes + " min" : ""}
                </p>
                <details>
                  <summary className="min-h-11 cursor-pointer py-2 text-gold-2">
                    Manage reminder
                  </summary>
                  <div className="flex flex-wrap gap-2">
                    <button
                      className="btn"
                      type="button"
                      onClick={() =>
                        upsert(
                          schedule(
                            {
                              ...a,
                              id: reminderId(),
                              label: a.label.slice(0, 195) + " copy",
                            },
                            shiftTime(a.time, 60),
                          ),
                        )
                      }
                    >
                      Duplicate +1 hour
                    </button>
                    {a.enabled && (
                      <button
                        type="button"
                        className="btn"
                        onClick={() =>
                          patch(a.id, {
                            ...finishReminder(a, "completed", Date.now()),
                            lastActionDate: todayKey(),
                          })
                        }
                      >
                        Completed by me
                      </button>
                    )}
                    <button
                      className="btn"
                      type="button"
                      onClick={() => {
                        if (a.id === draft.id) start();
                        remove(a.id);
                      }}
                    >
                      Remove
                    </button>
                  </div>
                </details>
              </li>
            ))}
          </ul>
        </section>
      )}
      <details className="mt-3">
        <summary className="min-h-11 cursor-pointer py-2 text-gold-2">
          Manage reminder groups
        </summary>
        <ul className="m-0 grid list-none gap-2 p-0">
          {groups.map((g) => (
            <li key={g.id} className="card flex flex-wrap items-end gap-2">
              <label className="field grow">
                <span>Name</span>
                <input
                  className="input"
                  value={g.name}
                  onChange={(e) => rename(g.id, e.target.value)}
                />
              </label>
              <button type="button" className="btn" onClick={() => pause(g.id)}>
                {g.paused ? "Resume group" : "Pause group"}
              </button>
            </li>
          ))}
        </ul>
      </details>
    </section>
  );
}
