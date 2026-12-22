// Run with Node 22: node --experimental-strip-types --test tests/reminders.test.ts
import assert from "node:assert/strict";
import test from "node:test";
import { finishReminder, nextFireAt, snooze, stepReminder } from "../src/lib/alarm-engine.ts";
import { BACKUP_KIND, BACKUP_VERSION, parseBackup } from "../src/lib/backup.ts";
import { readReminder } from "../src/lib/reminder-text.ts";

const at = new Date(2026, 11, 22, 16, 30).getTime();
const base = {
  id: "demo",
  time: "16:30",
  nextAt: at,
  enabled: true,
  status: "scheduled",
  snoozeUntil: null,
};
const once = { ...base, once: true, retryMinutes: 5 as const };
const due = () => stepReminder(once, at).alarm;

test("typed and dictated UK clock times prefill a draft", () => {
  for (const [line, time] of [
    ["Drink water at 4:30 pm", "16:30"],
    ["Drink water at 4.30 p.m.", "16:30"],
    ["Remind me to Drink water at four thirty p.m.", "16:30"],
    ["Remind me at half past four PM to Drink water", "16:30"],
    ["Set an alarm for 16:30 to Drink water", "16:30"],
    ["Drink water at 12am", "00:00"],
    ["Drink water at 12pm", "12:00"],
    ["Drink water at quarter past nine am", "09:15"],
    ["Drink water at midday", "12:00"],
  ])
    assert.deepEqual(readReminder(line), { label: "Drink water", time });
  assert.deepEqual(readReminder("Drink water"), { label: "Drink water" });
  assert.deepEqual(readReminder("Set an alarm for 7 pm"), { label: "", time: "19:00" });
});

test("ambiguous and unsupported times require review", () => {
  for (const text of [
    "Water at 4",
    "Water at 25:00",
    "Water at 4:76 pm",
    "Water at 06:00 tomorrow",
    "Water at 6pm every day",
    "Water in 15 minutes",
    "Water at 9:30 pm and 10:00 pm",
  ])
    assert.ok(readReminder(text).error, text);
});

test("one alert and exactly one automatic retry, including after sleep", () => {
  const first = stepReminder(once, at + 90_001);
  assert.ok(first.fired?.late);
  assert.equal(first.alarm.retryAt, at + 390_001);
  assert.ok(!stepReminder(first.alarm, at + 390_000).fired);
  const second = stepReminder(first.alarm, at + 390_001);
  assert.ok(second.fired);
  assert.equal(second.alarm.retryAt, null);
  assert.ok(!stepReminder(second.alarm, at + 86400_000).fired);
  assert.equal(first.alarm.nextAt, null);
});

test("snooze supersedes a pending retry and dismissal stops a one-off", () => {
  const first = due();
  const delayed = { ...snooze(first, at + 30_000), status: "snoozed" };
  assert.equal(delayed.retryAt, null);
  assert.ok(!stepReminder(delayed, at + 300_000).fired);
  assert.ok(stepReminder(delayed, at + 330_000).fired);
  for (const action of ["dismissed", "completed"] as const) {
    const done = { ...first, ...finishReminder(first, action, at + 10) };
    assert.equal(done.enabled, false);
    assert.ok(!stepReminder(done, at + 86400_000).fired);
  }
});

test("legacy reminders retain their recurring schedule with no automatic retry", () => {
  const fired = stepReminder(base, at);
  assert.equal(fired.alarm.nextAt, nextFireAt(base, at));
  assert.ok(!stepReminder(fired.alarm, at + 3_600_000).fired);
  const done = { ...fired.alarm, ...finishReminder(fired.alarm, "dismissed", at + 30_000) };
  assert.equal(done.enabled, true);
  assert.ok(stepReminder(done, nextFireAt(base, at)).fired);
  assert.equal(stepReminder({ ...base, enabled: false }, at).fired, undefined);
});

test("backup validates retry and preserves Sunday", () => {
  const source = {
    ...due(),
    label: "Drink water",
    tone: "chime",
    silent: true,
    groupId: "everyday",
    urgent: false,
    colour: "gold",
    snoozes: 0,
    mood: "gentle",
    speak: false,
    custom: [],
    days: [7],
  };
  function read(alarm: unknown) {
    return parseBackup(
      JSON.stringify({
        kind: BACKUP_KIND,
        version: BACKUP_VERSION,
        alarms: [alarm],
        notes: [],
        bookmarks: [],
      }),
      { alarms: [], notes: [], bookmarks: [] },
    );
  }
  const result = read(source);
  assert.ok(result.ok);
  const saved = result.bundle.alarms[0];
  assert.equal(saved.once, true);
  assert.equal(saved.silent, true);
  assert.equal(saved.retryAt, at + 300_000);
  assert.deepEqual(saved.days, [7]);
  assert.equal(nextFireAt({ ...base, days: [0] }, at), nextFireAt({ ...base, days: [7] }, at));
  assert.equal(read({ ...source, retryMinutes: 0.5 }).ok, false);
  assert.equal(read({ ...source, retryAt: "wrong" }).ok, false);
});
