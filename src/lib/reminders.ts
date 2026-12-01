import * as Notifications from 'expo-notifications';
import { AndroidImportance } from 'expo-notifications';
import { Platform } from 'react-native';

import { ALL_DAYS, type Habit, type Reminder } from '@/lib/habits';

const CHANNEL_ID = 'reminders';

// Show reminders even while the app is open.
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

/** Whether our "reminders" channel is usable. Null until we've tried to create it. */
let channelOk: boolean | null = null;

/**
 * Creates the Android channel reminders post to. In Expo Go this call can throw a native
 * NullPointerException (Expo Go scopes channel IDs, then fails to read the channel back), so a
 * failure is not fatal: reminders then go to expo-notifications' built-in fallback channel.
 */
async function ensureChannel(): Promise<boolean> {
  if (Platform.OS !== 'android') return false;
  if (channelOk !== null) return channelOk;
  try {
    await Notifications.setNotificationChannelAsync(CHANNEL_ID, {
      name: 'Habit reminders',
      importance: AndroidImportance.HIGH,
    });
    channelOk = true;
  } catch (e) {
    console.log('[reminders] using the fallback notification channel:', e);
    channelOk = false;
  }
  return channelOk;
}

/** Spread into a trigger: our channel when it exists, otherwise the default one. */
function channel() {
  return channelOk ? { channelId: CHANNEL_ID } : {};
}

/** Asks for notification permission if needed. Returns whether it's granted. */
export async function requestReminderPermission(): Promise<boolean> {
  await ensureChannel(); // Android won't show the prompt until a channel exists.
  const current = await Notifications.getPermissionsAsync();
  if (current.granted) return true;
  if (!current.canAskAgain) return false;
  const next = await Notifications.requestPermissionsAsync();
  return next.granted;
}

/**
 * Replaces every scheduled reminder with the ones the habits ask for.
 * Does nothing (and asks nothing) if permission hasn't been granted.
 */
/** Fires a one-off notification a few seconds from now. Returns an error message, or null on success. */
export async function sendTestReminder(name: string): Promise<string | null> {
  try {
    if (!(await requestReminderPermission())) {
      return 'Notifications are blocked for this app. Allow them in your phone’s Settings.';
    }
    await Notifications.scheduleNotificationAsync({
      content: { title: name, body: 'This is how your reminder will look 🔔' },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
        seconds: 5,
        ...channel(),
      },
    });
    return null;
  } catch (e) {
    return e instanceof Error ? e.message : String(e);
  }
}

/** The next date/time a reminder will fire, for display. */
export function nextReminderDate(r: Reminder): Date | null {
  if (!r.enabled || r.days.length === 0) return null;
  const now = new Date();
  for (let i = 0; i < 8; i++) {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + i, r.hour, r.minute);
    if (d > now && r.days.includes(d.getDay())) return d;
  }
  return null;
}

type ReminderSource = Pick<Habit, 'id' | 'name' | 'reminder'>;

let queue: Promise<void> = Promise.resolve();

export function syncReminders(habits: ReminderSource[]): Promise<void> {
  // Run one sync at a time so overlapping cancel/schedule calls can't create duplicates.
  queue = queue
    .then(() => scheduleAll(habits))
    .catch((e) => console.warn('[reminders] scheduling failed:', e));
  return queue;
}

async function scheduleAll(habits: ReminderSource[]): Promise<void> {
  const perm = await Notifications.getPermissionsAsync();
  await Notifications.cancelAllScheduledNotificationsAsync();
  if (!perm.granted) return;
  await ensureChannel();

  const jobs: Promise<string>[] = [];
  for (const habit of habits) {
    const r = habit.reminder;
    if (!r?.enabled || r.days.length === 0) continue;
    const content = {
      title: habit.name,
      body: 'Time for your habit. Tap ✓ to keep your streak going 🔥',
      data: { habitId: habit.id },
    };
    if (r.days.length === ALL_DAYS.length) {
      jobs.push(
        Notifications.scheduleNotificationAsync({
          content,
          trigger: {
            type: Notifications.SchedulableTriggerInputTypes.DAILY,
            hour: r.hour,
            minute: r.minute,
            ...channel(),
          },
        }),
      );
    } else {
      for (const day of r.days) {
        jobs.push(
          Notifications.scheduleNotificationAsync({
            content,
            trigger: {
              type: Notifications.SchedulableTriggerInputTypes.WEEKLY,
              weekday: day + 1, // expo-notifications: 1 = Sunday
              hour: r.hour,
              minute: r.minute,
              ...channel(),
            },
          }),
        );
      }
    }
  }
  await Promise.all(jobs);
}
