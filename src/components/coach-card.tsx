import Ionicons from '@expo/vector-icons/Ionicons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import { useEffect, useState, type ComponentProps, type ReactNode } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, {
  Easing,
  FadeIn,
  LinearTransition,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';

import { useCoach, type CoachError } from '@/lib/coach';
import { RADIUS, softShadow, useAppColors, type AppColors } from '@/lib/theme';

type IconName = ComponentProps<typeof Ionicons>['name'];

/** Today screen: a short, personal coaching nudge. */
export function NudgeCard() {
  const c = useAppColors();
  const { insight, error, loading, refreshing, refresh } = useCoach('nudge');
  const n = insight?.content;

  if (error === 'unavailable' || error === 'no_habits') return null;
  if (error === 'signed_out') return <SignInRow colors={c} text="Sign in to get daily tips from your AI coach" />;

  return (
    <Shell
      colors={c}
      id="nudge"
      eyebrow="YOUR COACH"
      icon="sparkles"
      preview={n?.headline}
      canRefresh={!!n && (insight?.refreshesLeft ?? 0) > 0}
      refreshing={refreshing}
      onRefresh={refresh}>
      {loading ? (
        <Loading colors={c} />
      ) : n ? (
        <Animated.View entering={FadeIn.duration(280)} style={styles.body}>
          <Text style={[styles.headline, { color: c.text }]}>{n.headline}</Text>
          <Text style={[styles.text, { color: c.text }]}>{n.message}</Text>
          {!!n.tip && <Callout colors={c} icon="bulb-outline" label="Quick hack" text={n.tip} />}
          {!!n.goal_suggestion && (
            <Callout colors={c} icon="flag-outline" label="Adjust your goal" text={n.goal_suggestion} tone="warm" />
          )}
        </Animated.View>
      ) : (
        <ErrorText colors={c} error={error} onRetry={refresh} />
      )}
    </Shell>
  );
}

/** Stats screen: AI-written weekly or monthly reflection. */
export function ReflectionCard({ span }: { span: 'weekly' | 'monthly' }) {
  const c = useAppColors();
  const { insight, error, loading, refreshing, refresh } = useCoach(span);
  const r = insight?.content;
  const noun = span === 'weekly' ? 'week' : 'month';

  if (error === 'unavailable' || error === 'no_habits') return null;
  if (error === 'signed_out') return <SignInRow colors={c} text={`Sign in for an AI summary of your ${noun}`} />;

  return (
    <Shell
      colors={c}
      id="reflection"
      eyebrow={span === 'weekly' ? 'WEEKLY REFLECTION' : 'MONTHLY REFLECTION'}
      icon="journal-outline"
      preview={r?.headline}
      canRefresh={!!r && (insight?.refreshesLeft ?? 0) > 0}
      refreshing={refreshing}
      onRefresh={refresh}>
      {loading ? (
        <Loading colors={c} />
      ) : r ? (
        <Animated.View entering={FadeIn.duration(280)} style={styles.body}>
          <Text style={[styles.headline, { color: c.text }]}>{r.headline}</Text>
          <Text style={[styles.text, { color: c.text }]}>{r.summary}</Text>
          {r.wins.length > 0 && (
            <Bullets colors={c} icon="checkmark-circle" color={c.accent} items={r.wins} />
          )}
          {r.watch.length > 0 && (
            <Bullets colors={c} icon="alert-circle" color={c.warning} items={r.watch} />
          )}
          {!!r.focus && <Callout colors={c} icon="compass-outline" label={`Next ${noun}`} text={r.focus} />}
          <Text style={[styles.meta, { color: c.textMuted }]}>
            Based on the last {span === 'weekly' ? '7' : '30'} finished days
          </Text>
        </Animated.View>
      ) : error === 'not_enough_data' ? (
        <Text style={[styles.text, { color: c.textMuted }]}>
          Your first reflection appears after a full day of tracking. Check back tomorrow.
        </Text>
      ) : (
        <ErrorText colors={c} error={error} onRetry={refresh} />
      )}
    </Shell>
  );
}

// ---- Pieces ------------------------------------------------------------------

/** Remembers whether a card is minimised, across app restarts. */
function useCollapsed(id: string) {
  const storageKey = `coach:collapsed:${id}`;
  const [collapsed, setCollapsed] = useState(false);

  useEffect(() => {
    AsyncStorage.getItem(storageKey).then((v) => {
      if (v === 'true') setCollapsed(true);
    });
  }, [storageKey]);

  function toggle() {
    setCollapsed((prev) => {
      AsyncStorage.setItem(storageKey, String(!prev));
      return !prev;
    });
  }

  return [collapsed, toggle] as const;
}

function Shell({
  colors: c,
  id,
  eyebrow,
  icon,
  preview,
  canRefresh,
  refreshing,
  onRefresh,
  children,
}: {
  colors: AppColors;
  /** Stable id used to remember the minimised state. */
  id: string;
  eyebrow: string;
  icon: IconName;
  /** One-line summary shown while minimised. */
  preview?: string;
  canRefresh: boolean;
  refreshing: boolean;
  onRefresh: () => void;
  children: ReactNode;
}) {
  const [collapsed, toggle] = useCollapsed(id);
  const reduceMotion = useReducedMotion();
  const chevron = useSharedValue(0);

  useEffect(() => {
    chevron.set(
      withTiming(collapsed ? 1 : 0, { duration: reduceMotion ? 0 : 220, easing: Easing.out(Easing.cubic) }),
    );
  }, [collapsed, reduceMotion, chevron]);

  const chevronStyle = useAnimatedStyle(() => ({
    transform: [{ rotate: `${chevron.get() * -180}deg` }],
  }));

  const layout = reduceMotion ? undefined : LinearTransition.duration(240).easing(Easing.out(Easing.cubic));

  return (
    <Animated.View layout={layout} style={[styles.card, { backgroundColor: c.card }, softShadow(c)]}>
      <View style={styles.top}>
        <Pressable
          onPress={() => {
            Haptics.selectionAsync();
            toggle();
          }}
          accessibilityRole="button"
          accessibilityState={{ expanded: !collapsed }}
          accessibilityLabel={`${eyebrow.toLowerCase()}, ${collapsed ? 'expand' : 'minimise'}`}
          style={styles.toggle}>
          <View style={[styles.iconTile, { backgroundColor: c.accentSoft }]}>
            <Ionicons name={icon} size={16} color={c.accent} />
          </View>
          <View style={styles.titleCol}>
            <Text style={[styles.eyebrow, { color: c.textMuted }]}>{eyebrow}</Text>
            {collapsed && !!preview && (
              <Animated.Text
                entering={reduceMotion ? undefined : FadeIn.duration(200)}
                numberOfLines={1}
                style={[styles.preview, { color: c.text }]}>
                {preview}
              </Animated.Text>
            )}
          </View>
        </Pressable>
        {!collapsed &&
          canRefresh &&
          (refreshing ? (
            <ActivityIndicator size="small" color={c.textMuted} style={styles.refresh} />
          ) : (
            <Pressable
              onPress={() => {
                Haptics.selectionAsync();
                onRefresh();
              }}
              hitSlop={10}
              accessibilityLabel="Get a new insight"
              style={({ pressed }) => [styles.refresh, { backgroundColor: c.empty, opacity: pressed ? 0.6 : 1 }]}>
              <Ionicons name="refresh" size={15} color={c.text} />
            </Pressable>
          ))}
        <Pressable
          onPress={() => {
            Haptics.selectionAsync();
            toggle();
          }}
          hitSlop={10}
          accessibilityLabel={collapsed ? 'Expand' : 'Minimise'}
          style={({ pressed }) => [styles.refresh, { backgroundColor: c.empty, opacity: pressed ? 0.6 : 1 }]}>
          <Animated.View style={chevronStyle}>
            <Ionicons name="chevron-up" size={16} color={c.text} />
          </Animated.View>
        </Pressable>
      </View>
      {!collapsed && (
        <Animated.View entering={reduceMotion ? undefined : FadeIn.duration(220)}>{children}</Animated.View>
      )}
    </Animated.View>
  );
}

function Callout({
  colors: c,
  icon,
  label,
  text,
  tone = 'olive',
}: {
  colors: AppColors;
  icon: IconName;
  label: string;
  text: string;
  tone?: 'olive' | 'warm';
}) {
  const fg = tone === 'warm' ? c.warning : c.accent;
  return (
    <View style={[styles.callout, { backgroundColor: tone === 'warm' ? c.warning + '14' : c.accentSoft }]}>
      <Ionicons name={icon} size={18} color={fg} style={{ marginTop: 1 }} />
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={[styles.calloutLabel, { color: fg }]}>{label}</Text>
        <Text style={[styles.calloutText, { color: c.text }]}>{text}</Text>
      </View>
    </View>
  );
}

function Bullets({ colors: c, icon, color, items }: { colors: AppColors; icon: IconName; color: string; items: string[] }) {
  return (
    <View style={styles.bullets}>
      {items.map((item, i) => (
        <View key={i} style={styles.bullet}>
          <Ionicons name={icon} size={16} color={color} style={{ marginTop: 2 }} />
          <Text style={[styles.bulletText, { color: c.text }]}>{item}</Text>
        </View>
      ))}
    </View>
  );
}

function Loading({ colors: c }: { colors: AppColors }) {
  return (
    <View style={styles.body} accessibilityLabel="Your coach is thinking">
      <View style={[styles.skel, { width: '70%', height: 20, backgroundColor: c.empty }]} />
      <View style={[styles.skel, { width: '100%', backgroundColor: c.empty }]} />
      <View style={[styles.skel, { width: '85%', backgroundColor: c.empty }]} />
      <Text style={[styles.meta, { color: c.textMuted }]}>Looking at your streaks…</Text>
    </View>
  );
}

function ErrorText({ colors: c, error, onRetry }: { colors: AppColors; error: CoachError | null; onRetry: () => void }) {
  return (
    <View style={styles.errorRow}>
      <Text style={[styles.text, { color: c.textMuted, flex: 1 }]}>
        {error && error.length < 80 ? error : 'Your coach is unavailable right now.'}
      </Text>
      <Pressable onPress={onRetry} hitSlop={8} style={({ pressed }) => [styles.retry, { borderColor: c.border, opacity: pressed ? 0.6 : 1 }]}>
        <Text style={[styles.retryText, { color: c.text }]}>Retry</Text>
      </Pressable>
    </View>
  );
}

function SignInRow({ colors: c, text }: { colors: AppColors; text: string }) {
  return (
    <Pressable
      onPress={() => {
        Haptics.selectionAsync();
        router.push('/account');
      }}
      style={({ pressed }) => [styles.signIn, { backgroundColor: c.card, opacity: pressed ? 0.7 : 1 }, softShadow(c)]}>
      <View style={[styles.iconTile, { backgroundColor: c.accentSoft }]}>
        <Ionicons name="sparkles" size={16} color={c.accent} />
      </View>
      <Text style={[styles.signInText, { color: c.text }]}>{text}</Text>
      <Ionicons name="chevron-forward" size={18} color={c.textMuted} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: RADIUS.card, padding: 20, gap: 14 },
  top: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  toggle: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10 },
  titleCol: { flex: 1, gap: 2 },
  iconTile: { width: 30, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
  eyebrow: { fontSize: 12, fontWeight: '700', letterSpacing: 0.8 },
  preview: { fontSize: 15, fontWeight: '700' },
  refresh: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  body: { gap: 12 },
  headline: { fontSize: 20, fontWeight: '800', letterSpacing: -0.4 },
  text: { fontSize: 15, lineHeight: 22, fontWeight: '500' },
  meta: { fontSize: 12, fontWeight: '500' },
  callout: { flexDirection: 'row', gap: 10, padding: 14, borderRadius: RADIUS.row },
  calloutLabel: { fontSize: 12, fontWeight: '800', letterSpacing: 0.3 },
  calloutText: { fontSize: 14, lineHeight: 20, fontWeight: '500' },
  bullets: { gap: 8 },
  bullet: { flexDirection: 'row', gap: 8 },
  bulletText: { flex: 1, fontSize: 14, lineHeight: 20, fontWeight: '500' },
  skel: { height: 14, borderRadius: 7 },
  errorRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  retry: { paddingHorizontal: 14, height: 34, borderRadius: 999, borderWidth: 1, justifyContent: 'center' },
  retryText: { fontSize: 14, fontWeight: '700' },
  signIn: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 16, borderRadius: RADIUS.row },
  signInText: { flex: 1, fontSize: 15, fontWeight: '600' },
});
