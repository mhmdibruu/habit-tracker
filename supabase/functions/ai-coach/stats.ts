// Turns the raw habit list stored in public.user_habits into a compact summary
// for the model. Mirrors the app's rules in src/lib/habits.ts and src/lib/stats.ts:
// `completed` is keyed by the user's LOCAL date (YYYY-MM-DD), a habit counts from
// its creation day or earliest check-in, and a streak stays alive until the end of
// today.

export type StoredHabit = {
  id: string;
  name: string;
  createdAt: string;
  completed: Record<string, true>;
  reminder?: { enabled: boolean; hour: number; minute: number; days: number[] };
};

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

/** Date arithmetic on plain YYYY-MM-DD keys (UTC-based, so no DST surprises). */
export function addDays(key: string, n: number): string {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10);
}

function weekday(key: string): string {
  const [y, m, d] = key.split('-').map(Number);
  return WEEKDAYS[new Date(Date.UTC(y, m - 1, d)).getUTCDay()];
}

/** The user's local date for an ISO timestamp, given their getTimezoneOffset() in minutes. */
function localKey(iso: string, tzOffsetMinutes: number): string {
  return new Date(Date.parse(iso) - tzOffsetMinutes * 60_000).toISOString().slice(0, 10);
}

function startKey(h: StoredHabit, tz: number): string {
  const created = localKey(h.createdAt, tz);
  const first = Object.keys(h.completed).sort()[0];
  return first && first < created ? first : created;
}

function currentStreak(h: StoredHabit, today: string): number {
  let day = h.completed[today] ? today : addDays(today, -1);
  let n = 0;
  while (h.completed[day]) {
    n++;
    day = addDays(day, -1);
  }
  return n;
}

function longestStreak(h: StoredHabit): number {
  let best = 0;
  let run = 0;
  let prev: string | null = null;
  for (const k of Object.keys(h.completed).sort()) {
    run = prev && addDays(prev, 1) === k ? run + 1 : 1;
    best = Math.max(best, run);
    prev = k;
  }
  return best;
}

/** Completion rate (0–100) over [from, to] inclusive, only counting days the habit existed. */
function rate(h: StoredHabit, start: string, from: string, to: string): { pct: number | null; done: number; possible: number } {
  let done = 0;
  let possible = 0;
  for (let d = from; d <= to; d = addDays(d, 1)) {
    if (d < start) continue;
    possible++;
    if (h.completed[d]) done++;
  }
  return { pct: possible ? Math.round((done / possible) * 100) : null, done, possible };
}

function label(name: string): string {
  return name.trim();
}

export type Kind = 'nudge' | 'weekly' | 'monthly';

/**
 * Builds the facts the model writes from. Reflection windows end YESTERDAY so they
 * only cover finished days; today's progress is reported separately.
 */
export function summarize(habits: StoredHabit[], kind: Kind, today: string, tz: number) {
  const yesterday = addDays(today, -1);
  const span = kind === 'monthly' ? 30 : 7;
  const from = addDays(yesterday, -(span - 1));
  const prevTo = addDays(from, -1);
  const prevFrom = addDays(prevTo, -(span - 1));

  const perHabit = habits.map((h) => {
    const start = startKey(h, tz);
    const now = rate(h, start, from, yesterday);
    const before = rate(h, start, prevFrom, prevTo);
    const base = {
      habit: label(h.name),
      daysTracked: Math.max(0, Math.round((Date.parse(today) - Date.parse(start)) / 86_400_000) + 1),
      currentStreak: currentStreak(h, today),
      longestStreak: longestStreak(h),
      doneToday: !!h.completed[today],
      [`last${span}DaysPct`]: now.pct,
      [`last${span}DaysDone`]: `${now.done}/${now.possible}`,
      [`previous${span}DaysPct`]: before.pct,
      reminder:
        h.reminder?.enabled
          ? `${String(h.reminder.hour).padStart(2, '0')}:${String(h.reminder.minute).padStart(2, '0')}`
          : null,
    };

    if (kind === 'monthly') {
      // Which weekdays are strong or weak across the month.
      const byWeekday: Record<string, string> = {};
      for (const wd of WEEKDAYS) {
        let done = 0;
        let possible = 0;
        for (let d = from; d <= yesterday; d = addDays(d, 1)) {
          if (d < start || weekday(d) !== wd) continue;
          possible++;
          if (h.completed[d]) done++;
        }
        if (possible) byWeekday[wd] = `${done}/${possible}`;
      }
      const mid = addDays(from, 14);
      return {
        ...base,
        firstHalfPct: rate(h, start, from, addDays(mid, -1)).pct,
        secondHalfPct: rate(h, start, mid, yesterday).pct,
        byWeekday,
      };
    }

    // Day-by-day trail so the model can spot "dropped off mid-week" patterns.
    const days: string[] = [];
    for (let d = kind === 'nudge' ? addDays(today, -6) : from; d <= (kind === 'nudge' ? today : yesterday); d = addDays(d, 1)) {
      days.push(`${weekday(d)} ${d < start ? '–' : h.completed[d] ? '✓' : '✗'}`);
    }
    return { ...base, days: days.join(', ') };
  });

  // Whole-list numbers.
  let done = 0;
  let possible = 0;
  let perfectDays = 0;
  for (let d = from; d <= yesterday; d = addDays(d, 1)) {
    const active = habits.filter((h) => startKey(h, tz) <= d);
    if (!active.length) continue;
    const n = active.filter((h) => h.completed[d]).length;
    done += n;
    possible += active.length;
    if (n === active.length) perfectDays++;
  }

  return {
    today: `${weekday(today)} ${today}`,
    window: kind === 'nudge' ? 'last 7 days including today' : `${from} to ${yesterday} (${span} finished days)`,
    overallPct: possible ? Math.round((done / possible) * 100) : null,
    perfectDays,
    habitsDoneToday: `${habits.filter((h) => h.completed[today]).length}/${habits.length}`,
    habits: perHabit,
    /** False when no habit existed before today, so there is nothing to reflect on yet. */
    hasHistory: habits.some((h) => startKey(h, tz) <= yesterday),
  };
}
