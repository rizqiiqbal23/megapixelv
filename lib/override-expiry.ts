const DAY_MS = 86_400_000;
const jakartaDay = new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Jakarta" });

// Inclusive: at midnight WIB on the 13th, overrides through the 10th expire.
export function expiredThrough(now = Date.now()) {
  return jakartaDay.format(now - 3 * DAY_MS);
}

export function nextJakartaMidnight(now = Date.now()) {
  return Date.parse(jakartaDay.format(now) + "T00:00:00+07:00") + DAY_MS;
}
