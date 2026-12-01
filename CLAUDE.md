# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

Expo SDK 58 / React Native 0.88 habit tracker (TypeScript, Expo Router, Reanimated 4). See also `AGENTS.md` (Expo rules) and `DESIGN.md` (visual system); both apply.

## Commands

The project uses npm (`package-lock.json`), so use `npx`, not `bunx`.

```bash
npx expo start            # dev server (add -c to clear cache after adding a package)
npx expo install <pkg>    # always use this to add deps (SDK-compatible versions)
npx tsc --noEmit          # typecheck
npx expo lint             # lint (eslint-config-expo, flat config)
```

There is no test suite. Run typecheck and lint before calling a task done. The app is usually run in **Expo Go on Android**, so prefer modules bundled in Expo Go (`react-native-svg`, `expo-linear-gradient`, `expo-notifications` local notifications all are) and avoid anything that needs a development build unless asked.

## Expo specifics that differ from older training data

- Read the matching versioned docs (`https://docs.expo.dev/versions/v58.0.0/`) or the type definitions in `node_modules` before using an Expo/RN API.
- Tabs come from `expo-router/js-tabs` (`import { Tabs } from 'expo-router'` is deprecated). The custom tab bar receives `{ state, descriptors, emitter, navigateToTab, insets }`, not the old `navigation` prop.
- Ref instance types come from `react-native`, e.g. `TextInputInstance`, `ScrollViewInstance`.
- Reanimated shared values use `.get()` / `.set()`.
- `ios/` and `android/` are generated (CNG); configure native behaviour in `app.json`.

## Architecture

**Routing (`src/app/`)**: the root `_layout.tsx` is a Stack wrapping `AuthProvider` → `HabitsProvider`. `(tabs)/` holds Today (`index`) and Stats; the tab layout redirects to `/onboarding` until onboarding is done. Explore, Settings, Account, `habit/[id]` (edit) and `celebrate` (full-screen reward) are stack screens. Non-route code lives in `src/components`, `src/lib`, `src/providers`.

**Data model (`src/lib/habits.ts`)**: a `Habit` stores `completed` as a `Record<'YYYY-MM-DD', true>` keyed by *local* date (`dateKey()`). The habit's icon is not a separate field: it's a leading emoji in `name` ("💧 Drink water"). Use `splitName()` / `withIcon()` / `startsWithEmoji()` rather than parsing names yourself. Streaks, milestones and `habitStartKey()` (the first day a habit counts toward stats) live here; period stats and buckets are in `src/lib/stats.ts`. Habit colours come from `HABIT_COLORS`; `migrate()` remaps colours from older palettes and must run on any habits loaded from storage or the server.

**State and sync (`src/providers/habits-provider.tsx`)**: the single source of truth. Every mutation goes through `update()`, which flags a *local* change. An effect then saves to AsyncStorage, bumps `SyncMeta.updatedAt`, and debounces a push (800 ms). Supabase sync is optional: `src/lib/supabase.ts` exports `null` when `EXPO_PUBLIC_SUPABASE_URL` / `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY` are missing (see `.env.example`; real values go in `.env.local`), and the app then runs local-only. The server stores the whole list as JSON in one row per user (`supabase/migrations/`, RLS by `auth.uid()`). Resolution: on the first sign-in on a device, union-merge both sides (`mergeHabits`); after that, last write wins by `updated_at`. It pulls on sign-in and whenever the app returns to the foreground.

**AI coaching (`supabase/functions/ai-coach/`, `src/lib/coach.ts`)**: a Deno Edge Function reads the user's `user_habits` row, computes streaks/rates in `stats.ts` (window ends yesterday for reflections), asks Google Gemini (free tier, `GEMINI_API_KEY` / optional `GEMINI_MODEL` secrets, default `gemini-3.5-flash-lite`) for JSON, and caches the result in `ai_insights` (one row per user/kind/local day, max 3 refreshes). Kinds: `nudge` (Today screen `NudgeCard`) and `weekly`/`monthly` (Stats screen `ReflectionCard`). Signed-in only; the client calls `flushSync()` first so the server sees the latest check-ins. `supabase/functions` is excluded from the app's tsc/eslint; check it with `npx deno check`. Deploy with `npx supabase functions deploy ai-coach --no-verify-jwt` (the function verifies the user itself). On Windows PowerShell use `npx.cmd` if script execution is blocked.

**Reminders (`src/lib/reminders.ts`)**: local scheduled notifications only. The provider calls `syncReminders()` whenever reminder-relevant fields change; it cancels all scheduled notifications and reschedules them in a serial queue (DAILY trigger for every day, WEEKLY per weekday otherwise, weekday 1 = Sunday). In Expo Go on Android, `setNotificationChannelAsync` throws a native NullPointerException, so channel creation is best-effort and triggers fall back to the default channel. `src/lib/silence-expo-go-warnings.ts` must stay the first import in the root layout.

**Theme**: the app is deliberately light-only (`userInterfaceStyle: "light"`). `useAppColors()` always returns the cream "Limestone & Olive" palette in `src/lib/theme.ts`; don't reintroduce dark backgrounds. Use the tokens plus `softShadow()` and `RADIUS`, and follow `DESIGN.md` for component patterns.

**Motion conventions**: use eased `withTiming`, not bouncy springs; the user found springs unnatural. Continuous loops (the liquid progress tube, the liquid fill on the reward screen, rising bubbles) must stop under `useReducedMotion()`. `LiquidProgress` builds its SVG path in a Reanimated worklet (`useAnimatedProps` on an animated `Path`), and `CapsuleChart` uses the RN responder system (one responder over the plot, children `pointerEvents="none"`) for tap and drag scrubbing.

**Reward flow**: checking off the last habit for today on the Today screen pushes `/celebrate` after a short delay. It shows every time, with no once-per-day gate.
