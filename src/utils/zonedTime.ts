/**
 * Promotion dates are entered and shown in the studio's time zone, whatever
 * zone the person at the keyboard is in — "ends Dec 31 at 11:59 PM" has to mean
 * the same moment for the architect, the visitor and the server.
 *
 * `<input type="datetime-local">` speaks "YYYY-MM-DDTHH:mm" with no zone, so
 * these convert between that wall-clock text in a named zone and a UTC ISO
 * string, using only Intl (no tz library needed).
 */

function zoneParts(date: Date, timeZone: string) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  }).formatToParts(date);
  const get = (type: string) =>
    Number(parts.find((p) => p.type === type)?.value ?? 0);
  return {
    year: get("year"),
    month: get("month"),
    day: get("day"),
    hour: get("hour"),
    minute: get("minute"),
    second: get("second"),
  };
}

/** How far the zone's wall clock is ahead of UTC at that instant, in ms. */
function offsetMs(date: Date, timeZone: string): number {
  const p = zoneParts(date, timeZone);
  const asUtc = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
  return asUtc - Math.floor(date.getTime() / 1000) * 1000;
}

/** "2026-12-31T23:59" in `timeZone` → "2027-01-01T07:59:00.000Z". */
export function zonedInputToIso(local: string, timeZone: string): string | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(local);
  if (!m) return null;
  const wall = Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5]);
  // Two passes: the offset can differ either side of a DST change.
  let ts = wall - offsetMs(new Date(wall), timeZone);
  ts = wall - offsetMs(new Date(ts), timeZone);
  return new Date(ts).toISOString();
}

/** UTC ISO → "YYYY-MM-DDTHH:mm" as the wall clock in `timeZone`. */
export function isoToZonedInput(
  iso: string | null | undefined,
  timeZone: string,
): string {
  if (!iso) return "";
  const p = zoneParts(new Date(iso), timeZone);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${p.year}-${pad(p.month)}-${pad(p.day)}T${pad(p.hour)}:${pad(p.minute)}`;
}

/** "Dec 31, 2026, 11:59 PM PST" */
export function formatInZone(
  iso: string | null | undefined,
  timeZone: string,
  withTime = true,
): string {
  if (!iso) return "—";
  return new Date(iso).toLocaleString("en-US", {
    timeZone,
    month: "short",
    day: "numeric",
    year: "numeric",
    ...(withTime
      ? { hour: "numeric", minute: "2-digit", timeZoneName: "short" }
      : {}),
  });
}
