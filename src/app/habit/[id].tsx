import Ionicons from '@expo/vector-icons/Ionicons';
import DateTimePicker, { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import * as Haptics from 'expo-haptics';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import {
  Alert,
  Linking,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';

import { EmojiPicker } from '@/components/emoji-picker';
import { ProgressBar } from '@/components/progress-bar';
import { ScreenBackground } from '@/components/screen-background';
import {
  ALL_DAYS,
  currentStreak,
  dateKey,
  DEFAULT_REMINDER,
  formatTime,
  HABIT_COLORS,
  lastDays,
  longestStreak,
  milestoneProgress,
  splitName,
  withIcon,
  type Reminder,
} from '@/lib/habits';
import { nextReminderDate, requestReminderPermission, sendTestReminder } from '@/lib/reminders';
import { RADIUS, softShadow, useAppColors } from '@/lib/theme';
import { useHabits } from '@/providers/habits-provider';

const DAY_LETTERS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

export default function EditHabitScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const c = useAppColors();
  const { habits, updateHabit, deleteHabit, toggleDay: toggleHabitDay } = useHabits();
  const habit = habits.find((h) => h.id === id);
  // The name field edits just the label; the icon has its own picker.
  const [name, setName] = useState(habit ? splitName(habit.name).label : '');
  const [picking, setPicking] = useState(false);
  const [permissionDenied, setPermissionDenied] = useState(false);

  if (!habit) {
    return (
      <View style={[styles.missing, { backgroundColor: c.background }]}>
        <Text style={{ color: c.textMuted }}>This habit no longer exists.</Text>
      </View>
    );
  }

  const reminder: Reminder = habit.reminder ?? { ...DEFAULT_REMINDER, enabled: false };
  const reminderTime = new Date();
  reminderTime.setHours(reminder.hour, reminder.minute, 0, 0);

  const { icon: currentIcon, label: currentLabel } = splitName(habit.name);

  function saveName() {
    const trimmed = name.trim();
    if (!trimmed) {
      setName(currentLabel);
      return;
    }
    // Typing an emoji at the start of the name still works: it becomes the icon.
    const next = splitName(trimmed).icon ? trimmed : withIcon(trimmed, currentIcon);
    if (next !== habit!.name) updateHabit(habit!.id, { name: next });
    setName(splitName(next).label);
  }

  function pickIcon(emoji: string | null) {
    setPicking(false);
    updateHabit(habit!.id, { name: withIcon(habit!.name, emoji) });
  }

  function setReminder(patch: Partial<Reminder>) {
    updateHabit(habit!.id, { reminder: { ...reminder, ...patch } });
  }

  async function toggleReminder(enabled: boolean) {
    Haptics.selectionAsync();
    if (enabled) {
      try {
        const granted = await requestReminderPermission();
        setPermissionDenied(!granted);
        if (!granted) return;
      } catch (e) {
        Alert.alert('Couldn’t turn on reminders', e instanceof Error ? e.message : String(e));
        return;
      }
    }
    setReminder({ enabled });
  }

  function setTime(date: Date) {
    setReminder({ hour: date.getHours(), minute: date.getMinutes() });
  }

  function openAndroidPicker() {
    DateTimePickerAndroid.open({
      value: reminderTime,
      mode: 'time',
      onValueChange: (_event, date) => setTime(date),
    });
  }

  function toggleDay(day: number) {
    Haptics.selectionAsync();
    const days = reminder.days.includes(day)
      ? reminder.days.filter((d) => d !== day)
      : [...reminder.days, day].sort();
    setReminder({ days });
  }

  function confirmDelete() {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
    Alert.alert('Delete habit?', `"${habit!.name}" and its history will be removed.`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () => {
          router.back();
          deleteHabit(habit!.id);
        },
      },
    ]);
  }

  async function testReminder() {
    Haptics.selectionAsync();
    const error = await sendTestReminder(habit!.name);
    if (error) Alert.alert('Couldn’t send a reminder', error);
    else Alert.alert('Test sent 🔔', 'A reminder will pop up in about 5 seconds.');
  }

  const streak = currentStreak(habit);
  const milestone = milestoneProgress(streak);
  const todayKey = dateKey(new Date());
  const next = nextReminderDate(reminder);
  const totalCheckIns = Object.keys(habit.completed).length;
  const daysLabel =
    reminder.days.length === 7
      ? 'Every day'
      : reminder.days.length === 0
        ? 'No days selected'
        : reminder.days.map((d) => DAY_NAMES[d].slice(0, 3)).join(', ');

  return (
    <View style={{ flex: 1 }}>
    <ScreenBackground />
    <ScrollView
      contentContainerStyle={styles.container}
      keyboardShouldPersistTaps="handled">
      <Stack.Screen options={{ title: habit.name }} />

      {/* Quick stats */}
      <View style={styles.statsRow}>
        <Stat label="Current streak" value={`${streak}`} colors={c} />
        <Stat label="Best streak" value={`${longestStreak(habit)}`} colors={c} />
        <Stat label="Check-ins" value={`${totalCheckIns}`} colors={c} />
      </View>

      {/* Last 7 days + milestone */}
      <Text style={[styles.label, { color: c.textMuted }]}>LAST 7 DAYS</Text>
      <View style={[styles.card, { backgroundColor: c.card }, softShadow(c)]}>
        <View style={styles.days}>
          {lastDays(7).map((d) => {
            const key = dateKey(d);
            const on = !!habit.completed[key];
            const isToday = key === todayKey;
            return (
              <Pressable
                key={key}
                onPress={() => {
                  Haptics.selectionAsync();
                  toggleHabitDay(habit.id, key);
                }}
                accessibilityLabel={`${key}: ${on ? 'done' : 'not done'}`}
                style={styles.weekCol}>
                <Text
                  style={[
                    styles.weekLetter,
                    { color: isToday ? c.text : c.textMuted, fontWeight: isToday ? '800' : '500' },
                  ]}>
                  {DAY_LETTERS[d.getDay()]}
                </Text>
                <View
                  style={[
                    styles.day,
                    { backgroundColor: on ? habit.color : c.empty },
                    isToday && !on && { borderWidth: 2, borderColor: habit.color },
                  ]}>
                  {on && <Ionicons name="checkmark" size={18} color="#F7F4EE" />}
                </View>
              </Pressable>
            );
          })}
        </View>
        <Text style={[styles.hint, { color: c.textMuted }]}>Tap a day to fix a missed check-in.</Text>
        <View style={[styles.divider, { backgroundColor: c.border }]} />
        <ProgressBar
          progress={milestone.justReached && habit.completed[todayKey] ? 1 : milestone.progress}
          color={habit.color}
          track={c.empty}
          height={6}
        />
        <Text style={[styles.hint, { color: c.textMuted }]}>
          {milestone.remaining} more day{milestone.remaining === 1 ? '' : 's'} to the 🏅{' '}
          {milestone.target}-day milestone
        </Text>
      </View>

      {/* Icon + name */}
      <Text style={[styles.label, { color: c.textMuted }]}>ICON & NAME</Text>
      <View style={styles.nameRow}>
        <Pressable
          onPress={() => {
            Haptics.selectionAsync();
            setPicking(true);
          }}
          accessibilityLabel="Change icon"
          style={({ pressed }) => [
            styles.iconButton,
            { backgroundColor: habit.color + '24', borderColor: habit.color, opacity: pressed ? 0.7 : 1 },
          ]}>
          {currentIcon ? (
            <Text style={styles.iconEmoji}>{currentIcon}</Text>
          ) : (
            <Ionicons name="happy-outline" size={24} color={habit.color} />
          )}
          <View style={[styles.iconBadge, { backgroundColor: c.accentStrong }]}>
            <Ionicons name="pencil" size={10} color="#F7F4EE" />
          </View>
        </Pressable>
        <TextInput
          value={name}
          onChangeText={setName}
          onBlur={saveName}
          onSubmitEditing={saveName}
          maxLength={60}
          returnKeyType="done"
          style={[styles.input, styles.nameInput, { color: c.text, backgroundColor: c.card, borderColor: c.border }]}
        />
      </View>
      <EmojiPicker
        visible={picking}
        subject={currentLabel}
        current={currentIcon}
        noneLabel="Remove icon"
        onPick={pickIcon}
        onClose={() => setPicking(false)}
      />

      {/* Color */}
      <Text style={[styles.label, { color: c.textMuted }]}>COLOR</Text>
      <View style={[styles.card, { backgroundColor: c.card }, softShadow(c)]}>
        <View style={styles.swatches}>
          {HABIT_COLORS.map((color) => {
            const on = habit.color === color;
            return (
              <Pressable
                key={color}
                onPress={() => {
                  Haptics.selectionAsync();
                  updateHabit(habit.id, { color });
                }}
                accessibilityLabel={`Color ${color}`}
                accessibilityState={{ selected: on }}
                style={[
                  styles.swatch,
                  { backgroundColor: color, borderColor: on ? c.text : 'transparent' },
                ]}>
                {on && <Ionicons name="checkmark" size={18} color="#F7F4EE" />}
              </Pressable>
            );
          })}
        </View>
      </View>

      {/* Reminder */}
      <Text style={[styles.label, { color: c.textMuted }]}>REMINDER</Text>
      <View style={[styles.card, { backgroundColor: c.card }, softShadow(c)]}>
        <View style={styles.row}>
          <View style={styles.rowLead}>
            <View style={[styles.rowIcon, { backgroundColor: c.accentSoft }]}>
              <Ionicons name="notifications-outline" size={18} color={c.accent} />
            </View>
            <Text style={[styles.rowTitle, { color: c.text }]}>Remind me</Text>
          </View>
          <Switch
            value={reminder.enabled}
            onValueChange={toggleReminder}
            trackColor={{ true: c.accentStrong }}
          />
        </View>

        {permissionDenied && (
          <Pressable onPress={() => Linking.openSettings()}>
            <Text style={[styles.warning, { color: c.danger }]}>
              Notifications are turned off for this app. Tap to open Settings and allow them.
            </Text>
          </Pressable>
        )}

        {reminder.enabled && (
          <>
            <View style={[styles.divider, { backgroundColor: c.border }]} />
            <View style={styles.row}>
              <Text style={[styles.rowTitle, { color: c.text }]}>Time</Text>
              {Platform.OS === 'ios' ? (
                <DateTimePicker
                  value={reminderTime}
                  mode="time"
                  display="compact"
                  onValueChange={(_e, date) => setTime(date)}
                />
              ) : (
                <Pressable
                  onPress={openAndroidPicker}
                  style={[styles.timeButton, { backgroundColor: c.empty }]}>
                  <Text style={[styles.timeText, { color: c.text }]}>
                    {formatTime(reminder.hour, reminder.minute)}
                  </Text>
                </Pressable>
              )}
            </View>

            <View style={[styles.divider, { backgroundColor: c.border }]} />
            <Text style={[styles.rowTitle, { color: c.text }]}>Days</Text>
            <View style={styles.days}>
              {ALL_DAYS.map((d) => {
                const on = reminder.days.includes(d);
                return (
                  <Pressable
                    key={d}
                    onPress={() => toggleDay(d)}
                    accessibilityLabel={DAY_NAMES[d]}
                    accessibilityState={{ selected: on }}
                    style={[
                      styles.day,
                      { backgroundColor: on ? habit.color : c.empty },
                    ]}>
                    <Text style={[styles.dayText, { color: on ? '#fff' : c.textMuted }]}>
                      {DAY_LETTERS[d]}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
            <Text style={[styles.hint, { color: c.textMuted }]}>
              {daysLabel} at {formatTime(reminder.hour, reminder.minute)}
              {next
                ? ` · next: ${next.toLocaleDateString(undefined, { weekday: 'short' })} ${formatTime(next.getHours(), next.getMinutes())}`
                : ''}
            </Text>
          </>
        )}

        <View style={[styles.divider, { backgroundColor: c.border }]} />
        <Pressable onPress={testReminder} hitSlop={6}>
          <Text style={[styles.testLink, { color: c.accent }]}>Send a test reminder</Text>
        </Pressable>
      </View>

      <Pressable
        onPress={confirmDelete}
        style={({ pressed }) => [styles.delete, { backgroundColor: c.danger + '14', opacity: pressed ? 0.6 : 1 }]}>
        <Text style={[styles.deleteText, { color: c.danger }]}>Delete habit</Text>
      </Pressable>
    </ScrollView>
    </View>
  );
}

function Stat({
  label,
  value,
  colors: c,
}: {
  label: string;
  value: string;
  colors: ReturnType<typeof useAppColors>;
}) {
  return (
    <View style={[styles.stat, { backgroundColor: c.card }, softShadow(c)]}>
      <Text style={[styles.statValue, { color: c.text }]}>{value}</Text>
      <Text style={[styles.statLabel, { color: c.textMuted }]}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  missing: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  container: { padding: 20, gap: 8, paddingBottom: 56 },
  statsRow: { flexDirection: 'row', gap: 10, marginBottom: 8 },
  stat: {
    flex: 1,
    borderRadius: RADIUS.tile,
    paddingVertical: 16,
    alignItems: 'center',
    gap: 2,
  },
  statValue: { fontSize: 28, fontWeight: '900', letterSpacing: -0.8 },
  statLabel: { fontSize: 12 },
  label: { fontSize: 12, fontWeight: '700', letterSpacing: 0.8, marginTop: 14, marginLeft: 6 },
  input: {
    height: 56,
    borderRadius: 999,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 20,
    fontSize: 16,
  },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  nameInput: { flex: 1 },
  iconButton: {
    width: 56,
    height: 56,
    borderRadius: 20,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconEmoji: { fontSize: 28 },
  iconBadge: {
    position: 'absolute',
    right: -4,
    bottom: -4,
    width: 20,
    height: 20,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  card: { borderRadius: RADIUS.tile, padding: 16, gap: 14 },
  swatches: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  swatch: {
    width: 36,
    height: 36,
    borderRadius: 18,
    borderWidth: 3,
    alignItems: 'center',
    justifyContent: 'center',
  },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 36 },
  rowTitle: { fontSize: 16, fontWeight: '700' },
  rowLead: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  rowIcon: { width: 36, height: 36, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  divider: { height: StyleSheet.hairlineWidth },
  timeButton: { paddingHorizontal: 16, paddingVertical: 8, borderRadius: 999 },
  timeText: { fontSize: 16, fontWeight: '600' },
  days: { flexDirection: 'row', justifyContent: 'space-between' },
  day: { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center' },
  dayText: { fontSize: 14, fontWeight: '700' },
  hint: { fontSize: 13 },
  testLink: { fontSize: 15, fontWeight: '600' },
  weekCol: { alignItems: 'center', gap: 6 },
  weekLetter: { fontSize: 12 },
  warning: { fontSize: 13 },
  delete: { height: 56, borderRadius: 999, alignItems: 'center', justifyContent: 'center', marginTop: 24 },
  deleteText: { fontSize: 16, fontWeight: '800' },
});
