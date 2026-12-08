// Chart and day views for the Earnings screen, built only from the server's own delivery lines
// (GET /partner/earnings → `deliveries`: deliveredAt + the frozen breakdown of each delivery).
// The server has no per-day or per-hour endpoint, so these are grouped here; every figure is a
// sum of the same lines the server totals, so a day always equals its deliveries.
//
// The server returns at most LINES_LIMIT lines per period (newest first). When a period hits
// that cap, older days can't be rebuilt; `coveredFrom` says from when the lines are complete.

export const LINES_LIMIT = 100;

const DAY = 24 * 60 * 60 * 1000;
const num = (n) => (Number.isFinite(Number(n)) ? Number(n) : 0);
const round2 = (n) => Math.round(n * 100) / 100;

export const startOfDay = (d) => {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  return x;
};
export const sameDay = (a, b) => startOfDay(a).getTime() === startOfDay(b).getTime();
export const dayKey = (d) => {
  const x = new Date(d);
  return `${x.getFullYear()}-${x.getMonth() + 1}-${x.getDate()}`;
};

export const dayLabel = (d) =>
  new Date(d).toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short" });
export const shortDate = (d) => new Date(d).toLocaleDateString("en-IN", { day: "numeric", month: "short" });
export const monthLabel = (d) => new Date(d).toLocaleDateString("en-IN", { month: "long", year: "numeric" });

/** The earliest moment from which `deliveries` is complete (null = complete for the period). */
export function coveredFrom(deliveries) {
  if (!deliveries || deliveries.length < LINES_LIMIT) return null;
  return new Date(deliveries[deliveries.length - 1].deliveredAt);
}

/** Same shape as the server's period totals, summed from delivery lines. */
export function totalsOf(deliveries) {
  const t = { orders: 0, basePay: 0, distancePay: 0, peakSurge: 0, tips: 0, penalties: 0, totalEarned: 0 };
  for (const d of deliveries ?? []) {
    t.orders += 1;
    t.basePay += num(d.basePay);
    t.distancePay += num(d.distancePay);
    t.peakSurge += num(d.surgePay);
    t.tips += num(d.tip);
    t.penalties += num(d.penalty);
    t.totalEarned += num(d.total);
  }
  for (const k of Object.keys(t)) if (k !== "orders") t[k] = round2(t[k]);
  return t;
}

export const deliveriesOn = (deliveries, day) => (deliveries ?? []).filter((d) => sameDay(d.deliveredAt, day));

const hourLabel = (h) => {
  const hh = h % 24;
  if (hh === 0) return "12a";
  if (hh === 12) return "12p";
  return hh < 12 ? `${hh}a` : `${hh - 12}p`;
};
const hourRange = (h) => {
  const fmt = (x) => {
    const hh = x % 24;
    const ap = hh < 12 ? "AM" : "PM";
    return `${hh % 12 === 0 ? 12 : hh % 12} ${ap}`;
  };
  return `${fmt(h)}–${fmt(h + 2)}`;
};

/**
 * One day by time of day, in 2-hour slots from 8 AM (or earlier, if a delivery was) to midnight.
 * `now` marks the current slot, and later slots are future stubs, when the day is today.
 */
export function slotBars(deliveries, day, now = new Date()) {
  const lines = deliveriesOn(deliveries, day);
  const earliest = lines.reduce((h, d) => Math.min(h, new Date(d.deliveredAt).getHours()), 8);
  const first = Math.floor(earliest / 2) * 2;
  const isToday = sameDay(day, now);
  const nowHour = now.getHours();
  const bars = [];
  for (let h = first; h < 24; h += 2) {
    const value = round2(
      lines.filter((d) => Math.floor(new Date(d.deliveredAt).getHours() / 2) * 2 === h).reduce((s, d) => s + num(d.total), 0),
    );
    bars.push({
      key: String(h),
      label: hourLabel(h),
      name: hourRange(h),
      value,
      now: isToday && nowHour >= h && nowHour < h + 2,
      future: isToday && h > nowHour,
    });
  }
  return bars;
}

/**
 * Every day of a period ({ start, end } from the server), with what each earned. Days before
 * `coveredFrom` are marked `unknown` (outside the lines the server returned).
 */
export function dayBars(period, deliveries, now = new Date()) {
  if (!period?.start || !period?.end) return [];
  const start = startOfDay(period.start);
  const end = new Date(period.end);
  const cover = coveredFrom(deliveries);
  const byDay = new Map();
  for (const d of deliveries ?? []) {
    const k = dayKey(d.deliveredAt);
    byDay.set(k, round2((byDay.get(k) ?? 0) + num(d.total)));
  }
  const days = [];
  const short = (end - start) / DAY <= 7; // a week: weekday letters; longer: day numbers
  // Step by calendar day (setDate), not by 24 h, so a DST change can't drift the dates.
  for (const cursor = new Date(start); cursor <= end && days.length < 62; cursor.setDate(cursor.getDate() + 1)) {
    const day = new Date(cursor);
    days.push({
      key: dayKey(day),
      date: day,
      label: short ? day.toLocaleDateString("en-IN", { weekday: "narrow" }) : String(day.getDate()),
      name: dayLabel(day),
      value: byDay.get(dayKey(day)) ?? 0,
      now: sameDay(day, now),
      future: startOfDay(now) < day,
      unknown: Boolean(cover && startOfDay(cover) > day),
    });
  }
  return days;
}

/** The highest bar that earned anything (the "Busiest" / "Best" one), or null. */
export function bestBar(bars) {
  let best = null;
  for (const b of bars) if (!b.future && !b.unknown && b.value > 0 && (!best || b.value > best.value)) best = b;
  return best;
}
