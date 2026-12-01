import { dateKey, habitStartKey, longestStreak, currentStreak, type Habit } from '@/lib/habits';

export type Period = 'week' | 'month' | 'year';

export type DayStat = { key: string; date: Date; done: number; possible: number; future: boolean };

export type Bucket = {
  label: string;
  /** Longer label for the selection readout. */
  title: string;
  done: number;
  possible: number;
  future: boolean;
};

export type PeriodStats = {
  label: string;
  isCurrent: boolean;
  days: DayStat[];
  buckets: Bucket[];
  rate: number | null;
  checkIns: number;
  perfectDays: number;
  perHabit: { habit: Habit; done: number; possible: number }[];
};

function addDays(d: Date, n: number) {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
}

/** Start/end dates (inclusive) of the period, shifted back by `offset` periods. Weeks start Monday. */
export function periodRange(period: Period, offset: number) {
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  if (period === 'week') {
    const mondayShift = (today.getDay() + 6) % 7;
    const start = addDays(today, -mondayShift - 7 * offset);
    return { start, end: addDays(start, 6) };
  }
  if (period === 'month') {
    const start = new Date(today.getFullYear(), today.getMonth() - offset, 1);
    return { start, end: new Date(start.getFullYear(), start.getMonth() + 1, 0) };
  }
  const start = new Date(today.getFullYear() - offset, 0, 1);
  return { start, end: new Date(start.getFullYear(), 11, 31) };
}

function periodLabel(period: Period, start: Date, end: Date, offset: number) {
  if (period === 'week') {
    if (offset === 0) return 'This week';
    if (offset === 1) return 'Last week';
    const fmt = (d: Date) => d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
    return `${fmt(start)} – ${fmt(end)}`;
  }
  if (period === 'month') {
    return start.toLocaleDateString(undefined, { month: 'long', year: 'numeric' });
  }
  return String(start.getFullYear());
}

export function computeStats(habits: Habit[], period: Period, offset: number): PeriodStats {
  const { start, end } = periodRange(period, offset);
  const todayKey = dateKey(new Date());
  const starts = habits.map((h) => habitStartKey(h));

  const days: DayStat[] = [];
  for (let d = start; d <= end; d = addDays(d, 1)) {
    const key = dateKey(d);
    const future = key > todayKey;
    let done = 0;
    let possible = 0;
    if (!future) {
      habits.forEach((h, i) => {
        if (key < starts[i]) return;
        possible++;
        if (h.completed[key]) done++;
      });
    }
    days.push({ key, date: d, done, possible, future });
  }

  let buckets: Bucket[];
  if (period === 'year') {
    buckets = Array.from({ length: 12 }, (_, m) => {
      const inMonth = days.filter((d) => d.date.getMonth() === m);
      const monthDate = new Date(start.getFullYear(), m, 1);
      return {
        label: monthDate.toLocaleDateString(undefined, { month: 'narrow' }),
        title: monthDate.toLocaleDateString(undefined, { month: 'long', year: 'numeric' }),
        done: inMonth.reduce((s, d) => s + d.done, 0),
        possible: inMonth.reduce((s, d) => s + d.possible, 0),
        future: inMonth.every((d) => d.future),
      };
    });
  } else {
    buckets = days.map((d) => ({
      label:
        period === 'week'
          ? d.date.toLocaleDateString(undefined, { weekday: 'short' })
          : String(d.date.getDate()),
      title: d.date.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' }),
      done: d.done,
      possible: d.possible,
      future: d.future,
    }));
  }

  const checkIns = days.reduce((s, d) => s + d.done, 0);
  const possible = days.reduce((s, d) => s + d.possible, 0);

  return {
    label: periodLabel(period, start, end, offset),
    isCurrent: offset === 0,
    days,
    buckets,
    rate: possible > 0 ? checkIns / possible : null,
    checkIns,
    perfectDays: days.filter((d) => d.possible > 0 && d.done === d.possible).length,
    perHabit: habits.map((habit, i) => {
      let done = 0;
      let poss = 0;
      for (const d of days) {
        if (d.future || d.key < starts[i]) continue;
        poss++;
        if (habit.completed[d.key]) done++;
      }
      return { habit, done, possible: poss };
    }),
  };
}

/** Consecutive days (ending today, or yesterday if today isn't finished) where every habit was done. */
export function perfectDayStreak(habits: Habit[]): number {
  if (habits.length === 0) return 0;
  const starts = habits.map(habitStartKey);
  const isPerfect = (d: Date) => {
    const key = dateKey(d);
    const active = habits.filter((_, i) => starts[i] <= key);
    return active.length > 0 && active.every((h) => h.completed[key]);
  };
  const today = new Date();
  let d = isPerfect(today) ? today : addDays(today, -1);
  let streak = 0;
  while (isPerfect(d)) {
    streak++;
    d = addDays(d, -1);
  }
  return streak;
}

export function streakSummary(habits: Habit[]) {
  return {
    current: Math.max(0, ...habits.map(currentStreak)),
    best: Math.max(0, ...habits.map(longestStreak)),
  };
}
