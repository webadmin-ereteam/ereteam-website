const ISTANBUL_OFFSET_MS = 3 * 60 * 60 * 1000;

export function istanbulParts(date: Date) {
  const shifted = new Date(date.getTime() + ISTANBUL_OFFSET_MS);
  return {
    year: shifted.getUTCFullYear(),
    month: shifted.getUTCMonth() + 1,
    day: shifted.getUTCDate(),
  };
}

export function reportDateKey(date: Date) {
  const { year, month, day } = istanbulParts(date);
  return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

export function rollingPeriod(end: Date) {
  const { year, month, day } = istanbulParts(end);
  const currentDayStartUtc = Date.UTC(year, month - 1, day) - ISTANBUL_OFFSET_MS;
  return { start: new Date(currentDayStartUtc - 7 * 24 * 60 * 60 * 1000), end };
}

export function isBetween(value: string | undefined, start: Date, end: Date) {
  if (!value) return false;
  const time = new Date(value).getTime();
  return Number.isFinite(time) && time >= start.getTime() && time <= end.getTime();
}

export function isReportingYear(value: string | undefined, year: number) {
  if (!value) return false;
  return istanbulParts(new Date(value)).year === year;
}

export function isReportingMonth(value: string | undefined, year: number, month: number) {
  if (!value) return false;
  const parts = istanbulParts(new Date(value));
  return parts.year === year && parts.month === month;
}

// Match vercel.json in UTC. Give each invocation its full Hobby hour plus
// 15 minutes to finish. This value changes only once per scheduled run.
export function latestDueRefresh(now = Date.now()) {
  const cutoff = now - 75 * 60_000;
  const date = new Date(cutoff);
  const midnight = Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate());
  const hour = 60 * 60_000;
  const slots = [midnight - 13 * hour, midnight + 6 * hour, midnight + 11 * hour];
  if (date.getUTCDate() === 1) slots.push(midnight);
  if (date.getUTCMonth() === 11 && date.getUTCDate() === 31) slots.push(midnight + 21 * hour);
  return Math.max(...slots.filter(t => t <= cutoff));
}
