// Parse a small, predictable set of UK English clock phrases. Never schedule from a transcript.
export type ReminderText = { label: string; time?: string; error?: string };

const hours = [
  "twelve",
  "one",
  "two",
  "three",
  "four",
  "five",
  "six",
  "seven",
  "eight",
  "nine",
  "ten",
  "eleven",
];
const minutes = new Map([
  ["fifteen", "15"],
  ["thirty", "30"],
  ["forty five", "45"],
]);
const invalid =
  "Check the time. Try “Drink water at 4:30 pm”, or enter the name and time separately.";

function readClock(value: string) {
  let text = value
    .trim()
    .toLowerCase()
    .replace(/([ap])\.\s*m\.?$/, "$1m")
    .replace(/^(\d{1,2})\.(\d{2})/, "$1:$2")
    .replace(/-/g, " ");
  if (text === "noon" || text === "midday") return "12:00";
  if (text === "midnight") return "00:00";
  text = text
    .replace(/^half (?:past )?([a-z]+|\d+)/, "$1 thirty")
    .replace(/^quarter past ([a-z]+|\d+)/, "$1 fifteen")
    .replace(/^[a-z]+/, (word) => (hours.includes(word) ? String(hours.indexOf(word) || 12) : word))
    .replace(/fifteen|thirty|forty five/, (word) => minutes.get(word) ?? word);
  const match = /^(\d{1,2})(?:[: ](\d{2}))?\s*([ap])?\s*(m)?$/.exec(text);
  if (!match || Boolean(match[3]) !== Boolean(match[4])) return;
  let h = Number(match[1]);
  const min = match[2] ?? "00";
  if (h > 23 || Number(min) > 59 || (match[3] && (h < 1 || h > 12))) return;
  // Without AM/PM, require explicit minutes or an unambiguous 24-hour time.
  if (!match[2] && !match[3] && h >= 1 && h <= 12) return;
  if (match[3]) h = (h % 12) + (match[3] === "p" ? 12 : 0);
  return String(h).padStart(2, "0") + ":" + min;
}

export function readReminder(raw: string): ReminderText {
  if (raw.length > 300) return { label: raw, error: "Try a shorter reminder." };
  const name = raw
    .trim()
    .replace(/\s+/g, " ")
    .replace(/[.!?]+$/, "");
  if (
    /\b(?:tomorrow|today|tonight|daily|every|weekdays?|weekends?|next (?:week|month)|(?:mon|tues|wednes|thurs|fri|satur|sun)days?|in (?:\d+|\w+) (?:hours?|minutes?|mins?))\b/i.test(
      name,
    )
  )
    return {
      label: raw,
      error: "Use a clock time only. Check the date below, or choose repeat days in More options.",
    };
  const text = name.replace(
    /^(?:please )?(?:(?:set (?:me )?(?:a |an )?(?:reminder|alarm) (?:for |at )?)|remind me (?:to |at )?)/i,
    "",
  );
  const prefix = text.match(/^(?:at )?(.+?) (?:to|for) (.+)$/i);
  const suffix = text.match(/^(.+) at (.+)$/i);
  if (prefix) {
    const time = readClock(prefix[1]);
    if (time && !/\bat \d/i.test(prefix[2])) return { label: prefix[2], time };
  }
  if (suffix) {
    const time = readClock(suffix[2]);
    if (time && !/\bat \d/i.test(suffix[1])) return { label: suffix[1], time };
    if (
      /^\d|\b(?:am|pm|noon|midnight|o'clock|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)\b/i.test(
        suffix[2],
      )
    )
      return { label: raw, error: invalid };
  }
  const direct = readClock(text.replace(/^at /i, ""));
  if (direct) return { label: "", time: direct };
  if (name !== text || /(?:\b\d{1,2}:\d|\b\d+\s*[ap]\.?m\b|^at \d)/i.test(text))
    return { label: raw, error: invalid };
  return { label: raw.trim() };
}
