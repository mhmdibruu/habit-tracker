import Ionicons from '@expo/vector-icons/Ionicons';
import Constants from 'expo-constants';
import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import type { ComponentProps, ReactNode } from 'react';
import { Alert, Linking, Pressable, ScrollView, Share, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ScreenBackground } from '@/components/screen-background';
import { IconButton } from '@/components/icon-button';
import { splitName } from '@/lib/habits';
import { sendTestReminder } from '@/lib/reminders';
import { RADIUS, softShadow, useAppColors, type AppColors } from '@/lib/theme';
import { useAuth } from '@/providers/auth-provider';
import { useHabits } from '@/providers/habits-provider';

type IconName = ComponentProps<typeof Ionicons>['name'];

export default function SettingsScreen() {
  const c = useAppColors();
  const insets = useSafeAreaInsets();
  const { habits, resetAll } = useHabits();
  const { session, configured } = useAuth();
  const email = session?.user.email;
  const withReminders = habits.filter((h) => h.reminder?.enabled).length;
  const version = Constants.expoConfig?.version ?? '1.0.0';

  async function testReminder() {
    Haptics.selectionAsync();
    const error = await sendTestReminder('🔔 Habit Tracker');
    if (error) Alert.alert('Couldn’t send a reminder', error);
    else Alert.alert('Test sent 🔔', 'A reminder will pop up in about 5 seconds.');
  }

  async function exportData() {
    Haptics.selectionAsync();
    await Share.share({ title: 'My habits', message: JSON.stringify(habits, null, 2) });
  }

  function confirmReset() {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
    Alert.alert(
      'Reset all data?',
      `This deletes all ${habits.length} habit${habits.length === 1 ? '' : 's'} and their history${
        email ? ', including your cloud backup' : ''
      }. This can’t be undone.`,
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Delete everything', style: 'destructive', onPress: resetAll },
      ],
    );
  }

  return (
    <View style={{ flex: 1 }}>
      <ScreenBackground />
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[
          styles.container,
          { paddingTop: insets.top + 10, paddingBottom: insets.bottom + 32 },
        ]}>
        <IconButton icon="chevron-back" onPress={() => router.back()} accessibilityLabel="Back" />
        <View>
          <Text style={[styles.eyebrow, { color: c.textMuted }]}>PREFERENCES</Text>
          <Text style={[styles.title, { color: c.text }]}>Settings</Text>
        </View>

        {/* Profile */}
        <Pressable
          disabled={!configured}
          onPress={() => router.push('/account')}
          style={({ pressed }) => [
            styles.profile,
            { backgroundColor: c.card, opacity: pressed ? 0.8 : 1 },
            softShadow(c),
          ]}>
          <View style={[styles.avatar, { backgroundColor: email ? c.accentStrong : c.accentSoft }]}>
            {email ? (
              <Text style={styles.avatarText}>{email.charAt(0).toUpperCase()}</Text>
            ) : (
              <Ionicons name="leaf" size={24} color={c.accent} />
            )}
          </View>
          <View style={{ flex: 1 }}>
            <Text style={[styles.profileMeta, { color: c.textMuted }]}>
              {email ? 'Welcome back' : configured ? 'Not signed in' : 'Saved on this phone'}
            </Text>
            <Text style={[styles.profileName, { color: c.text }]} numberOfLines={1}>
              {email ?? (configured ? 'Sign in to back up' : 'Local account')}
            </Text>
          </View>
          {configured && <Ionicons name="chevron-forward" size={18} color={c.textMuted} />}
        </Pressable>

        {/* Habits */}
        <Section title="Habits" colors={c}>
          <Row icon="compass-outline" title="Explore habits" onPress={() => router.push('/explore')} colors={c} />
          {habits.map((h) => {
            const { icon, label } = splitName(h.name);
            return (
              <Row
                key={h.id}
                emoji={icon ?? label.charAt(0).toUpperCase()}
                tint={h.color}
                title={label}
                detail={h.reminder?.enabled ? 'Reminder on' : undefined}
                onPress={() => router.push({ pathname: '/habit/[id]', params: { id: h.id } })}
                colors={c}
              />
            );
          })}
        </Section>

        {/* Reminders */}
        <Section title="Reminders" colors={c}>
          <Row
            icon="notifications-outline"
            title="Active reminders"
            detail={
              withReminders === 0
                ? 'None yet. Turn one on from any habit.'
                : `${withReminders} habit${withReminders === 1 ? '' : 's'}`
            }
            colors={c}
          />
          <Row icon="paper-plane-outline" title="Send a test reminder" onPress={testReminder} colors={c} />
          <Row
            icon="settings-outline"
            title="Notification settings"
            detail="Opens your phone’s settings"
            onPress={() => Linking.openSettings()}
            colors={c}
          />
        </Section>

        {/* General */}
        <Section title="General" colors={c}>
          {configured && (
            <Row icon="cloud-outline" title="Account & backup" onPress={() => router.push('/account')} colors={c} />
          )}
          <Row icon="play-circle-outline" title="Replay the intro" onPress={() => router.push('/onboarding')} colors={c} />
          <Row icon="share-outline" title="Export my data" detail="Share as JSON" onPress={exportData} colors={c} />
          <Row icon="trash-outline" title="Reset all data" danger onPress={confirmReset} colors={c} />
        </Section>

        <Text style={[styles.footer, { color: c.textMuted }]}>Habit Tracker · version {version}</Text>
      </ScrollView>
    </View>
  );
}

function Section({ title, colors: c, children }: { title: string; colors: AppColors; children: ReactNode }) {
  return (
    <View style={styles.section}>
      <Text style={[styles.sectionTitle, { color: c.text }]}>{title}</Text>
      <View style={styles.rows}>{children}</View>
    </View>
  );
}

function Row({
  icon,
  emoji,
  tint,
  title,
  detail,
  danger = false,
  onPress,
  colors: c,
}: {
  icon?: IconName;
  emoji?: string;
  tint?: string;
  title: string;
  detail?: string;
  danger?: boolean;
  onPress?: () => void;
  colors: AppColors;
}) {
  const color = danger ? c.danger : c.accent;
  return (
    <Pressable
      disabled={!onPress}
      onPress={onPress}
      accessibilityRole={onPress ? 'button' : undefined}
      style={({ pressed }) => [
        styles.row,
        { backgroundColor: c.card, opacity: pressed ? 0.75 : 1 },
        softShadow(c),
      ]}>
      <View
        style={[
          styles.rowIcon,
          { backgroundColor: tint ? tint + '24' : danger ? c.danger + '1A' : c.accentSoft },
        ]}>
        {emoji ? (
          <Text style={[styles.rowEmoji, { color: tint }]}>{emoji}</Text>
        ) : (
          icon && <Ionicons name={icon} size={20} color={color} />
        )}
      </View>
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={[styles.rowTitle, { color: danger ? c.danger : c.text }]} numberOfLines={1}>
          {title}
        </Text>
        {detail && (
          <Text style={[styles.rowDetail, { color: c.textMuted }]} numberOfLines={1}>
            {detail}
          </Text>
        )}
      </View>
      {onPress && !danger && <Ionicons name="chevron-forward" size={18} color={c.textMuted} />}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: { paddingHorizontal: 20, gap: 22 },
  eyebrow: { fontSize: 12, fontWeight: '700', letterSpacing: 0.8, marginBottom: 6 },
  title: { fontSize: 32, fontWeight: '900', letterSpacing: -1 },
  profile: { flexDirection: 'row', alignItems: 'center', gap: 14, padding: 16, borderRadius: RADIUS.tile },
  avatar: { width: 56, height: 56, borderRadius: 28, alignItems: 'center', justifyContent: 'center' },
  avatarText: { color: '#F7F4EE', fontSize: 24, fontWeight: '900' },
  profileMeta: { fontSize: 13, fontWeight: '500' },
  profileName: { fontSize: 18, fontWeight: '800', letterSpacing: -0.3 },
  section: { gap: 12 },
  sectionTitle: { fontSize: 22, fontWeight: '800', letterSpacing: -0.5 },
  rows: { gap: 10 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 14, padding: 12, paddingRight: 16, borderRadius: RADIUS.row },
  rowIcon: { width: 42, height: 42, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  rowEmoji: { fontSize: 20, fontWeight: '900' },
  rowTitle: { fontSize: 16, fontWeight: '700' },
  rowDetail: { fontSize: 13, fontWeight: '500' },
  footer: { fontSize: 12, textAlign: 'center' },
});
