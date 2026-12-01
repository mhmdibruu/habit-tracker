import Ionicons from '@expo/vector-icons/Ionicons';
import * as Haptics from 'expo-haptics';
import type { ComponentProps } from 'react';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AccountButton } from '@/components/account-button';
import { CapsuleChart } from '@/components/capsule-chart';
import { ReflectionCard } from '@/components/coach-card';
import { ProgressBar } from '@/components/progress-bar';
import { ScreenBackground } from '@/components/screen-background';
import { Segment } from '@/components/segment';
import { TAB_BAR_SPACE } from '@/components/tab-bar';
import { currentStreak, dateKey, lastDays, splitName } from '@/lib/habits';
import { computeStats, streakSummary, type DayStat, type Period } from '@/lib/stats';
import { HEAT_RAMP, RADIUS, softShadow, useAppColors, type AppColors } from '@/lib/theme';
import { useCountUp } from '@/lib/use-count-up';
import { useHabits } from '@/providers/habits-provider';

const PERIODS: { key: Period; label: string }[] = [
  { key: 'week', label: 'Week' },
  { key: 'month', label: 'Month' },
  { key: 'year', label: 'Year' },
];

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

const pct = (done: number, possible: number) =>
  possible > 0 ? `${Math.round((done / possible) * 100)}%` : '–';

export default function StatsScreen() {
  const c = useAppColors();
  const insets = useSafeAreaInsets();
  const { habits } = useHabits();
  const [period, setPeriod] = useState<Period>('week');
  const [offset, setOffset] = useState(0);
  const [habitId, setHabitId] = useState<string | null>(null);
  const [selected, setSelected] = useState<number | null>(null);

  const filterHabit = habits.find((h) => h.id === habitId) ?? null;
  const scope = filterHabit ? [filterHabit] : habits;
  const stats = computeStats(scope, period, offset);
  const streaks = streakSummary(scope);
  const seriesColor = filterHabit?.color ?? c.accentStrong;
  const prevRate = computeStats(scope, period, offset + 1).rate;
  const trend =
    stats.rate !== null && prevRate !== null ? Math.round((stats.rate - prevRate) * 100) : null;
  const ratePct = useCountUp(stats.rate === null ? 0 : Math.round(stats.rate * 100));
  const last7 = lastDays(7).map(dateKey);

  function changePeriod(p: Period) {
    setPeriod(p);
    setOffset(0);
    setSelected(null);
  }

  function shift(delta: number) {
    Haptics.selectionAsync();
    setOffset((o) => Math.max(0, o + delta));
    setSelected(null);
  }

  const header = (
    <View style={styles.header}>
      <View style={{ flex: 1 }}>
        <Text style={[styles.eyebrow, { color: c.textMuted }]}>STATISTICS</Text>
        <Text style={[styles.title, { color: c.text }]}>{'Habit\nOverview'}</Text>
      </View>
      <AccountButton />
    </View>
  );

  if (habits.length === 0) {
    return (
      <View style={{ flex: 1 }}>
        <ScreenBackground />
        <View style={[styles.emptyWrap, { paddingTop: insets.top + 10 }]}>
          {header}
          <View style={[styles.empty, { backgroundColor: c.card }, softShadow(c)]}>
            <View style={[styles.emptyIcon, { backgroundColor: c.accentSoft }]}>
              <Ionicons name="bar-chart" size={30} color={c.accent} />
            </View>
            <Text style={[styles.emptyTitle, { color: c.text }]}>No stats yet</Text>
            <Text style={[styles.emptyText, { color: c.textMuted }]}>
              Add a habit on the Today tab and check it off to see your progress here.
            </Text>
          </View>
        </View>
      </View>
    );
  }

  const sel = selected !== null ? stats.buckets[selected] : null;
  // Month buckets map 1:1 onto days, so one readout covers bars and heatmap cells.
  let readout = 'Tap a day for details';
  if (sel) {
    readout = sel.future ? `${sel.title} · upcoming` : `${sel.title} · ${sel.done} of ${sel.possible} done`;
  }

  return (
    <View style={{ flex: 1 }}>
      <ScreenBackground />
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[
          styles.container,
          { paddingTop: insets.top + 10, paddingBottom: insets.bottom + TAB_BAR_SPACE + 24 },
        ]}>
        {header}

        <View style={styles.segmentRow}>
          <Segment<Period> fill options={PERIODS} value={period} onChange={changePeriod} />
        </View>

        {/* Habit focus */}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filters}>
          {[null, ...habits].map((h) => {
            const on = (h?.id ?? null) === habitId;
            return (
              <Pressable
                key={h?.id ?? 'all'}
                onPress={() => {
                  Haptics.selectionAsync();
                  setHabitId(h?.id ?? null);
                  setSelected(null);
                }}
                style={[
                  styles.filterChip,
                  { backgroundColor: on ? c.accentSoft : c.card, borderColor: on ? c.accent : c.border },
                ]}>
                {h && <View style={[styles.filterDot, { backgroundColor: h.color }]} />}
                <Text numberOfLines={1} style={[styles.filterText, { color: on ? c.accent : c.text }]}>
                  {h?.name ?? 'All habits'}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>

        {/* Overview + chart */}
        <View style={[styles.card, { backgroundColor: c.card }, softShadow(c)]}>
          <View style={styles.navRow}>
            <Text style={[styles.cardLabel, { color: c.textMuted }]}>Average completion rate</Text>
            <View style={styles.navArrows}>
              <Pressable
                onPress={() => shift(1)}
                hitSlop={10}
                accessibilityLabel="Previous period"
                style={[styles.arrow, { backgroundColor: c.empty }]}>
                <Ionicons name="chevron-back" size={16} color={c.text} />
              </Pressable>
              <Pressable
                onPress={() => shift(-1)}
                disabled={offset === 0}
                hitSlop={10}
                accessibilityLabel="Next period"
                style={[styles.arrow, { backgroundColor: c.empty, opacity: offset === 0 ? 0.35 : 1 }]}>
                <Ionicons name="chevron-forward" size={16} color={c.text} />
              </Pressable>
            </View>
          </View>
          <View style={styles.pctRow}>
            <Text style={[styles.bigPct, { color: c.text }]}>
              {stats.rate === null ? '–' : ratePct}
              {stats.rate !== null && <Text style={styles.bigPctSign}>%</Text>}
            </Text>
            {trend !== null && (
              <View
                style={[
                  styles.trend,
                  { backgroundColor: trend > 0 ? c.accentSoft : trend < 0 ? c.warning + '1F' : c.empty },
                ]}>
                <Ionicons
                  name={trend > 0 ? 'trending-up' : trend < 0 ? 'trending-down' : 'remove'}
                  size={14}
                  color={trend > 0 ? c.accent : trend < 0 ? c.warning : c.textMuted}
                />
                <Text
                  style={[
                    styles.trendText,
                    { color: trend > 0 ? c.accent : trend < 0 ? c.warning : c.textMuted },
                  ]}>
                  {trend === 0 ? 'Same as' : `${trend > 0 ? '+' : ''}${trend}% vs`} {offset === 0 ? 'last' : 'previous'} {period}
                </Text>
              </View>
            )}
          </View>
          <Text style={[styles.periodLabel, { color: c.textMuted }]}>{stats.label}</Text>

          {period === 'month' ? (
            <MonthHeatmap days={stats.days} selected={selected} onSelect={setSelected} colors={c} />
          ) : (
            <CapsuleChart
              buckets={stats.buckets}
              color={seriesColor}
              showValues={period === 'week'}
              selected={selected}
              onSelect={setSelected}
              colors={c}
            />
          )}
          {period === 'month' && (
            <Text style={[styles.readout, { color: sel ? c.text : c.textMuted }]}>{readout}</Text>
          )}
        </View>

        {/* Headline numbers */}
        <View style={styles.tiles}>
          <Tile icon="checkmark-done" label="Check-ins" value={stats.checkIns} colors={c} />
          <Tile
            icon={filterHabit ? 'flame' : 'sparkles'}
            label={filterHabit ? 'Streak' : 'Perfect days'}
            value={filterHabit ? streaks.current : stats.perfectDays}
            colors={c}
          />
          <Tile icon="trophy" label="Best streak" value={streaks.best} colors={c} />
        </View>

        {/* AI reflection (covers all habits, so hidden while one is in focus) */}
        {!filterHabit && <ReflectionCard span={period === 'week' ? 'weekly' : 'monthly'} />}

        {/* Per-habit breakdown */}
        {!filterHabit && (
          <View style={[styles.card, { backgroundColor: c.card }, softShadow(c)]}>
            <Text style={[styles.cardTitle, { color: c.text }]}>Habit analytics</Text>
            {stats.perHabit.map(({ habit, done, possible }) => {
              const { icon, label } = splitName(habit.name);
              return (
                <Pressable
                  key={habit.id}
                  onPress={() => {
                    Haptics.selectionAsync();
                    setHabitId(habit.id);
                    setSelected(null);
                  }}
                  style={({ pressed }) => [styles.habitRow, { opacity: pressed ? 0.6 : 1 }]}>
                  <View style={[styles.habitIcon, { backgroundColor: habit.color + '24' }]}>
                    <Text style={icon ? styles.habitEmoji : [styles.habitLetter, { color: habit.color }]}>
                      {icon ?? label.charAt(0).toUpperCase()}
                    </Text>
                  </View>
                  <View style={styles.habitBody}>
                    <View style={styles.habitTop}>
                      <Text numberOfLines={1} style={[styles.habitName, { color: c.text }]}>
                        {label}
                      </Text>
                      <Text style={[styles.habitValue, { color: c.text }]}>{pct(done, possible)}</Text>
                    </View>
                    <View style={styles.habitMeta}>
                      <View style={styles.week}>
                        {last7.map((k) => (
                          <View
                            key={k}
                            style={[
                              styles.weekDot,
                              habit.completed[k]
                                ? { backgroundColor: habit.color }
                                : { backgroundColor: c.empty, borderColor: c.border, borderWidth: 1 },
                            ]}
                          />
                        ))}
                      </View>
                      <Text style={[styles.habitStreak, { color: c.textMuted }]}>
                        🔥 {currentStreak(habit)}
                      </Text>
                    </View>
                    <ProgressBar
                      progress={possible ? done / possible : 0}
                      color={habit.color}
                      track={c.empty}
                      height={6}
                    />
                  </View>
                </Pressable>
              );
            })}
          </View>
        )}
      </ScrollView>
    </View>
  );
}

function Tile({
  icon,
  label,
  value,
  colors: c,
}: {
  icon: ComponentProps<typeof Ionicons>['name'];
  label: string;
  value: number;
  colors: AppColors;
}) {
  const shown = useCountUp(value);
  return (
    <View style={[styles.tile, { backgroundColor: c.card }, softShadow(c)]}>
      <View style={[styles.tileIcon, { backgroundColor: c.accentSoft }]}>
        <Ionicons name={icon} size={16} color={c.accent} />
      </View>
      <Text style={[styles.tileValue, { color: c.text }]}>{shown}</Text>
      <Text style={[styles.tileLabel, { color: c.textMuted }]} numberOfLines={1}>
        {label}
      </Text>
    </View>
  );
}

function MonthHeatmap({
  days,
  selected,
  onSelect,
  colors: c,
}: {
  days: DayStat[];
  selected: number | null;
  onSelect: (i: number | null) => void;
  colors: AppColors;
}) {
  const ramp = HEAT_RAMP;
  const lead = (days[0].date.getDay() + 6) % 7; // Monday-first grid
  const cells: (DayStat | null)[] = [...Array(lead).fill(null), ...days];
  while (cells.length % 7) cells.push(null);

  function level(d: DayStat) {
    if (d.future || d.possible === 0) return -2;
    const r = d.done / d.possible;
    if (r === 0) return -1;
    if (r < 0.34) return 0;
    if (r < 0.67) return 1;
    if (r < 1) return 2;
    return 3;
  }

  return (
    <View style={styles.heatmap}>
      <View style={styles.heatRow}>
        {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((l, i) => (
          <Text key={i} style={[styles.heatHeader, { color: c.textMuted }]}>
            {l}
          </Text>
        ))}
      </View>
      {Array.from({ length: cells.length / 7 }, (_, row) => (
        <View key={row} style={styles.heatRow}>
          {cells.slice(row * 7, row * 7 + 7).map((d, col) => {
            if (!d) return <View key={col} style={styles.heatCell} />;
            const i = days.indexOf(d);
            const isSel = selected === i;
            const lv = level(d);
            const bg = lv === -2 ? 'transparent' : lv === -1 ? c.empty : ramp[lv];
            return (
              <AnimatedPressable
                key={d.key}
                entering={FadeIn.delay(i * 14).duration(260)}
                onPress={() => {
                  Haptics.selectionAsync();
                  onSelect(isSel ? null : i);
                }}
                accessibilityLabel={`${d.key}: ${d.future ? 'upcoming' : pct(d.done, d.possible)}`}
                style={[
                  styles.heatCell,
                  {
                    backgroundColor: bg,
                    borderColor: isSel ? c.text : lv === -2 ? c.border : 'transparent',
                    borderWidth: isSel ? 2 : 1,
                  },
                ]}>
                <Text style={[styles.heatDay, { color: lv >= 2 ? '#F7F4EE' : c.textMuted }]}>
                  {d.date.getDate()}
                </Text>
              </AnimatedPressable>
            );
          })}
        </View>
      ))}
      <View style={styles.legend}>
        <Text style={[styles.legendText, { color: c.textMuted }]}>Less</Text>
        {[c.empty, ...ramp].map((col) => (
          <View key={col} style={[styles.legendSwatch, { backgroundColor: col }]} />
        ))}
        <Text style={[styles.legendText, { color: c.textMuted }]}>More</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { paddingHorizontal: 20, gap: 18 },
  header: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  eyebrow: { fontSize: 12, fontWeight: '700', letterSpacing: 0.8, marginBottom: 6 },
  title: { fontSize: 32, lineHeight: 35, fontWeight: '900', letterSpacing: -1 },
  segmentRow: { flexDirection: 'row', gap: 8 },
  filters: { gap: 8 },
  filterChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    height: 36,
    borderRadius: 999,
    borderWidth: StyleSheet.hairlineWidth,
    maxWidth: 200,
  },
  filterDot: { width: 9, height: 9, borderRadius: 5 },
  filterText: { fontSize: 14, fontWeight: '600' },

  card: { borderRadius: RADIUS.card, padding: 20, gap: 6 },
  cardLabel: { fontSize: 14, fontWeight: '600' },
  cardTitle: { fontSize: 20, fontWeight: '800', letterSpacing: -0.4, marginBottom: 8 },
  navRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  navArrows: { flexDirection: 'row', gap: 6 },
  arrow: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  pctRow: { flexDirection: 'row', alignItems: 'center', gap: 12, flexWrap: 'wrap' },
  bigPct: { fontSize: 52, lineHeight: 58, fontWeight: '900', letterSpacing: -2 },
  trend: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    height: 28,
    borderRadius: 999,
  },
  trendText: { fontSize: 12, fontWeight: '800' },
  bigPctSign: { fontSize: 26, letterSpacing: 0 },
  periodLabel: { fontSize: 14, fontWeight: '500', marginTop: -4 },
  readout: { fontSize: 13, fontWeight: '500', textAlign: 'center', marginTop: 4, minHeight: 18 },


  heatmap: { gap: 5, marginTop: 14 },
  heatRow: { flexDirection: 'row', gap: 5 },
  heatHeader: { flex: 1, textAlign: 'center', fontSize: 11, fontWeight: '700' },
  heatCell: { flex: 1, aspectRatio: 1, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  heatDay: { fontSize: 11, fontWeight: '700' },
  legend: { flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', gap: 4, marginTop: 6 },
  legendText: { fontSize: 11, marginHorizontal: 2 },
  legendSwatch: { width: 14, height: 14, borderRadius: 4 },

  tiles: { flexDirection: 'row', gap: 10 },
  tile: { flex: 1, borderRadius: RADIUS.tile, padding: 14, gap: 6 },
  tileIcon: { width: 30, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
  tileValue: { fontSize: 26, fontWeight: '900', letterSpacing: -0.8, marginTop: 4 },
  tileLabel: { fontSize: 12, fontWeight: '500' },

  habitRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 8 },
  habitIcon: { width: 44, height: 44, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  habitEmoji: { fontSize: 20 },
  habitLetter: { fontSize: 17, fontWeight: '900' },
  habitBody: { flex: 1, gap: 8 },
  habitTop: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  habitName: { flex: 1, fontSize: 15, fontWeight: '700' },
  habitValue: { fontSize: 14, fontWeight: '800' },
  habitMeta: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  week: { flexDirection: 'row', gap: 4 },
  weekDot: { width: 10, height: 10, borderRadius: 5 },
  habitStreak: { fontSize: 12, fontWeight: '700' },

  emptyWrap: { flex: 1, paddingHorizontal: 20, gap: 24 },
  empty: { alignItems: 'center', gap: 8, padding: 28, borderRadius: RADIUS.card },
  emptyIcon: { width: 68, height: 68, borderRadius: 34, alignItems: 'center', justifyContent: 'center', marginBottom: 6 },
  emptyTitle: { fontSize: 20, fontWeight: '800' },
  emptyText: { fontSize: 15, textAlign: 'center', maxWidth: 280 },
});
