import { LogBox } from 'react-native';

/**
 * expo-notifications warns on import when running in Expo Go, because Expo Go on Android dropped
 * *push* (remote) notifications in SDK 53. This app only schedules *local* reminders, which still
 * work in Expo Go, so these specific messages are noise. Imported first in the root layout so it
 * runs before expo-notifications loads.
 */
LogBox.ignoreLogs([
  '`expo-notifications` functionality is not fully supported in Expo Go',
  '[expo-notifications] Push notifications (remote notifications) are unavailable in Expo Go',
]);
