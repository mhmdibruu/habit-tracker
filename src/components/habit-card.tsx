import Ionicons from '@expo/vector-icons/Ionicons';
import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, {
  Easing,
  FadeIn,
  FadeOut,
  interpolate,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';

import {
  currentStreak,
  dateKey,
  formatTime,
  milestoneProgress,
  parseKey,
  splitName,
  type Habit,
} from '@/lib/habits';
import { RADIUS, softShadow, useAppColors } from '@/lib/theme';
import { useHabits } from '@/providers/habits-provider';

type Props = {
  habit: Habit;
  /** The day being logged (YYYY-MM-DD). Defaults to today. */
  day?: string;
  onToggle: (day: string) => void;
};

const SPARKS = 8;
const EASE_OUT = Easing.out(Easing.cubic);

export function HabitCard({ habit, day, onToggle }: Props) {
  const c = useAppColors();
  const today = dateKey(new Date());
  const target = day ?? today;
  const isToday = target === today;
  const done = !!habit.completed[target];
  const streak = currentStreak(habit);
  const milestone = milestoneProgress(streak);
  const atRisk = isToday && streak > 0 && !done;
  const { icon, label } = splitName(habit.name);

  // fill: colour wash across the card (0 → 1). burst: sparks around the check. float: the "🔥 N" pop.
  const fill = useSharedValue(done ? 1 : 0);
  const scale = useSharedValue(1);
  const burst = useSharedValue(0);
  const float = useSharedValue(0);
  const [floatText, setFloatText] = useState('');
  const { deleteHabit } = useHabits();
  // Long-press "delete mode": the check button turns into a trash button for a few seconds.
  const [armed, setArmed] = useState(false);

  useEffect(() => {
    if (!armed) return;
    const t = setTimeout(() => setArmed(false), 4000);
    return () => clearTimeout(t);
  }, [armed]);

  // Gentle side-to-side wiggle while delete mode is on (static under reduced motion).
  const reduceMotion = useReducedMotion();
  const jiggle = useSharedValue(0);
  useEffect(() => {
    if (armed && !reduceMotion) {
      const ease = Easing.inOut(Easing.sin);
      jiggle.set(
        withSequence(
          withTiming(-1, { duration: 70, easing: ease }),
          withRepeat(withTiming(1, { duration: 140, easing: ease }), -1, true),
        ),
      );
    } else {
      jiggle.set(withTiming(0, { duration: 120, easing: EASE_OUT }));
    }
  }, [armed, reduceMotion, jiggle]);
  const jiggleStyle = useAnimatedStyle(() => ({
    transform: [{ rotate: `${jiggle.get() * 1.2}deg` }],
  }));

  // Keep the wash in sync when the day changes or the habit is toggled elsewhere.
  useEffect(() => {
    fill.set(withTiming(done ? 1 : 0, { duration: done ? 480 : 220, easing: EASE_OUT }));
  }, [done, fill]);

  const fillStyle = useAnimatedStyle(() => ({ width: `${fill.get() * 100}%` }));
  const checkStyle = useAnimatedStyle(() => ({ transform: [{ scale: scale.get() }] }));
  const floatStyle = useAnimatedStyle(() => ({
    opacity: interpolate(float.get(), [0, 0.15, 0.7, 1], [0, 1, 1, 0]),
    transform: [{ translateY: interpolate(float.get(), [0, 1], [4, -30]) }],
  }));

  function toggle() {
    if (!done) {
      const next = isToday ? streak + 1 : 0;
      scale.set(
        withSequence(
          withTiming(0.88, { duration: 80, easing: Easing.out(Easing.quad) }),
          withTiming(1, { duration: 220, easing: EASE_OUT }),
        ),
      );
      burst.set(0);
      burst.set(withDelay(60, withTiming(1, { duration: 520, easing: EASE_OUT })));
      setFloatText(isToday ? (milestoneProgress(next).justReached ? `🏅 ${next} days` : `🔥 ${next}`) : '+1');
      float.set(0);
      float.set(withDelay(80, withTiming(1, { duration: 900, easing: Easing.out(Easing.quad) })));

      if (isToday && milestoneProgress(next).justReached) {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      } else {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
      }
    } else {
      Haptics.selectionAsync();
    }
    onToggle(target);
  }

  // One status line, most urgent first.
  let status: { text: string; color: string };
  if (!isToday) {
    const dayName = parseKey(target).toLocaleDateString(undefined, { weekday: 'long' });
    status = { text: done ? `Done on ${dayName}` : `Not logged on ${dayName}`, color: c.textMuted };
  } else if (atRisk) {
    status = { text: `${streak}-day streak at risk`, color: c.warning };
  } else if (done && milestone.justReached) {
    status = { text: `🏅 ${streak}-day milestone!`, color: c.text };
  } else if (done) {
    status = { text: `Done today · 🔥 ${streak} day${streak === 1 ? '' : 's'}`, color: c.textMuted };
  } else if (streak > 0) {
    status = {
      text: `🔥 ${streak} day${streak === 1 ? '' : 's'} · ${milestone.remaining} to ${milestone.target}`,
      color: c.textMuted,
    };
  } else {
    status = { text: 'Start your streak today', color: c.textMuted };
  }

  const reminder =
    isToday && habit.reminder?.enabled && !done ? formatTime(habit.reminder.hour, habit.reminder.minute) : null;

  function confirmDelete() {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
    Alert.alert('Delete habit?', `"${habit.name}" and its history will be removed.`, [
      { text: 'Cancel', style: 'cancel', onPress: () => setArmed(false) },
      { text: 'Delete', style: 'destructive', onPress: () => deleteHabit(habit.id) },
    ]);
  }

  return (
    <Animated.View style={jiggleStyle}>
      <Pressable
        onPress={() => {
          if (armed) {
            setArmed(false);
            return;
          }
          router.push({ pathname: '/habit/[id]', params: { id: habit.id } });
        }}
        onLongPress={() => {
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
          setArmed(true);
        }}
        delayLongPress={400}
        accessibilityHint="Opens habit details. Long press for delete."
        accessibilityActions={[{ name: 'longpress', label: 'Show delete option' }]}
        onAccessibilityAction={(e) => {
          if (e.nativeEvent.actionName === 'longpress') setArmed(true);
        }}
        style={({ pressed }) => [
          styles.card,
          softShadow(c),
          {
            backgroundColor: c.card,
            borderColor: armed ? c.danger : atRisk ? c.warning : done ? habit.color + '40' : 'transparent',
            opacity: pressed && !armed ? 0.85 : 1,
          },
        ]}>
        {/* Colour wash, clipped to the card's rounded shape */}
        <View style={styles.washClip} pointerEvents="none">
          <Animated.View style={[styles.wash, { backgroundColor: habit.color + '1C' }, fillStyle]} />
        </View>

        <View style={[styles.icon, { backgroundColor: habit.color + '24' }]}>
          {icon ? (
            <Text style={styles.iconEmoji}>{icon}</Text>
          ) : (
            <Text style={[styles.iconLetter, { color: habit.color }]}>{label.charAt(0).toUpperCase()}</Text>
          )}
        </View>

        <View style={styles.text}>
          <Text style={[styles.name, { color: c.text }]} numberOfLines={1}>
            {label}
          </Text>
          <View style={styles.statusRow}>
            {atRisk && <Ionicons name="warning" size={13} color={c.warning} />}
            <Text style={[styles.status, { color: status.color }]} numberOfLines={1}>
              {status.text}
            </Text>
            {reminder && (
              <>
                <Ionicons name="notifications-outline" size={12} color={c.textMuted} />
                <Text style={[styles.status, { color: c.textMuted }]}>{reminder}</Text>
              </>
            )}
          </View>
        </View>

        {armed ? (
          <Animated.View entering={FadeIn.duration(160)} exiting={FadeOut.duration(120)}>
            <Pressable
              onPress={confirmDelete}
              hitSlop={10}
              accessibilityRole="button"
              accessibilityLabel={`Delete ${habit.name}`}
              style={({ pressed }) => [styles.check, styles.trash, { backgroundColor: c.danger, opacity: pressed ? 0.8 : 1 }]}>
              <Ionicons name="trash-outline" size={21} color="#FFFFFF" />
            </Pressable>
          </Animated.View>
        ) : (
          <Pressable
            onPress={toggle}
            hitSlop={10}
            accessibilityRole="checkbox"
            accessibilityState={{ checked: done }}
            accessibilityLabel={`Mark ${habit.name} done ${isToday ? 'today' : 'on ' + target}`}>
            <View style={styles.checkWrap}>
              {Array.from({ length: SPARKS }, (_, i) => (
                <Spark key={i} index={i} progress={burst} color={i % 2 ? habit.color : c.accent} />
              ))}
              <Animated.View
                style={[
                  styles.check,
                  {
                    borderColor: done ? habit.color : c.border,
                    backgroundColor: done ? habit.color : c.empty,
                  },
                  checkStyle,
                ]}>
                <Ionicons name="checkmark" size={22} color={done ? '#FFFFFF' : c.textMuted + '66'} />
              </Animated.View>
              <Animated.Text
                pointerEvents="none"
                style={[styles.float, { color: c.text, backgroundColor: c.card, borderColor: c.border }, floatStyle]}>
                {floatText}
              </Animated.Text>
            </View>
          </Pressable>
        )}
      </Pressable>
    </Animated.View>
  );
}

/** One dot flying outward from the check and fading. */
function Spark({ index, progress, color }: { index: number; progress: SharedValue<number>; color: string }) {
  const angle = (index / SPARKS) * Math.PI * 2;
  const style = useAnimatedStyle(() => {
    const p = progress.get();
    const r = 16 + p * 18;
    return {
      opacity: p === 0 || p === 1 ? 0 : interpolate(p, [0, 0.2, 1], [0, 1, 0]),
      transform: [
        { translateX: Math.cos(angle) * r },
        { translateY: Math.sin(angle) * r },
        { scale: interpolate(p, [0, 1], [1, 0.4]) },
      ],
    };
  });
  return <Animated.View pointerEvents="none" style={[styles.spark, { backgroundColor: color }, style]} />;
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingVertical: 14,
    paddingLeft: 14,
    paddingRight: 16,
    borderRadius: RADIUS.row + 4,
    borderWidth: 1.5,
  },
  washClip: { ...StyleSheet.absoluteFill, borderRadius: RADIUS.row + 3, overflow: 'hidden' },
  wash: { position: 'absolute', left: 0, top: 0, bottom: 0 },
  icon: { width: 50, height: 50, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  iconEmoji: { fontSize: 24 },
  iconLetter: { fontSize: 20, fontWeight: '900' },
  text: { flex: 1, gap: 4 },
  name: { fontSize: 17, fontWeight: '700', letterSpacing: -0.2 },
  statusRow: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  status: { fontSize: 13, fontWeight: '500', flexShrink: 1 },
  checkWrap: { width: 46, height: 46, alignItems: 'center', justifyContent: 'center' },
  check: {
    width: 46,
    height: 46,
    borderRadius: 23,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  trash: { borderWidth: 0 },
  spark: { position: 'absolute', width: 6, height: 6, borderRadius: 3 },
  float: {
    position: 'absolute',
    top: -16,
    alignSelf: 'center',
    fontSize: 12,
    fontWeight: '800',
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 999,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
    minWidth: 40,
    textAlign: 'center',
  },
});
