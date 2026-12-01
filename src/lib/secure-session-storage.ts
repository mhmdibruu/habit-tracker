import 'expo-sqlite/localStorage/install';

import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

/**
 * Supabase auth storage backed by the OS keychain / keystore (expo-secure-store),
 * so the session and refresh token are encrypted at rest instead of sitting in a
 * plain SQLite file.
 *
 * SecureStore values should stay under ~2 KB, and a Supabase session is larger, so
 * each value is split into chunks: `<key>.n` holds the count, `<key>.0..n-1` the parts.
 * Sessions saved by older builds in localStorage are moved over on first read.
 * Web has no SecureStore, so it keeps using localStorage there.
 */

const CHUNK = 1800;
const queues = new Map<string, Promise<unknown>>();

/** Runs storage operations for one key one at a time (token refreshes can overlap). */
function serial<T>(key: string, task: () => Promise<T>): Promise<T> {
  const run = (queues.get(key) ?? Promise.resolve()).then(task, task);
  queues.set(key, run.catch(() => {}));
  return run;
}

async function readChunks(key: string): Promise<string | null> {
  const count = await SecureStore.getItemAsync(`${key}.n`);
  if (count === null) return null;
  const n = Number(count);
  const parts = await Promise.all(Array.from({ length: n }, (_, i) => SecureStore.getItemAsync(`${key}.${i}`)));
  return parts.some((p) => p === null) ? null : parts.join('');
}

async function deleteChunks(key: string): Promise<void> {
  const count = await SecureStore.getItemAsync(`${key}.n`);
  await SecureStore.deleteItemAsync(`${key}.n`);
  const n = count === null ? 0 : Number(count);
  await Promise.all(Array.from({ length: n }, (_, i) => SecureStore.deleteItemAsync(`${key}.${i}`)));
}

async function writeChunks(key: string, value: string): Promise<void> {
  await deleteChunks(key);
  const parts = value.match(new RegExp(`[\\s\\S]{1,${CHUNK}}`, 'g')) ?? [''];
  await Promise.all(parts.map((p, i) => SecureStore.setItemAsync(`${key}.${i}`, p)));
  // Written last, so a half-written value is never read back as complete.
  await SecureStore.setItemAsync(`${key}.n`, String(parts.length));
}

export const secureSessionStorage =
  Platform.OS === 'web'
    ? localStorage
    : {
        getItem: (key: string) =>
          serial(key, async () => {
            const value = await readChunks(key);
            if (value !== null) return value;
            // One-time move from the old unencrypted storage.
            const legacy = localStorage.getItem(key);
            if (legacy !== null) {
              await writeChunks(key, legacy);
              localStorage.removeItem(key);
            }
            return legacy;
          }),
        setItem: (key: string, value: string) => serial(key, () => writeChunks(key, value)),
        removeItem: (key: string) =>
          serial(key, async () => {
            await deleteChunks(key);
            localStorage.removeItem(key);
          }),
      };
