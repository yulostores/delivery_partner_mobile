// Chart and calendar views for the Earnings screen, built only from the server's own figures
// (GET /partner/earnings). `days` has the total of every day with a delivery, for any month;
// `deliveries` has each delivery's frozen breakdown. Only the time-of-day chart is grouped here.

const DAY = 24 * 60 * 60 * 1000;
const num = (n) => (Number.isFinite(Number(n)) ? Number(n) : 0);
const round2 = (n) => Math.round(n * 100) / 100;

export const startOfDay = (d) => {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  return x;
};
export const sameDay = (a, b) => startOfDay(a).getTime() === startOfDay(b).getTime();
// "2026-10" and "2026-10-05": the forms the server takes as `month` and `date`.
export const monthKey = (d) => {
  const x = new Date(d);
  return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, "0")}`;
};
export const addMonths = (d, n) => {
  const x = new Date(d);
  return new Date(x.getFullYear(), x.getMonth() + n, 1);
};
export const monthPeriod = (d) => ({ start: addMonths(d, 0), end: new Date(addMonths(d, 1).getTime() - 1) });
export const dayKey = (d) => {
  const x = new Date(d);
  return `${monthKey(x)}-${String(x.getDate()).padStart(2, "0")}`;
};

export const dayLabel = (d) =>
  new Date(d).toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short" });
export const shortDate = (d) => new Date(d).toLocaleDateString("en-IN", { day: "numeric", month: "short" });
export const monthLabel = (d) => new Date(d).toLocaleDateString("en-IN", { month: "long", year: "numeric" });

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
  const lines = (deliveries ?? []).filter((d) => sameDay(d.deliveredAt, day));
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

/** Every day of a period ({ start, end }), with what each earned (`totals` = the server's `days`). */
export function dayBars(period, totals, now = new Date()) {
  if (!period?.start || !period?.end) return [];
  const start = startOfDay(period.start);
  const end = new Date(period.end);
  const byDay = new Map((totals ?? []).map((d) => [d.date, num(d.total)]));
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
    });
  }
  return days;
}

/** The highest bar that earned anything (the "Busiest" / "Best" one), or null. */
export function bestBar(bars) {
  let best = null;
  for (const b of bars) if (!b.future && b.value > 0 && (!best || b.value > best.value)) best = b;
  return best;
}
