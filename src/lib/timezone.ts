const offsetCache = new Map<string, number>();

function getTimezoneOffsetMs(date: Date, timeZone: string): number {
  const key = `${timeZone}:${Math.floor(date.getTime() / 3600000)}`;
  const cached = offsetCache.get(key);
  if (cached !== undefined) return cached;
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  }).formatToParts(date);
  const get = (type: string) =>
    Number(parts.find((p) => p.type === type)?.value || "0");
  const asUTC = Date.UTC(
    get("year"),
    get("month") - 1,
    get("day"),
    get("hour") % 24,
    get("minute"),
    get("second"),
  );
  const offset = asUTC - date.getTime();
  if (offsetCache.size > 500) offsetCache.clear();
  offsetCache.set(key, offset);
  return offset;
}

export function isValidTimezone(tz: string): boolean {
  if (!tz) return false;
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}

/**
 * Converts a naive datetime-local string ("YYYY-MM-DDTHH:mm") interpreted in
 * the given IANA timezone into a UTC ISO-8601 string, handling DST transitions.
 */
export function zonedDateTimeToISO(
  localValue: string,
  timeZone: string,
): string | null {
  const match = localValue.match(
    /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2}))?$/,
  );
  if (!match || !isValidTimezone(timeZone)) return null;
  const [, y, mo, d, h, mi, s = "0"] = match;
  const guessUTC = Date.UTC(
    Number(y),
    Number(mo) - 1,
    Number(d),
    Number(h),
    Number(mi),
    Number(s),
  );
  const offset1 = getTimezoneOffsetMs(new Date(guessUTC), timeZone);
  const pass1 = guessUTC - offset1;
  // Re-evaluate offset at the adjusted instant to handle DST spring/fall edges.
  const offset2 = getTimezoneOffsetMs(new Date(pass1), timeZone);
  const finalMs = guessUTC - offset2;
  const result = new Date(finalMs);
  return isNaN(result.getTime()) ? null : result.toISOString();
}

/**
 * Formats an instant (Date or ISO string) as "YYYY-MM-DDTHH:mm" in the target
 * IANA timezone for use as the value of an <input type="datetime-local" />.
 */
export function isoToZonedInputValue(
  iso: string | Date | null | undefined,
  timeZone: string,
): string {
  if (!iso) return "";
  const date = typeof iso === "string" ? new Date(iso) : iso;
  if (isNaN(date.getTime())) return "";
  const zone = isValidTimezone(timeZone) ? timeZone : "UTC";
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: zone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(date);
  const get = (type: string) =>
    (parts.find((p) => p.type === type)?.value || "00").padStart(2, "0");
  const hour = get("hour") === "24" ? "00" : get("hour");
  return `${get("year")}-${get("month")}-${get("day")}T${hour}:${get("minute")}`;
}
