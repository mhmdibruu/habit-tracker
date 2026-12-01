// AI coaching Edge Function.
//
//   Mobile app ──► ai-coach (this function) ──► Google Gemini API (free tier)
//                        │
//                        └─ reads public.user_habits, caches results in public.ai_insights
//
// POST body: { kind: 'nudge' | 'weekly' | 'monthly', today: 'YYYY-MM-DD', tzOffset: number, refresh?: boolean }
// Requires the caller's Supabase session (Authorization: Bearer <access token>).
//
// Secrets: GEMINI_API_KEY (from Google AI Studio), optional GEMINI_MODEL.
// SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are provided by the Edge runtime.

import { createClient } from 'npm:@supabase/supabase-js@2';

import { summarize, type Kind, type StoredHabit } from './stats.ts';

const MODEL = Deno.env.get('GEMINI_MODEL') || 'gemini-3.5-flash-lite';
const GEMINI_KEY = Deno.env.get('GEMINI_API_KEY') ?? '';
/** Regenerations allowed per insight per period (on top of the first one). */
const MAX_REFRESHES = 3;
/**
 * Hard cap on model calls per user per day, counted atomically in public.ai_usage.
 * Normal use is at most 3 kinds × (1 + MAX_REFRESHES) = 12; failures and retries count too.
 */
const DAILY_MODEL_CALLS = 15;
const DAY_MS = 86_400_000;

/** An error whose message is safe and useful to show the user. Anything else is reported generically. */
class CoachError extends Error {}

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });
}

const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
  auth: { persistSession: false },
});

// ---- Prompts & output shapes ----------------------------------------------

const SYSTEM = `You are the friendly coach inside a habit-tracking app. You get a JSON summary of one person's habits (names usually start with an emoji), streaks and completion rates, computed by the app. Write in second person, warm and specific, like a supportive friend who noticed the details. Use the real numbers and habit names from the data; never invent numbers, habits or events. Keep it short: people read this on a phone. Plain text only, no markdown. Emoji are fine but use at most one per field. If the data is thin (new habits, few days), say so kindly and encourage them rather than drawing big conclusions.`;

const NUDGE_TASK = `Write today's coaching nudge.
- headline: up to 8 words celebrating the most impressive thing (a long streak, a milestone, a comeback). E.g. "14 days of better sleep!"
- message: 1–2 sentences. Praise what is going well, then point at the habit that most needs attention (lowest recent rate, a broken streak, or not done yet today).
- tip: one concrete, practical "quick hack" for that weak habit, under 25 words. Tie it to their reminder time or another habit when possible (habit stacking).
- goal_suggestion: if a habit has been under ~40% for the last week, suggest making it easier (smaller target, fewer days); if one has been ~100% for a long time, suggest a gentle step up. Otherwise an empty string.`;

const REFLECTION_TASK = (span: string) => `Write a ${span} reflection summary of the finished days in the window.
- headline: up to 8 words capturing the ${span}.
- summary: 2–3 sentences. Name the most consistent habit with its percentage, and the one that slipped, describing *when* it slipped if the pattern shows it (e.g. "dropped off mid-week", "weekends were harder", "faded in the second half of the month"). Compare with the previous ${span} when that's meaningful.
- wins: 1–3 short bullet sentences (under 15 words each) about specific things that went well.
- watch: 0–2 short bullet sentences about patterns to look out for. Empty list if nothing stands out.
- focus: one specific, doable suggestion for the next ${span}, under 25 words.`;

const NUDGE_SCHEMA = {
  type: 'object',
  properties: {
    headline: { type: 'string' },
    message: { type: 'string' },
    tip: { type: 'string' },
    goal_suggestion: { type: 'string' },
  },
  required: ['headline', 'message', 'tip', 'goal_suggestion'],
};

const REFLECTION_SCHEMA = {
  type: 'object',
  properties: {
    headline: { type: 'string' },
    summary: { type: 'string' },
    wins: { type: 'array', items: { type: 'string' } },
    watch: { type: 'array', items: { type: 'string' } },
    focus: { type: 'string' },
  },
  required: ['headline', 'summary', 'wins', 'watch', 'focus'],
};

class UpstreamError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

async function callGemini(prompt: string, schema: object | null) {
  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': GEMINI_KEY },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: SYSTEM }] },
        contents: [{ role: 'user', parts: [{ text: prompt }] }],
        generationConfig: {
          responseMimeType: 'application/json',
          ...(schema ? { responseJsonSchema: schema } : {}),
          maxOutputTokens: 4000,
        },
      }),
    },
  );
  if (!res.ok) throw new UpstreamError(res.status, await res.text());
  return res.json();
}

/** Checks the model's JSON has the fields the app reads. */
function valid(kind: Kind, o: Record<string, unknown>): boolean {
  const str = (k: string) => typeof o[k] === 'string';
  const arr = (k: string) => Array.isArray(o[k]) && (o[k] as unknown[]).every((x) => typeof x === 'string');
  return kind === 'nudge'
    ? str('headline') && str('message') && str('tip') && str('goal_suggestion')
    : str('headline') && str('summary') && arr('wins') && arr('watch') && str('focus');
}

async function generate(kind: Kind, facts: unknown): Promise<Record<string, unknown>> {
  if (!GEMINI_KEY) throw new Error('Missing model API key'); // logged server-side; the user sees a generic message
  const task = kind === 'nudge' ? NUDGE_TASK : REFLECTION_TASK(kind === 'weekly' ? 'week' : 'month');
  const schema = kind === 'nudge' ? NUDGE_SCHEMA : REFLECTION_SCHEMA;
  const prompt =
    `<habit_data>\n${JSON.stringify(facts, null, 1)}\n</habit_data>\n\n${task}\n\n` +
    `Reply with only a JSON object with exactly these keys: ${schema.required.join(', ')}.`;

  let data;
  try {
    data = await callGemini(prompt, schema);
  } catch (err) {
    // If this model rejects the schema field, retry with JSON mode alone (the prompt names the keys).
    if (err instanceof UpstreamError && err.status === 400 && /schema/i.test(err.message)) {
      data = await callGemini(prompt, null);
    } else {
      throw err;
    }
  }

  const candidate = data?.candidates?.[0];
  if (!candidate) throw new CoachError('The coach declined to write this insight.');
  if (candidate.finishReason === 'MAX_TOKENS') throw new CoachError('The insight was cut off. Try again.');
  const text = (candidate.content?.parts ?? [])
    .filter((p: { text?: string; thought?: boolean }) => typeof p.text === 'string' && !p.thought)
    .map((p: { text: string }) => p.text)
    .join('')
    .replace(/^```(?:json)?\s*|\s*```$/g, '');

  let parsed;
  try {
    parsed = JSON.parse(text);
  } catch {
    parsed = null;
  }
  if (!parsed || typeof parsed !== 'object' || !valid(kind, parsed)) {
    throw new CoachError('The coach replied in an unexpected format. Try again.');
  }
  return parsed;
}

// ---- Input hygiene -------------------------------------------------------------

const DATE_KEY = /^\d{4}-\d{2}-\d{2}$/;

/** Validates and bounds the stored habit list (max 50 habits, 80-char names, last 1000 check-ins each). */
function sanitizeHabits(data: unknown): StoredHabit[] {
  if (!Array.isArray(data)) return [];
  const out: StoredHabit[] = [];
  for (const h of data) {
    if (out.length >= 50) break;
    if (!h || typeof h !== 'object') continue;
    const { id, name, createdAt, completed, reminder } = h as Record<string, unknown>;
    if (typeof name !== 'string' || !name.trim()) continue;
    if (typeof createdAt !== 'string' || Number.isNaN(Date.parse(createdAt))) continue;
    if (!completed || typeof completed !== 'object' || Array.isArray(completed)) continue;
    const days = Object.keys(completed)
      .filter((k) => DATE_KEY.test(k) && !Number.isNaN(Date.parse(k)))
      .sort()
      .slice(-1000);
    const r = reminder as StoredHabit['reminder'] | undefined;
    out.push({
      id: typeof id === 'string' ? id.slice(0, 64) : String(out.length),
      name: name.trim().slice(0, 80),
      createdAt,
      completed: Object.fromEntries(days.map((k) => [k, true as const])),
      reminder:
        r && typeof r === 'object' && r.enabled === true &&
        Number.isInteger(r.hour) && r.hour >= 0 && r.hour <= 23 &&
        Number.isInteger(r.minute) && r.minute >= 0 && r.minute <= 59
          ? { enabled: true, hour: r.hour, minute: r.minute, days: [] }
          : undefined,
    });
  }
  return out;
}

// ---- Handler ----------------------------------------------------------------

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405);

  // Who is asking?
  const token = req.headers.get('Authorization')?.replace(/^Bearer\s+/i, '');
  if (!token) return json({ error: 'Not signed in' }, 401);
  const { data: auth, error: authError } = await admin.auth.getUser(token);
  if (authError || !auth.user) return json({ error: 'Not signed in' }, 401);
  const userId = auth.user.id;

  // Validate input.
  let body: { kind?: unknown; today?: unknown; tzOffset?: unknown; refresh?: unknown };
  try {
    body = await req.json();
  } catch {
    return json({ error: 'Invalid JSON' }, 400);
  }
  if (!body || typeof body !== 'object' || Array.isArray(body)) return json({ error: 'Invalid request' }, 400);
  const kind = body.kind as Kind;
  if (typeof kind !== 'string' || !['nudge', 'weekly', 'monthly'].includes(kind)) {
    return json({ error: 'Unknown kind' }, 400);
  }
  const today = typeof body.today === 'string' ? body.today : '';
  // Time zones run from UTC-12 to UTC+14, so a real local date is never more than a day from UTC's.
  const serverToday = Date.parse(new Date().toISOString().slice(0, 10));
  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(today) ||
    Number.isNaN(Date.parse(today)) ||
    Math.abs(Date.parse(today) - serverToday) > DAY_MS
  ) {
    return json({ error: 'Invalid date' }, 400);
  }
  const tzOffset =
    typeof body.tzOffset === 'number' && Number.isFinite(body.tzOffset)
      ? Math.max(-840, Math.min(840, body.tzOffset))
      : 0;
  const refresh = body.refresh === true;

  // Serve the cached insight unless a (rate-limited) refresh was asked for.
  const { data: cached } = await admin
    .from('ai_insights')
    .select('content, refreshes, updated_at')
    .eq('user_id', userId)
    .eq('kind', kind)
    .eq('period_key', today)
    .maybeSingle();

  const reply = (content: unknown, refreshes: number, generatedAt: string, fromCache: boolean) =>
    json({ kind, periodKey: today, content, generatedAt, refreshesLeft: Math.max(0, MAX_REFRESHES - refreshes), cached: fromCache });

  if (cached && (!refresh || cached.refreshes >= MAX_REFRESHES)) {
    return reply(cached.content, cached.refreshes, cached.updated_at, true);
  }

  // Read the habits the app synced.
  const { data: row, error: readError } = await admin
    .from('user_habits')
    .select('data')
    .eq('user_id', userId)
    .maybeSingle();
  if (readError) return json({ error: 'Could not read habits' }, 500);
  // The list is user-written JSON: keep only well-formed habits, within sane bounds.
  const habits = sanitizeHabits(row?.data);
  if (habits.length === 0) return json({ error: 'no_habits' }, 422);

  const facts = summarize(habits, kind, today, tzOffset);
  if (kind !== 'nudge' && !facts.hasHistory) return json({ error: 'not_enough_data' }, 422);

  // Charge the daily budget before calling the model (atomic, so retries and parallel calls count).
  const { data: allowed, error: budgetError } = await admin.rpc('bump_ai_usage', {
    p_user: userId,
    p_limit: DAILY_MODEL_CALLS,
  });
  if (budgetError) {
    console.error('ai-coach budget check failed', budgetError);
    return json({ error: 'Your coach is unavailable right now.' }, 500);
  }
  if (!allowed) return json({ error: 'Your coach has done enough for today. Back tomorrow!' }, 429);

  let content: Record<string, unknown>;
  try {
    content = await generate(kind, facts);
  } catch (err) {
    console.error('ai-coach generation failed', err);
    if (err instanceof UpstreamError && err.status === 429) {
      return json({ error: 'Your coach is resting (free daily limit). Try again later.' }, 429);
    }
    if (err instanceof CoachError) return json({ error: err.message }, 502);
    return json({ error: 'Your coach is unavailable right now.' }, 502);
  }

  const refreshes = cached ? cached.refreshes + 1 : 0;
  const now = new Date().toISOString();
  const { error: writeError } = await admin.from('ai_insights').upsert(
    { user_id: userId, kind, period_key: today, content, model: MODEL, refreshes, updated_at: now },
    { onConflict: 'user_id,kind,period_key' },
  );
  if (writeError) console.error('ai-coach cache write failed', writeError);

  return reply(content, refreshes, now, false);
});
