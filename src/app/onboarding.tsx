import Ionicons from '@expo/vector-icons/Ionicons';
import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import { useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import Animated, { FadeIn, FadeOut } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { HabitPickRow } from '@/components/habit-pick-row';
import { ScreenBackground } from '@/components/screen-background';
import { SUGGESTED_HABITS } from '@/lib/habits';
import { RADIUS, softShadow, useAppColors, type AppColors } from '@/lib/theme';
import { useHabits } from '@/providers/habits-provider';

const INTRO = [
  {
    emoji: '🌱',
    title: 'Small habits, big change',
    points: [
      ['✅', 'Pick a few daily habits you want to build.'],
      ['👆', 'Each day, tap ✓ when you’ve done one. It takes seconds.'],
      ['📈', 'Little check-ins add up to real progress.'],
    ],
  },
  {
    emoji: '🔥',
    title: 'Keep your streaks alive',
    points: [
      ['🔥', 'Every day in a row grows your streak.'],
      ['⚠️', 'Haven’t checked in yet today? We’ll flag streaks at risk.'],
      ['🏅', 'Hit milestones at 3, 7, 30, 100 days and beyond.'],
      ['🗓️', 'Forgot to log? Tap any day in the week row to fix it.'],
    ],
  },
  {
    emoji: '🔔',
    title: 'Stay on track',
    points: [
      ['🔔', 'Set a reminder for any habit, at the time and days you choose.'],
      ['📊', 'See your stats for a week, month, or year in the Stats tab.'],
      ['☁️', 'Sign in to back up and sync across your devices (optional).'],
    ],
  },
] as const;

export default function OnboardingScreen() {
  const c = useAppColors();
  const insets = useSafeAreaInsets();
  const { habits, completeOnboarding } = useHabits();
  const [step, setStep] = useState(0);
  const [selected, setSelected] = useState<string[]>([]);
  const [custom, setCustom] = useState<string[]>([]);
  const [draft, setDraft] = useState('');

  const isPicker = step === INTRO.length;
  const existing = new Set(habits.map((h) => h.name.toLowerCase()));
  const options = [...custom, ...SUGGESTED_HABITS].filter((n) => !existing.has(n.toLowerCase()));

  function toggle(name: string) {
    Haptics.selectionAsync();
    setSelected((s) => (s.includes(name) ? s.filter((n) => n !== name) : [...s, name]));
  }

  function addCustom() {
    const name = draft.trim();
    if (!name) return;
    if (!custom.includes(name) && !SUGGESTED_HABITS.includes(name)) setCustom((cs) => [name, ...cs]);
    setSelected((s) => (s.includes(name) ? s : [...s, name]));
    setDraft('');
  }

  function finish() {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    completeOnboarding(selected);
    if (router.canGoBack()) router.back();
    else router.replace('/');
  }

  function next() {
    Haptics.selectionAsync();
    setStep((s) => s + 1);
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScreenBackground />
      <View style={[styles.topBar, { paddingTop: insets.top + 8 }]}>
        <Dots count={INTRO.length + 1} active={step} colors={c} />
        {!isPicker && (
          <Pressable onPress={() => setStep(INTRO.length)} hitSlop={10}>
            <Text style={[styles.skip, { color: c.textMuted }]}>Skip</Text>
          </Pressable>
        )}
      </View>

      {isPicker ? (
        <Animated.View key="picker" entering={FadeIn} style={{ flex: 1 }}>
          <ScrollView
            contentContainerStyle={styles.pickerContent}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}>
            <View>
              <Text style={[styles.pickerTitle, { color: c.text }]}>{'Choose your\nhabits'}</Text>
              <Text style={[styles.pickerSubtitle, { color: c.textMuted }]}>
                Start small: 2–3 is a great beginning. You can add more any time.
              </Text>
            </View>

            <View style={[styles.addPill, { backgroundColor: c.card, borderColor: c.border }]}>
              <Ionicons name="create-outline" size={18} color={c.textMuted} />
              <TextInput
                value={draft}
                onChangeText={setDraft}
                onSubmitEditing={addCustom}
                placeholder="Name your own habit…"
                placeholderTextColor={c.textMuted}
                returnKeyType="done"
                maxLength={60}
                style={[styles.addInput, { color: c.text }]}
              />
              {draft.trim().length > 0 && (
                <Animated.View entering={FadeIn.duration(160)} exiting={FadeOut.duration(120)}>
                  <Pressable
                    onPress={addCustom}
                    hitSlop={8}
                    accessibilityLabel="Add habit"
                    style={({ pressed }) => [styles.addButton, { backgroundColor: c.ink, opacity: pressed ? 0.8 : 1 }]}>
                    <Ionicons name="add" size={20} color="#F7F4EE" />
                  </Pressable>
                </Animated.View>
              )}
            </View>

            <View style={styles.section}>
              <View style={styles.sectionHeader}>
                <Text style={[styles.sectionTitle, { color: c.text }]}>Popular picks</Text>
                {selected.length > 0 && (
                  <Text style={[styles.sectionMeta, { color: c.accent }]}>{selected.length} selected</Text>
                )}
              </View>
              {options.map((name) => (
                <HabitPickRow
                  key={name}
                  name={name}
                  on={selected.includes(name)}
                  onPress={() => toggle(name)}
                  colors={c}
                />
              ))}
            </View>
          </ScrollView>
        </Animated.View>
      ) : (
        <Animated.View
          key={step}
          entering={FadeIn.duration(250)}
          exiting={FadeOut.duration(150)}
          style={styles.introContent}>
          <View style={[styles.heroCircle, { backgroundColor: c.accentSoft, borderColor: c.card }]}>
            <Text style={styles.heroEmoji}>{INTRO[step].emoji}</Text>
          </View>
          <Text style={[styles.title, { color: c.text }]}>{INTRO[step].title}</Text>
          <View style={styles.points}>
            {INTRO[step].points.map(([icon, text]) => (
              <View key={text} style={[styles.point, { backgroundColor: c.card }, softShadow(c)]}>
                <Text style={styles.pointIcon}>{icon}</Text>
                <Text style={[styles.pointText, { color: c.text }]}>{text}</Text>
              </View>
            ))}
          </View>
        </Animated.View>
      )}

      <View style={[styles.footer, { paddingBottom: insets.bottom + 16 }]}>
        {step > 0 && (
          <Pressable onPress={() => setStep((s) => s - 1)} style={styles.backButton} hitSlop={8}>
            <Text style={[styles.backText, { color: c.textMuted }]}>Back</Text>
          </Pressable>
        )}
        <Pressable
          onPress={isPicker ? finish : next}
          style={({ pressed }) => [styles.primaryButton, { backgroundColor: c.ink, opacity: pressed ? 0.8 : 1 }]}>
          <Text style={styles.primaryButtonText}>
            {!isPicker
              ? 'Next'
              : selected.length === 0
                ? 'Skip for now'
                : `Start with ${selected.length} habit${selected.length === 1 ? '' : 's'}`}
          </Text>
        </Pressable>
      </View>
    </KeyboardAvoidingView>
  );
}

function Dots({ count, active, colors: c }: { count: number; active: number; colors: AppColors }) {
  return (
    <View style={styles.dots}>
      {Array.from({ length: count }, (_, i) => (
        <View
          key={i}
          style={[
            styles.dot,
            { backgroundColor: i === active ? c.accent : c.border, width: i === active ? 24 : 8 },
          ]}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  topBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingBottom: 8,
    minHeight: 44,
  },
  dots: { flexDirection: 'row', gap: 6 },
  dot: { height: 8, borderRadius: 4 },
  skip: { fontSize: 16, fontWeight: '500' },
  introContent: { flex: 1, justifyContent: 'center', paddingHorizontal: 24, gap: 16 },
  heroEmoji: { fontSize: 52, textAlign: 'center' },
  heroCircle: {
    width: 120,
    height: 120,
    borderRadius: 60,
    borderWidth: 4,
    alignSelf: 'center',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  title: { fontSize: 32, lineHeight: 36, fontWeight: '900', letterSpacing: -1, textAlign: 'center' },
  points: { gap: 10, marginTop: 8 },
  point: { flexDirection: 'row', alignItems: 'center', gap: 14, padding: 16, borderRadius: RADIUS.row },
  pointIcon: { fontSize: 24 },
  pointText: { flex: 1, fontSize: 15, lineHeight: 21 },
  pickerContent: { paddingHorizontal: 20, paddingTop: 16, paddingBottom: 24, gap: 22 },
  pickerTitle: { fontSize: 32, lineHeight: 35, fontWeight: '900', letterSpacing: -1 },
  pickerSubtitle: { fontSize: 15, lineHeight: 21, fontWeight: '500', marginTop: 8, maxWidth: 320 },
  addPill: {
    height: 54,
    borderRadius: 999,
    borderWidth: StyleSheet.hairlineWidth,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingLeft: 18,
    paddingRight: 8,
  },
  addInput: { flex: 1, fontSize: 16, paddingVertical: 0 },
  addButton: { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center' },
  section: { gap: 10 },
  sectionHeader: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', marginBottom: 2 },
  sectionTitle: { fontSize: 22, fontWeight: '800', letterSpacing: -0.5 },
  sectionMeta: { fontSize: 13, fontWeight: '700' },
  footer: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 20, paddingTop: 12 },
  backButton: { paddingVertical: 14, paddingHorizontal: 8 },
  backText: { fontSize: 16, fontWeight: '500' },
  primaryButton: {
    flex: 1,
    height: 58,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryButtonText: { color: '#F7F4EE', fontSize: 17, fontWeight: '800' },
});
