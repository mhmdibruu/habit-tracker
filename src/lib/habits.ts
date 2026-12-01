import AsyncStorage from '@react-native-async-storage/async-storage';

export type Reminder = {
  enabled: boolean;
  hour: number;
  minute: number;
  /** Days of the week to remind on, 0 = Sunday … 6 = Saturday. */
  days: number[];
};

export type Habit = {
  id: string;
  name: string;
  color: string;
  createdAt: string;
  /** Dates (YYYY-MM-DD, local time) on which the habit was completed. */
  completed: Record<string, true>;
  reminder?: Reminder;
};

const STORAGE_KEY = 'habits:v1';
const ONBOARDED_KEY = 'onboarded:v1';

/** Earthy categorical palette (see DESIGN.md), ordered so neighbours differ in hue and lightness. */
export const HABIT_COLORS = ['#5B6E2E', '#C8643B', '#2F7A8C', '#D4A12A', '#C8578A', '#4C6FB0', '#8C6A4A', '#7A5AA8'];
/** Earlier palettes, mapped index-for-index onto HABIT_COLORS. */
const OLD_PALETTES = [
  ['#4F7CFF', '#22B07D', '#F5A524', '#E5484D', '#8E4EC6', '#12A5B5'],
  ['#257de0', '#f47230', '#00b894', '#f2a600', '#ee7fac', '#008a17', '#6a4ce2', '#ec4647'],
];

export const ALL_DAYS = [0, 1, 2, 3, 4, 5, 6];
export const DEFAULT_REMINDER: Reminder = { enabled: true, hour: 20, minute: 0, days: ALL_DAYS };

/** Local-time date key, e.g. "2026-11-29". */
export function dateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function parseKey(key: string): Date {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export function daysAgo(n: number, from = new Date()): Date {
  const d = new Date(from);
  d.setDate(d.getDate() - n);
  return d;
}

/** The last `count` days, oldest first, ending today. */
export function lastDays(count: number): Date[] {
  return Array.from({ length: count }, (_, i) => daysAgo(count - 1 - i));
}

/**
 * Consecutive days completed, counting back from today.
 * If today isn't done yet, the streak is still alive and counts from yesterday.
 */
export function currentStreak(habit: Habit): number {
  const start = habit.completed[dateKey(new Date())] ? 0 : 1;
  let streak = 0;
  while (habit.completed[dateKey(daysAgo(start + streak))]) {
    streak++;
  }
  return streak;
}

/** Longest run of consecutive completed days, ever. */
export function longestStreak(habit: Habit): number {
  const keys = Object.keys(habit.completed).sort();
  let best = 0;
  let run = 0;
  let prev: Date | null = null;
  for (const k of keys) {
    const d = parseKey(k);
    const next: Date | null = prev ? new Date(prev.getFullYear(), prev.getMonth(), prev.getDate() + 1) : null;
    run = next && dateKey(next) === k ? run + 1 : 1;
    best = Math.max(best, run);
    prev = d;
  }
  return best;
}

/** First day the habit "counts" for stats: creation day or its earliest check-in. */
export function habitStartKey(habit: Habit): string {
  const created = dateKey(new Date(habit.createdAt));
  const first = Object.keys(habit.completed).sort()[0];
  return first && first < created ? first : created;
}

/** Splits "💧 Drink water" into an icon and label; names without a leading emoji get no icon. */
/** True if the text starts with an emoji (surrogate pair, U+1F000+, or a symbol in U+2000–U+2BFF like ✍️ ☀️ ⏰). */
export function startsWithEmoji(text: string): boolean {
  const code = text.charCodeAt(0);
  return (code >= 0xd800 && code <= 0xdbff) || (code >= 0x2000 && code <= 0x2bff);
}

export function splitName(name: string): { icon: string | null; label: string } {
  const [first, ...rest] = name.trim().split(' ');
  if (rest.length > 0 && startsWithEmoji(first)) {
    return { icon: first, label: rest.join(' ') };
  }
  return { icon: null, label: name.trim() };
}

/** Rebuilds a habit name with a new icon (or none), keeping its label. */
export function withIcon(name: string, icon: string | null): string {
  const { label } = splitName(name);
  return icon ? `${icon} ${label}` : label;
}

export function formatTime(hour: number, minute: number): string {
  const d = new Date();
  d.setHours(hour, minute, 0, 0);
  return d.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
}

const MILESTONES = [3, 7, 14, 30, 60, 100, 180, 365];

/** The next streak milestone to aim for, and progress (0–1) from the previous one. */
export function milestoneProgress(streak: number) {
  const target = MILESTONES.find((m) => m > streak) ?? Math.ceil((streak + 1) / 100) * 100;
  const prev = [...MILESTONES].reverse().find((m) => m <= streak) ?? 0;
  return {
    target,
    remaining: target - streak,
    progress: (streak - prev) / (target - prev),
    /** True on the exact day a milestone is hit. */
    justReached: MILESTONES.includes(streak) || (streak > 365 && streak % 100 === 0),
  };
}

export const SUGGESTED_HABITS = [
  '💧 Drink water',
  '📖 Read 10 pages',
  '🚶 Walk 20 minutes',
  '🧘 Meditate 5 minutes',
  '🏋️ Exercise',
  '😴 In bed by 11pm',
  '🥗 Eat a vegetable',
  '📵 No phone first hour',
  '✍️ Journal',
  '🙏 Gratitude list',
  '🧹 Tidy up 10 minutes',
  '🗣️ Practice a language',
];

export function newHabit(name: string, index: number): Habit {
  return {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    name: name.trim(),
    color: HABIT_COLORS[index % HABIT_COLORS.length],
    createdAt: new Date().toISOString(),
    completed: {},
  };
}

/** Moves habits saved with an earlier palette onto the current one. */
export function migrate(habits: Habit[]): Habit[] {
  return habits.map((h) => {
    for (const old of OLD_PALETTES) {
      const i = old.findIndex((col) => col.toLowerCase() === h.color.toLowerCase());
      if (i >= 0) return { ...h, color: HABIT_COLORS[i % HABIT_COLORS.length] };
    }
    return h;
  });
}

export async function loadHabits(): Promise<Habit[]> {
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEY);
    return raw ? migrate(JSON.parse(raw) as Habit[]) : [];
  } catch {
    return [];
  }
}

export async function saveHabits(habits: Habit[]): Promise<void> {
  await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(habits));
}

export async function loadOnboarded(): Promise<boolean> {
  return (await AsyncStorage.getItem(ONBOARDED_KEY)) === 'true';
}

export async function saveOnboarded(): Promise<void> {
  await AsyncStorage.setItem(ONBOARDED_KEY, 'true');
}

// ---- Sync metadata -------------------------------------------------------

export type SyncMeta = {
  /** When the local habits last changed (ISO). Compared with the server's updated_at. */
  updatedAt: string | null;
  /** The account this device's data was last merged with. */
  linkedUserId: string | null;
};

const META_KEY = 'habits:meta:v1';

export async function loadMeta(): Promise<SyncMeta> {
  try {
    const raw = await AsyncStorage.getItem(META_KEY);
    if (raw) return JSON.parse(raw) as SyncMeta;
  } catch {}
  return { updatedAt: null, linkedUserId: null };
}

export async function saveMeta(meta: SyncMeta): Promise<void> {
  await AsyncStorage.setItem(META_KEY, JSON.stringify(meta));
}

export function isHabitList(value: unknown): value is Habit[] {
  return (
    Array.isArray(value) &&
    value.every((h) => h && typeof h.id === 'string' && typeof h.name === 'string')
  );
}

/** Union of two habit lists: same-id habits get their completed days combined. */
export function mergeHabits(local: Habit[], remote: Habit[]): Habit[] {
  const remoteById = new Map(remote.map((h) => [h.id, h]));
  const merged = local.map((h) => {
    const r = remoteById.get(h.id);
    remoteById.delete(h.id);
    return r ? { ...h, completed: { ...r.completed, ...h.completed } } : h;
  });
  return [...merged, ...remoteById.values()];
}
