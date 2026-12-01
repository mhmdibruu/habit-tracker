import {
  createContext,
  useContext,
  useEffect,
  useEffectEvent,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { AppState } from 'react-native';

import {
  isHabitList,
  loadHabits,
  loadMeta,
  loadOnboarded,
  mergeHabits,
  migrate,
  newHabit,
  saveHabits,
  saveMeta,
  saveOnboarded,
  type Habit,
  type SyncMeta,
} from '@/lib/habits';
import { syncReminders } from '@/lib/reminders';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/providers/auth-provider';

export type SyncStatus = 'off' | 'syncing' | 'synced' | 'error';

type HabitsState = {
  habits: Habit[];
  loaded: boolean;
  syncStatus: SyncStatus;
  lastSyncedAt: Date | null;
  onboarded: boolean;
  addHabit: (name: string) => void;
  /** Adds several habits at once, skipping names that already exist. */
  addHabits: (names: string[]) => void;
  updateHabit: (id: string, patch: Partial<Omit<Habit, 'id'>>) => void;
  toggleDay: (id: string, day: string) => void;
  deleteHabit: (id: string) => void;
  /** Removes every habit and its history from this device (and from the cloud on next sync). */
  resetAll: () => void;
  /** Adds the chosen habits (skipping names that already exist) and marks onboarding done. */
  completeOnboarding: (names: string[]) => void;
  syncNow: () => void;
  /** Pushes any pending local changes to the server right away (no-op when signed out). */
  flushSync: () => Promise<void>;
};

const HabitsContext = createContext<HabitsState | null>(null);

const TABLE = 'user_habits';
const PUSH_DELAY_MS = 800;

export function HabitsProvider({ children }: { children: ReactNode }) {
  const { session } = useAuth();
  const userId = session?.user.id ?? null;

  const [habits, setHabits] = useState<Habit[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [onboarded, setOnboarded] = useState(false);
  const [syncStatus, setSyncStatus] = useState<SyncStatus>('off');
  const [lastSyncedAt, setLastSyncedAt] = useState<Date | null>(null);

  const meta = useRef<SyncMeta>({ updatedAt: null, linkedUserId: null });
  const localChange = useRef(false);
  const pushTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pendingPush = useRef<Habit[] | null>(null);

  // ---- Load from the phone -------------------------------------------------
  useEffect(() => {
    Promise.all([loadHabits(), loadMeta(), loadOnboarded()]).then(([h, m, o]) => {
      meta.current = m;
      setHabits(h);
      setOnboarded(o);
      setLoaded(true);
    });
  }, []);

  // ---- Remote sync ---------------------------------------------------------
  async function push(list: Habit[]) {
    if (!supabase || !userId) return;
    setSyncStatus('syncing');
    const { error } = await supabase.from(TABLE).upsert({
      user_id: userId,
      data: list,
      updated_at: meta.current.updatedAt ?? new Date().toISOString(),
    });
    if (error) {
      setSyncStatus('error');
    } else {
      setSyncStatus('synced');
      setLastSyncedAt(new Date());
    }
  }

  async function sync() {
    if (!supabase || !userId || !loaded) return;
    const { data, error } = await supabase
      .from(TABLE)
      .select('data, updated_at')
      .eq('user_id', userId)
      .maybeSingle();
    if (error) {
      setSyncStatus('error');
      return;
    }

    const remote = data && isHabitList(data.data) ? migrate(data.data) : null;
    const remoteTime = data ? Date.parse(data.updated_at) : 0;
    const localTime = meta.current.updatedAt ? Date.parse(meta.current.updatedAt) : 0;

    if (meta.current.linkedUserId !== userId) {
      // First sign-in on this device: keep everything from both sides.
      const merged = remote ? mergeHabits(habits, remote) : habits;
      meta.current = { updatedAt: new Date().toISOString(), linkedUserId: userId };
      saveMeta(meta.current);
      setHabits(merged);
      await push(merged);
    } else if (remote && remoteTime > localTime) {
      // Another device changed things more recently: take the server copy.
      meta.current = { ...meta.current, updatedAt: data!.updated_at };
      saveMeta(meta.current);
      setHabits(remote);
      setSyncStatus('synced');
      setLastSyncedAt(new Date());
    } else if (!remote || localTime > remoteTime) {
      await push(habits);
    } else {
      setSyncStatus('synced');
      setLastSyncedAt(new Date());
    }
  }

  const pull = useEffectEvent(() => {
    void sync();
  });

  const schedulePush = useEffectEvent((list: Habit[]) => {
    if (!userId) return;
    if (pushTimer.current) clearTimeout(pushTimer.current);
    pendingPush.current = list;
    pushTimer.current = setTimeout(() => void flushSync(), PUSH_DELAY_MS);
  });

  async function flushSync() {
    if (pushTimer.current) clearTimeout(pushTimer.current);
    pushTimer.current = null;
    const list = pendingPush.current;
    pendingPush.current = null;
    if (list) await push(list);
  }

  // Sync when the user signs in (or on launch with a saved session).
  useEffect(() => {
    // sync() only sets state after awaiting the network, so this can't cascade renders.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (userId && loaded) pull();
  }, [userId, loaded]);

  // Pick up changes from other devices when the app comes back to the foreground.
  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') pull();
    });
    return () => sub.remove();
  }, []);

  // Save every change to the phone; push user edits to the server.
  useEffect(() => {
    if (!loaded) return;
    saveHabits(habits);
    if (localChange.current) {
      localChange.current = false;
      meta.current = { ...meta.current, updatedAt: new Date().toISOString() };
      saveMeta(meta.current);
      schedulePush(habits);
    }
  }, [habits, loaded]);

  // Reschedule notifications only when something reminder-related changes.
  const reminderSignature = JSON.stringify(
    habits.map(({ id, name, reminder }) => ({ id, name, reminder })),
  );
  useEffect(() => {
    if (loaded) syncReminders(JSON.parse(reminderSignature));
  }, [reminderSignature, loaded]);

  // ---- Actions -------------------------------------------------------------
  function update(fn: (prev: Habit[]) => Habit[]) {
    localChange.current = true;
    setHabits(fn);
  }

  function addHabit(name: string) {
    if (!name.trim()) return;
    update((prev) => [...prev, newHabit(name, prev.length)]);
  }

  function updateHabit(id: string, patch: Partial<Omit<Habit, 'id'>>) {
    update((prev) => prev.map((h) => (h.id === id ? { ...h, ...patch } : h)));
  }

  function addHabits(names: string[]) {
    update((prev) => {
      const existing = new Set(prev.map((h) => h.name.toLowerCase()));
      const fresh = names
        .map((n) => n.trim())
        .filter((n) => n && !existing.has(n.toLowerCase()));
      return [...prev, ...fresh.map((n, i) => newHabit(n, prev.length + i))];
    });
  }

  function completeOnboarding(names: string[]) {
    addHabits(names);
    setOnboarded(true);
    saveOnboarded();
  }

  function toggleDay(id: string, day: string) {
    update((prev) =>
      prev.map((h) => {
        if (h.id !== id) return h;
        const completed = { ...h.completed };
        if (completed[day]) delete completed[day];
        else completed[day] = true;
        return { ...h, completed };
      }),
    );
  }

  function deleteHabit(id: string) {
    update((prev) => prev.filter((h) => h.id !== id));
  }

  function resetAll() {
    update(() => []);
  }

  return (
    <HabitsContext.Provider
      value={{
        habits,
        loaded,
        syncStatus: userId ? syncStatus : 'off',
        lastSyncedAt,
        onboarded,
        addHabit,
        addHabits,
        updateHabit,
        toggleDay,
        deleteHabit,
        resetAll,
        completeOnboarding,
        flushSync,
        syncNow: () => {
          setSyncStatus('syncing');
          void sync();
        },
      }}>
      {children}
    </HabitsContext.Provider>
  );
}

export function useHabits() {
  const ctx = useContext(HabitsContext);
  if (!ctx) throw new Error('useHabits must be used inside <HabitsProvider>');
  return ctx;
}
