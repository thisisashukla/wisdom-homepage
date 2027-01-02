import type { Beat } from '@/lib/onboarding/arcCopy'
import { devaSegments } from '@/lib/onboarding/devaLines'
import { EMOTIONS } from '@/lib/onboarding/profile'
import { textOf } from '@/lib/onboarding/scriptureText'

/**
 * Shared by /api/start/* and /api/plan/listen: the onboarding answers as the backend's v2 plan API reads them, and its
 * days as the site keeps them. The same calls, in the same order, as the Wisdom app (wisdom/app/services/PlanV2Api.ts):
 *
 *   POST /api/v2/chips   age, stages, feeling → the situations the note screen offers
 *   POST /api/v2/day1    their answers → the prebuilt plan that fits and its Day 1, read for them
 *   POST /api/v2/day     days 2 to 7, one at a time, each picking up from the day before
 *   POST /api/v1/narration   a day, spoken
 *
 * v2 keeps no reading of the person, so their note travels again with each day (only when they allowed AI).
 */
const AGES = ['u25', '25_34', '35_44', '45_54', '55p']
const STAGES = ['studying', 'working', 'own_thing', 'raising_kids', 'caring_parents', 'between', 'retired']
const FEELINGS = new Set(EMOTIONS.map((e) => e.id))
const ID_SHAPE = /^[a-z_]{1,40}$/
const SLUG = /^[a-z0-9_+-]{1,80}$/

export type StartAnswers = {
  age?: string | null
  stages?: string[]
  /** The word they kept on the feeling screen ("anxious"). */
  feeling?: string | null
  /** The situation they tapped (/api/v2/chips id): it decides the plan. */
  situation?: string | null
  note?: string | null
  noteSource?: string | null
  /** They allowed the AI to read their answers and note. False: no model call, and the note never leaves the browser. */
  ai?: boolean
  /** Plans they have been given before: another is chosen. */
  excludePlans?: string[]
}

const clip = (s: string, n: number) => s.trim().slice(0, n)
const stagesOf = (x: StartAnswers) => (Array.isArray(x.stages) ? x.stages.filter((s) => STAGES.includes(s)).slice(0, 6) : [])

/** The answers as /api/v2/* take them, or null when the two it cannot do without (age, feeling) are missing. */
export function answersBody(a: StartAnswers | undefined) {
  const x = a ?? {}
  if (!AGES.includes(String(x.age)) || !FEELINGS.has(String(x.feeling))) return null
  const ai = x.ai === true
  const note = ai && typeof x.note === 'string' ? clip(x.note, 1000) : ''
  return {
    age: String(x.age),
    stages: stagesOf(x),
    feeling: String(x.feeling),
    situation: x.situation && ID_SHAPE.test(x.situation) ? x.situation : null,
    note: note || null,
    note_source: note ? (x.noteSource === 'voice' ? 'voice' : 'text') : null,
    exclude_plans: Array.isArray(x.excludePlans) ? x.excludePlans.filter((s) => typeof s === 'string' && SLUG.test(s)).slice(-60) : [],
    ai,
  }
}
export type AnswersBody = NonNullable<ReturnType<typeof answersBody>>

/** What /api/v2/chips reads (age and stages only sharpen the list). */
export function chipsBody(a: StartAnswers | undefined) {
  const x = a ?? {}
  if (!FEELINGS.has(String(x.feeling))) return null
  return { age: AGES.includes(String(x.age)) ? x.age : null, stages: stagesOf(x), feeling: String(x.feeling) }
}

/**
 * Tracking ids for the backend's plan_runs row (backend ai/run_log.py), from the browser's `client`
 * (lib/onboarding/trace.ts) plus what only this server knows: the signed-in uid and the visitor's country.
 * Never changes the answer.
 */
export type StartClient = {
  requestId?: string
  onboardingId?: string
  distinctId?: string
  context?: string
  emotion?: string
  emotionTrail?: string[]
  noteWithheld?: boolean
  dev?: boolean
}
const ID_RE = /^[A-Za-z0-9:_.$-]{1,128}$/
const WORD_RE = /^[a-z_]{1,40}$/
const id = (v: unknown, max = 64) => (typeof v === 'string' && ID_RE.test(v) ? v.slice(0, max) : null)

export function clientBody(c: StartClient | undefined, req: Request, uid?: string | null) {
  const x = c ?? {}
  const country = (req.headers.get('x-vercel-ip-country') || '').trim().slice(0, 8) || null
  return {
    request_id: id(x.requestId),
    onboarding_id: id(x.onboardingId),
    distinct_id: id(x.distinctId, 128),
    user_id: uid ? uid.slice(0, 128) : null,
    platform: 'web' as const,
    app_version: null,
    context: typeof x.context === 'string' && WORD_RE.test(x.context) ? x.context : 'onboarding',
    emotion: typeof x.emotion === 'string' && WORD_RE.test(x.emotion) ? x.emotion : null,
    emotion_trail: Array.isArray(x.emotionTrail) ? x.emotionTrail.filter((w) => typeof w === 'string' && WORD_RE.test(w)).slice(-20) : [],
    note_withheld: x.noteWithheld ? true : null,
    country,
    dev: !!x.dev,
  }
}

/** Some sources fuse the speaker label onto the first word ("अर्जुन उवाचयोऽयं"): drop it for display. */
export function cleanSanskrit(s?: string | null): string | null {
  if (!s) return null
  return s.replace(/^\s*(श्री\s*भगवानुवाच|[ऀ-ॿ]+\s+उवाच)\s*/, '').trim() || null
}

// ── What the backend answers ─────────────────────────────────────────────────
type V2Verse = {
  id: string
  ref: string
  ref_iast?: string | null
  family?: string | null
  speaker?: string | null
  sanskrit?: string | null
  line: string
  translation?: string | null
  words?: { sa: string; en: string }[]
  matched?: { label: string }[]
}
type V2Story = {
  id: string
  title?: string | null
  hook_title?: string | null
  teaser?: string | null
  story_hook?: string | null
  summary?: string | null
  lesson?: string | null
  family?: string | null
  anchor?: { ref?: string; ref_iast?: string | null; family?: string | null } | null
}
export type V2Job = 'see' | 'why' | 'steady' | 'act' | 'story'
export type V2Plan = { slug: string; title: string; days: { day: number; job: V2Job; heading?: string | null }[] }
export type V2Day1 = {
  plan?: V2Plan | null
  verse?: V2Verse | null
  reading?: string | null
  reading_source?: string
  today?: string | null
  meaning?: string | null
  chosen_by?: string
  none_fits?: boolean
  safety?: { kind?: string; message?: string; lines?: { region: string; name: string; contact: string }[] } | null
  cached?: boolean
}
export type V2Day = {
  day: number
  job: V2Job
  heading?: string | null
  verse?: V2Verse | null
  story?: V2Story | null
  reading?: string | null
  today?: string | null
  meaning?: string | null
}

const BEAT: Record<V2Job, Beat> = { see: 'hook', why: 'diagnose', steady: 'steady', act: 'act', story: 'story' }
const PHASE: Record<V2Job, string> = { see: 'see', why: 'see', steady: 'steady', act: 'act', story: 'story' }
export const beatOf = (job: V2Job): Beat => BEAT[job] ?? 'steady'

export const refOf = (v?: { ref?: string; ref_iast?: string | null } | null) => (v ? v.ref_iast || v.ref || null : null)

/** One day as the site saves and shows it (web_plans.days). Fields after `story` arrived with the v2 plans; older saved weeks have none. */
export type FullDay = {
  day: number
  beat: string
  phase: string
  ref: string | null
  sanskrit: string | null
  line: string | null
  meaning: string | null
  forYou: string | null
  story: { title: string | null; summary: string | null; lesson: string | null } | null
  /** The verse's (or story's) id in the library: Listen, and tomorrow's reading, go by it. */
  id?: string
  /** The prebuilt plan this day belongs to. */
  plan?: string | null
  heading?: string | null
  /** One small thing to try today, from the plan. */
  today?: string | null
  speaker?: string | null
  /** The text it comes from ("Bhagavad Gītā"). */
  text?: string | null
  translation?: string | null
  words?: { sa: string; en: string }[]
  /** Day 1 only: what the week was built on, so Listen and the next week know. Never their note. */
  about?: { feeling: string; situation: string | null; ai: boolean }
}

const words = (v: V2Verse) => (v.words ?? []).filter((w) => w?.sa && w?.en).map((w) => ({ sa: w.sa, en: w.en }))

export function verseDay(p: { day: number; job: V2Job; verse: V2Verse; reading?: string | null; meaning?: string | null; today?: string | null; heading?: string | null; plan?: string | null }): FullDay {
  const v = p.verse
  return {
    day: p.day, beat: beatOf(p.job), phase: PHASE[p.job] ?? 'steady', ref: refOf(v), sanskrit: cleanSanskrit(v.sanskrit), line: v.line,
    meaning: p.meaning ?? null, forYou: p.reading ?? null, story: null,
    id: v.id, plan: p.plan ?? null, heading: p.heading ?? null, today: p.today ?? null,
    speaker: v.speaker ?? null, text: textOf(v), translation: v.translation ?? null, words: words(v),
  }
}

/** A day from /api/v2/day; null when it carries neither a verse nor a story. */
export function fullDay(d: V2Day, plan: string): FullDay | null {
  const s = d.story
  if (s) {
    const title = s.hook_title || s.teaser || s.story_hook || s.title || null
    return {
      day: d.day, beat: 'story', phase: 'story', ref: refOf(s.anchor), sanskrit: null, line: title,
      meaning: s.summary ?? null, forYou: d.reading ?? s.lesson ?? null, story: { title, summary: s.summary ?? null, lesson: s.lesson ?? null },
      id: s.id, plan, heading: d.heading ?? null, today: d.today ?? null, text: textOf(s.anchor) ?? textOf({ family: s.family }),
    }
  }
  return d.verse ? verseDay({ ...d, verse: d.verse, plan }) : null
}

/** What the week screen may show of a day before the week opens: Day 1 whole, how each later verse begins, a story's title. */
export type PreviewDay = { day: number; beat: string; ref: string | null; text: string | null; line: string | null; deva: string | null }
const glimpse = (s: string | null, n = 8) => (s ? s.split(/\s+/).slice(0, n).join(' ') : null)
export const previewOf = (d: FullDay): PreviewDay => ({
  day: d.day, beat: d.beat, ref: d.ref, text: d.text ?? null,
  line: d.day === 1 || d.beat === 'story' ? d.line : glimpse(d.line),
  deva: devaSegments(d.sanskrit)[0] ?? null,
})
