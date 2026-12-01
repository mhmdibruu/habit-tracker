import Ionicons from '@expo/vector-icons/Ionicons';
import * as Haptics from 'expo-haptics';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import Animated, { Easing, FadeIn, FadeOut, LinearTransition } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AccountButton } from '@/components/account-button';
import { NudgeCard } from '@/components/coach-card';
import { HabitCard } from '@/components/habit-card';
import { IconButton } from '@/components/icon-button';
import { LiquidProgress } from '@/components/liquid-progress';
import { ScreenBackground } from '@/components/screen-background';
import { Segment } from '@/components/segment';
import { TAB_BAR_SPACE } from '@/components/tab-bar';
import { WeekStrip } from '@/components/week-strip';
import { dateKey, habitStartKey, parseKey, splitName, SUGGESTED_HABITS, type Habit } from '@/lib/habits';
import { RADIUS, softShadow, useAppColors, type AppColors } from '@/lib/theme';
import { useHabits } from '@/providers/habits-provider';

type Filter = 'all' | 'todo' | 'done';

function greeting() {
  const h = new Date().getHours();
  if (h < 5) return 'Good night';
  if (h < 12) return 'Good morning';
  if (h < 18) return 'Good afternoon';
  return 'Good evening';
}

export default function TodayScreen() {
  const c = useAppColors();
  const insets = useSafeAreaInsets();
  const { habits, loaded, addHabit, toggleDay } = useHabits();
  const today = dateKey(new Date());
  const [day, setDay] = useState(today);
  const [filter, setFilter] = useState<Filter>('all');

  // Only habits that existed on the selected day can be logged for it.
  const dayHabits = habits.filter((h) => habitStartKey(h) <= day);
  const doneOnDay = dayHabits.filter((h) => h.completed[day]);
  const todoOnDay = dayHabits.filter((h) => !h.completed[day]);
  const doneToday = habits.filter((h) => h.completed[today]).length;
  const shown = filter === 'todo' ? todoOnDay : filter === 'done' ? doneOnDay : [...todoOnDay, ...doneOnDay];

  function openExplore() {
    Haptics.selectionAsync();
    router.push('/explore');
  }

  function handleToggle(habit: Habit, key: string) {
    const wasDone = !!habit.completed[key];
    toggleDay(habit.id, key);
    // Completing the last habit of the day earns the big reward: the full-screen celebration.
    if (key === today && !wasDone && doneToday === habits.length - 1) {
      setTimeout(() => router.push('/celebrate'), 450);
    }
  }

  if (!loaded) {
    return (
      <View style={styles.center}>
        <ScreenBackground />
        <ActivityIndicator color={c.accent} />
      </View>
    );
  }

  const dateLabel = new Date().toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'short' });

  return (
    <View style={{ flex: 1 }}>
      <ScreenBackground />
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          contentContainerStyle={[
            styles.container,
            { paddingTop: insets.top + 10, paddingBottom: insets.bottom + TAB_BAR_SPACE + 24 },
          ]}>
          {/* Header */}
          <View style={styles.header}>
            <AccountButton />
            <View style={styles.headerText}>
              <Text style={[styles.hello, { color: c.text }]}>{greeting()}</Text>
              <Text style={[styles.date, { color: c.textMuted }]}>{dateLabel}</Text>
            </View>
            <IconButton
              icon="settings-outline"
              onPress={() => {
                Haptics.selectionAsync();
                router.push('/settings');
              }}
              accessibilityLabel="Settings"
            />
          </View>

          {habits.length === 0 ? (
            <EmptyState colors={c} onPick={addHabit} onExplore={openExplore} />
          ) : (
            <>
              <Hero habits={dayHabits} done={doneOnDay.length} day={day} isToday={day === today} colors={c} />

              <WeekStrip habits={habits} selected={day} onSelect={setDay} />

              {day === today && <NudgeCard />}

              <View style={styles.section}>
                <Text style={[styles.sectionTitle, { color: c.text }]}>
                  {day === today ? 'Your habits' : `Log for ${parseKey(day).toLocaleDateString(undefined, { weekday: 'long' })}`}
                </Text>
                <View style={styles.filters}>
                  <Segment<Filter>
                    fill
                    value={filter}
                    onChange={setFilter}
                    options={[
                      { key: 'all', label: 'All' },
                      { key: 'todo', label: `To do · ${todoOnDay.length}` },
                      { key: 'done', label: `Done · ${doneOnDay.length}` },
                    ]}
                  />
                </View>
              </View>

              <View style={styles.list}>
                {shown.length === 0 ? (
                  <Text style={[styles.listEmpty, { color: c.textMuted }]}>
                    {filter === 'todo'
                      ? 'Nothing left. Lovely work.'
                      : filter === 'done'
                        ? 'Nothing checked off yet.'
                        : 'No habits had started on this day.'}
                  </Text>
                ) : (
                  shown.map((h) => (
                    <Animated.View
                      key={h.id}
                      entering={FadeIn.duration(250)}
                      exiting={FadeOut.duration(150)}
                      layout={LinearTransition.duration(260).easing(Easing.out(Easing.cubic))}>
                      <HabitCard habit={h} day={day} onToggle={(key) => handleToggle(h, key)} />
                    </Animated.View>
                  ))
                )}
              </View>
            </>
          )}

          <Pressable
            onPress={openExplore}
            style={({ pressed }) => [styles.newHabit, { borderColor: c.textMuted + '55', opacity: pressed ? 0.6 : 1 }]}>
            <Ionicons name="compass-outline" size={20} color={c.textMuted} />
            <Text style={[styles.newHabitText, { color: c.textMuted }]}>Explore more habits</Text>
          </Pressable>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

function Hero({
  habits,
  done,
  day,
  isToday,
  colors: c,
}: {
  habits: Habit[];
  done: number;
  day: string;
  isToday: boolean;
  colors: AppColors;
}) {
  const total = habits.length;
  const allDone = total > 0 && done === total;
  const pct = total ? Math.round((done / total) * 100) : 0;
  const stack = habits.slice(0, 4);
  const extra = habits.length - stack.length;
  const weekday = parseKey(day).toLocaleDateString(undefined, { weekday: 'long' });

  let sub: string;
  if (total === 0) sub = 'No habits yet on this day';
  else if (allDone) sub = isToday ? 'Every habit checked off' : `Perfect ${weekday}`;
  else if (total - done === 1) sub = 'One more to go. You’ve got this.';
  else sub = `${done} of ${total} done · ${total - done} left`;

  return (
    <LinearGradient
      colors={[c.accentStrong, c.accentEnd]}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={[styles.hero, softShadow(c)]}>
      <Ionicons name="leaf" size={190} color="#F7F4EE" style={styles.heroLeaf} />

      <View style={styles.heroTop}>
        <View style={{ flex: 1, gap: 6 }}>
          <Text style={styles.heroTitle}>{isToday ? 'Daily\nProgress' : `${weekday}\nRecap`}</Text>
          <Text style={styles.heroSub}>{sub}</Text>
        </View>
        <Text style={styles.heroPct}>
          {pct}
          <Text style={styles.heroPctSign}>%</Text>
        </Text>
      </View>

      <View style={styles.heroBottom}>
        <View style={styles.stack}>
          {stack.map((h, i) => {
            const { icon, label } = splitName(h.name);
            return (
              <View
                key={h.id}
                style={[
                  styles.stackItem,
                  { marginLeft: i === 0 ? 0 : -10, backgroundColor: h.completed[day] ? '#F7F4EE' : '#F7F4EE99' },
                ]}>
                <Text style={icon ? styles.stackEmoji : [styles.stackLetter, { color: h.color }]}>
                  {icon ?? label.charAt(0).toUpperCase()}
                </Text>
              </View>
            );
          })}
          {extra > 0 && (
            <View style={[styles.stackItem, styles.stackMore]}>
              <Text style={styles.stackMoreText}>+{extra}</Text>
            </View>
          )}
        </View>
        {allDone && isToday ? (
          <Pressable onPress={() => router.push('/celebrate')} hitSlop={8} style={styles.heroLink}>
            <Text style={styles.heroLinkText}>Summary</Text>
            <Ionicons name="arrow-forward" size={14} color="#1E2414" />
          </Pressable>
        ) : null}
      </View>

      <LiquidProgress progress={total ? done / total : 0} color="#DDE8AE" track="rgba(247,244,238,0.16)" />
    </LinearGradient>
  );
}

function EmptyState({
  colors: c,
  onPick,
  onExplore,
}: {
  colors: AppColors;
  onPick: (name: string) => void;
  onExplore: () => void;
}) {
  return (
    <View style={[styles.empty, { backgroundColor: c.card }, softShadow(c)]}>
      <View style={[styles.emptyIcon, { backgroundColor: c.accentSoft }]}>
        <Ionicons name="leaf" size={34} color={c.accent} />
      </View>
      <Text style={[styles.emptyTitle, { color: c.text }]}>Build your first streak</Text>
      <Text style={[styles.emptyText, { color: c.textMuted }]}>Pick one to start, or explore dozens more.</Text>
      <View style={styles.chips}>
        {SUGGESTED_HABITS.slice(0, 6).map((name) => (
          <Pressable
            key={name}
            onPress={() => {
              Haptics.selectionAsync();
              onPick(name);
            }}
            style={({ pressed }) => [
              styles.chip,
              { backgroundColor: c.bgTop, borderColor: c.border, opacity: pressed ? 0.6 : 1 },
            ]}>
            <Text style={[styles.chipText, { color: c.text }]}>{name}</Text>
          </Pressable>
        ))}
      </View>
      <Pressable
        onPress={onExplore}
        style={({ pressed }) => [styles.emptyButton, { backgroundColor: c.ink, opacity: pressed ? 0.8 : 1 }]}>
        <Ionicons name="compass-outline" size={18} color="#F7F4EE" />
        <Text style={styles.emptyButtonText}>Explore habits</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  container: { paddingHorizontal: 20, gap: 22 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  headerText: { flex: 1, alignItems: 'center', gap: 2 },
  hello: { fontSize: 19, fontWeight: '800', letterSpacing: -0.3 },
  date: { fontSize: 13, fontWeight: '500' },

  hero: { borderRadius: RADIUS.card, padding: 22, gap: 18, overflow: 'hidden' },
  heroLeaf: { position: 'absolute', right: -40, bottom: -50, opacity: 0.1, transform: [{ rotate: '-25deg' }] },
  heroTop: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  heroTitle: { color: '#F7F4EE', fontSize: 30, lineHeight: 33, fontWeight: '900', letterSpacing: -0.8 },
  heroSub: { color: 'rgba(247,244,238,0.8)', fontSize: 14, fontWeight: '500' },
  heroPct: { color: '#F7F4EE', fontSize: 56, lineHeight: 60, fontWeight: '900', letterSpacing: -2 },
  heroPctSign: { fontSize: 26, fontWeight: '800', letterSpacing: 0 },
  heroBottom: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 38 },
  stack: { flexDirection: 'row', alignItems: 'center' },
  stackItem: {
    width: 38,
    height: 38,
    borderRadius: 19,
    borderWidth: 2,
    borderColor: 'rgba(30,36,20,0.25)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  stackEmoji: { fontSize: 17 },
  stackLetter: { fontSize: 15, fontWeight: '900' },
  stackMore: { marginLeft: -10, backgroundColor: 'rgba(247,244,238,0.25)' },
  stackMoreText: { color: '#F7F4EE', fontSize: 13, fontWeight: '800' },
  heroLink: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#F7F4EE',
    paddingHorizontal: 14,
    height: 36,
    borderRadius: 18,
  },
  heroLinkText: { color: '#1E2414', fontSize: 14, fontWeight: '800' },

  section: { gap: 14, marginTop: 2 },
  sectionTitle: { fontSize: 22, fontWeight: '800', letterSpacing: -0.5 },
  filters: { flexDirection: 'row', gap: 8 },
  list: { gap: 12, marginTop: -6 },
  listEmpty: { fontSize: 15, textAlign: 'center', paddingVertical: 24 },

  newHabit: {
    height: 58,
    borderRadius: 999,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    flexDirection: 'row',
    gap: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  newHabitText: { fontSize: 16, fontWeight: '700' },

  empty: { alignItems: 'center', gap: 8, padding: 24, borderRadius: RADIUS.card },
  emptyIcon: { width: 72, height: 72, borderRadius: 36, alignItems: 'center', justifyContent: 'center', marginBottom: 6 },
  emptyTitle: { fontSize: 22, fontWeight: '800', letterSpacing: -0.4 },
  emptyText: { fontSize: 15, textAlign: 'center', maxWidth: 260 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 8, marginTop: 12 },
  chip: { paddingHorizontal: 14, paddingVertical: 10, borderRadius: 999, borderWidth: StyleSheet.hairlineWidth },
  chipText: { fontSize: 15, fontWeight: '500' },
  emptyButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    height: 50,
    paddingHorizontal: 22,
    borderRadius: 999,
    marginTop: 14,
  },
  emptyButtonText: { color: '#F7F4EE', fontSize: 16, fontWeight: '800' },
});
