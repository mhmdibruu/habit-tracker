# Habit Tracker

A calm, light-themed habit tracker for Android and iOS, built with Expo and React Native. Check off daily habits, keep streaks alive, see your progress over weeks, months and years, and get short personal coaching notes from an AI coach that reads your actual stats.

It works fully offline. Signing in is optional: it adds cloud backup, sync across devices, and the AI coach.

## Features

**Daily tracking**
- One-tap check-offs, with a colour wash, a spark burst and a "🔥 streak" pop
- A week strip to review or fix any of the last seven days
- Streak milestones at 3, 7, 14, 30, 60, 100, 180 and 365 days, and a warning when a streak is at risk
- A full-screen celebration when the last habit of the day is done
- Long-press a habit to delete it

**Habits**
- About 60 suggested habits in 8 categories (health, fitness, mind, learning, work, home, relationships and essentials), or create your own with an emoji icon
- Local reminders per habit, at your chosen time and days

**Stats**
- Week, month and year views, with tap-and-drag capsule bar charts and a monthly heatmap
- Completion rate with the trend against the previous period, perfect days, and current and best streaks
- Per-habit analytics

**AI coach** (signed-in users)
- A daily nudge on the Today screen: what's going well, which habit needs attention, one practical tip, and a gentle goal adjustment when a habit is too hard or too easy
- Weekly and monthly reflections on the Stats screen, for example "You were most consistent with meditation (92%) but exercise dropped off mid-week"
- Both cards can be minimised

**Account and data**
- Email sign-in with cloud backup, plus sync across devices that merges on first sign-in and keeps the most recent change after that
- Export your data as JSON, replay the intro, or reset everything from Settings

## Tech stack

| Layer | Tools |
|---|---|
| App | Expo SDK 58, React Native 0.88, TypeScript, Expo Router (file-based routing) |
| UI and motion | Reanimated 4 (eased timing, honours Reduce Motion), react-native-svg, expo-linear-gradient, expo-haptics |
| Data | AsyncStorage on the device, and Supabase Postgres for sync (one JSON row per user) |
| Auth | Supabase Auth (email and password), with the session stored in the OS keychain or keystore via expo-secure-store |
| AI | A Supabase Edge Function (Deno) that calls Google Gemini with structured JSON output |
| Notifications | expo-notifications (local, scheduled) |

## How the AI coach works

```
Mobile app ──► Supabase Edge Function `ai-coach` ──► Gemini API
                     │
                     ├─ reads the user's synced habits (public.user_habits)
                     ├─ works out streaks, rates and weekday patterns itself
                     └─ caches each insight per user per day (public.ai_insights)
```

The function works out the numbers (streaks, 7- and 30-day completion rates, day-by-day trails, weekday and first-half/second-half splits) so the model writes about real figures and doesn't do arithmetic on raw history. Results are cached per day, and each user can regenerate an insight 3 times per day.

## Security

The project went through a full security audit (OWASP-style checklist). Every finding was fixed, and the fixes were checked with 28 end-to-end tests against the live backend.

- **Row-level security on every table.** Policies are tied to `auth.uid()`, and inserts and updates use `WITH CHECK`, so a user can't read or write another user's rows.
- **Secrets stay on the server.** The app ships only the Supabase URL and publishable key. The service-role and AI keys live in Supabase Secrets.
- **The Edge Function verifies every caller** with `auth.getUser()`, takes the user's identity from the token, accepts only POST, validates its input, and returns only generic error messages.
- **Per-user daily AI budget.** A counter that can't be bypassed (`bump_ai_usage()`, counted atomically in Postgres) is charged before every model call, so retries and parallel requests can't run up usage.
- **Stored data is checked and capped.** Habit data is sanitised before it reaches the prompt, and the database rejects lists over 1 MB.
- **Sessions are encrypted at rest** (keychain or keystore). New passwords need 8+ characters with letters and digits, and email confirmation is on.
- **No known dependency vulnerabilities.** `npm audit` reports 0 vulnerabilities, unused packages have been removed, and the lockfile is committed.

## Project structure

```
src/
  app/            Screens (Expo Router): (tabs)/ Today + Stats, onboarding, explore,
                  settings, account, habit/[id], celebrate
  components/     Habit card, coach cards, capsule chart, liquid progress tube, tab bar…
  lib/            Habit model and streak maths, stats, reminders, theme, Supabase client,
                  secure session storage, AI coach client
  providers/      Auth and habits state (local-first storage plus sync)
supabase/
  migrations/     Tables, RLS policies, AI budget
  functions/      ai-coach Edge Function (Deno)
DESIGN.md         The "Limestone & Olive" design system
```

## Running it locally

You need Node.js and the [Expo Go](https://expo.dev/go) app on your phone.

```bash
npm install
npx expo start
```

Scan the QR code with Expo Go. Without a Supabase project the app runs local-only, and everything except sync and the AI coach works.

### Optional: backend (sync and AI coach)

1. Create a [Supabase](https://supabase.com) project, then copy `.env.example` to `.env.local` and fill in:
   ```
   EXPO_PUBLIC_SUPABASE_URL=https://<project-ref>.supabase.co
   EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY=<publishable key>
   ```
2. Apply the database schema and deploy the function:
   ```bash
   npx supabase login
   npx supabase link --project-ref <project-ref>
   npx supabase db push
   npx supabase functions deploy ai-coach --no-verify-jwt   # the function verifies users itself
   ```
3. Get a free Gemini API key from [Google AI Studio](https://aistudio.google.com/app/apikey) and store it as a server secret (never in `.env.local`):
   ```bash
   npx supabase secrets set GEMINI_API_KEY=<your key>
   ```
4. Restart with `npx expo start -c`, sign in from the Account screen, and the coach cards appear.

## Checks

```bash
npx tsc --noEmit    # typecheck the app
npx expo lint       # lint
npx deno check supabase/functions/ai-coach/index.ts   # typecheck the Edge Function
```
