import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, {
  Easing,
  FadeIn,
  FadeInDown,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
  ZoomIn,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { LiquidFill } from '@/components/liquid-fill';
import { ScreenBackground } from '@/components/screen-background';
import { currentStreak, milestoneProgress, splitName } from '@/lib/habits';
import { computeStats, perfectDayStreak } from '@/lib/stats';
import { useHabits } from '@/providers/habits-provider';

const INK = '#1E2414';
const TEXT = '#232A17';
const MUTED = '#55603D';
const HEADLINES = ['Perfect day!', 'You crushed it!', 'Clean sweep!', 'All done!', 'Unstoppable!'];

export default function CelebrateScreen() {
  const insets = useSafeAreaInsets();
  const reduceMotion = useReducedMotion();
  const { habits } = useHabits();
  const [headline] = useState(() => HEADLINES[Math.floor(Math.random() * HEADLINES.length)]);
  // Content waits for the liquid to rise and settle.
  const D = reduceMotion ? 0 : 1350;

  const perfectStreak = perfectDayStreak(habits);
  const monthPerfect = computeStats(habits, 'month', 0).perfectDays;
  const streaks = habits.map((h) => ({ habit: h, streak: currentStreak(h) }));
  const milestonesToday = streaks.filter((s) => s.streak > 0 && milestoneProgress(s.streak).justReached);
  const nextUp = streaks
    .map((s) => ({ ...s, m: milestoneProgress(s.streak) }))
    .sort((a, b) => a.m.remaining - b.m.remaining)[0];

  // Trophy floats gently once it's in.
  const bob = useSharedValue(0);
  useEffect(() => {
    if (!reduceMotion) {
      bob.set(
        withDelay(
          D + 400,
          withRepeat(
            withSequence(
              withTiming(-6, { duration: 1400, easing: Easing.inOut(Easing.sin) }),
              withTiming(0, { duration: 1400, easing: Easing.inOut(Easing.sin) }),
            ),
            -1,
            false,
          ),
        ),
      );
    }
    // Soft taps while the liquid rises, then a success buzz as the results appear.
    const taps = [150, 450, 750, 1050].map((ms) =>
      setTimeout(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light), ms),
    );
    const done = setTimeout(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success), D);
    return () => [...taps, done].forEach(clearTimeout);
  }, [bob, D, reduceMotion]);

  const trophyStyle = useAnimatedStyle(() => ({ transform: [{ translateY: bob.get() }] }));

  function close() {
    Haptics.selectionAsync();
    router.back();
  }

  return (
    <View style={[styles.root, { paddingTop: insets.top + 32, paddingBottom: insets.bottom + 20 }]}>
      <ScreenBackground />
      <LiquidFill />

      <View style={styles.content}>
        <Animated.View entering={ZoomIn.delay(D).duration(450).easing(Easing.out(Easing.back(1.4)))}>
          <Animated.View style={[styles.trophyBadge, trophyStyle]}>
            <Text style={styles.trophy}>🏆</Text>
          </Animated.View>
        </Animated.View>

        <Animated.Text entering={FadeInDown.delay(D + 150).duration(400)} style={styles.headline}>
          {headline}
        </Animated.Text>
        <Animated.Text entering={FadeInDown.delay(D + 250).duration(400)} style={styles.subhead}>
          You finished all {habits.length} habit{habits.length === 1 ? '' : 's'} today.
        </Animated.Text>

        {/* Today's habits pop in one by one */}
        <View style={styles.lineup}>
          {habits.slice(0, 8).map((h, i) => {
            const { icon, label } = splitName(h.name);
            return (
              <Animated.View
                key={h.id}
                entering={ZoomIn.delay(D + 350 + i * 70).duration(300)}
                style={[styles.lineupItem, { borderColor: h.color }]}>
                <Text style={icon ? styles.lineupEmoji : [styles.lineupLetter, { color: h.color }]}>
                  {icon ?? label.charAt(0).toUpperCase()}
                </Text>
              </Animated.View>
            );
          })}
        </View>

        <Animated.View entering={FadeInDown.delay(D + 500).duration(400)} style={styles.statsRow}>
          <BigStat value={`${perfectStreak}🔥`} label={perfectStreak === 1 ? 'perfect day' : 'perfect days in a row'} />
          <BigStat value={String(monthPerfect)} label="perfect days this month" />
        </Animated.View>

        {milestonesToday.length > 0 && (
          <Animated.View entering={FadeInDown.delay(D + 620).duration(400)} style={styles.panel}>
            {milestonesToday.map(({ habit, streak }) => (
              <Text key={habit.id} style={styles.panelText}>
                🏅 <Text style={styles.bold}>{habit.name}</Text> hit a {streak}-day milestone!
              </Text>
            ))}
          </Animated.View>
        )}

        {nextUp && (
          <Animated.View entering={FadeInDown.delay(D + 720).duration(400)} style={styles.panel}>
            <Text style={styles.panelLabel}>TOMORROW</Text>
            <Text style={styles.panelText}>
              {perfectStreak > 0 ? `Make it ${perfectStreak + 1} perfect days in a row. ` : ''}
              <Text style={styles.bold}>{nextUp.habit.name}</Text> is {nextUp.m.remaining} day
              {nextUp.m.remaining === 1 ? '' : 's'} from 🏅 {nextUp.m.target}.
            </Text>
          </Animated.View>
        )}
      </View>

      <Animated.View entering={FadeIn.delay(D + 850).duration(400)} style={styles.actions}>
        <Pressable onPress={close} style={({ pressed }) => [styles.primary, { opacity: pressed ? 0.85 : 1 }]}>
          <Text style={styles.primaryText}>See you tomorrow 👋</Text>
        </Pressable>
        <Pressable
          onPress={() => {
            Haptics.selectionAsync();
            router.back();
            router.navigate('/stats');
          }}
          hitSlop={8}>
          <Text style={styles.secondaryText}>View my stats</Text>
        </Pressable>
      </Animated.View>
    </View>
  );
}

function BigStat({ value, label }: { value: string; label: string }) {
  return (
    <View style={styles.bigStat}>
      <Text style={styles.bigStatValue}>{value}</Text>
      <Text style={styles.bigStatLabel}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, paddingHorizontal: 24 },
  content: { flex: 1, justifyContent: 'center', alignItems: 'center', gap: 14 },
  trophyBadge: {
    width: 120,
    height: 120,
    borderRadius: 60,
    backgroundColor: 'rgba(255,255,255,0.7)',
    borderWidth: 4,
    borderColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  trophy: { fontSize: 60 },
  headline: { color: TEXT, fontSize: 40, fontWeight: '900', letterSpacing: -1.2, textAlign: 'center' },
  subhead: { color: MUTED, fontSize: 17, fontWeight: '500', textAlign: 'center' },
  lineup: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 8, marginTop: 4 },
  lineupItem: {
    width: 42,
    height: 42,
    borderRadius: 21,
    borderWidth: 2,
    backgroundColor: 'rgba(255,255,255,0.85)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  lineupEmoji: { fontSize: 20 },
  lineupLetter: { fontSize: 17, fontWeight: '900' },
  statsRow: { flexDirection: 'row', gap: 12, marginTop: 8 },
  bigStat: {
    flex: 1,
    backgroundColor: 'rgba(255,255,255,0.6)',
    borderRadius: 22,
    paddingVertical: 18,
    paddingHorizontal: 12,
    alignItems: 'center',
    gap: 4,
  },
  bigStatValue: { color: '#4E6126', fontSize: 34, fontWeight: '900', letterSpacing: -1 },
  bigStatLabel: { color: MUTED, fontSize: 13, fontWeight: '500', textAlign: 'center' },
  panel: {
    alignSelf: 'stretch',
    backgroundColor: 'rgba(255,255,255,0.6)',
    borderRadius: 22,
    padding: 16,
    gap: 6,
  },
  panelLabel: { color: MUTED, fontSize: 12, fontWeight: '800', letterSpacing: 0.8 },
  panelText: { color: TEXT, fontSize: 15, lineHeight: 21 },
  bold: { fontWeight: '800', color: TEXT },
  actions: { gap: 16, alignItems: 'center' },
  primary: {
    alignSelf: 'stretch',
    height: 58,
    borderRadius: 999,
    backgroundColor: INK,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryText: { color: '#F7F4EE', fontSize: 18, fontWeight: '800' },
  secondaryText: { color: TEXT, fontSize: 16, fontWeight: '700' },
});
