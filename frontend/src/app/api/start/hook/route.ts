import { NextResponse } from 'next/server'
import { BACKEND_TIMEOUT, backendPost, clientIp, rateLimit } from '@/lib/server/backend'
import { bearer, verifyFirebaseToken } from '@/lib/server/firebaseToken'
import { DAY1_AAD, seal } from '@/lib/server/seal'
import { answersBody, type AnswersBody, beatOf, clientBody, verseDay, type FullDay, type StartAnswers, type StartClient, type V2Day1 } from '@/lib/server/startShared'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'
export const maxDuration = 60

/** Day 1 as it travels back to this server for the week and for Listen: sealed, so what gets saved and emailed is what we wrote. */
export type SealedDay1 = { day: FullDay; plan: { slug: string; title: string; days: number[] } | null; noneFits: boolean }

/**
 * Onboarding "Curating your plan": their answers → the prebuilt plan that fits them and its Day 1, read for them
 * (POST /api/v2/day1, as in the app; the Listen script is left to /api/start/listen, so this answers sooner).
 * Open before sign-in (rate-limited by IP). The note travels only when they allowed AI; the backend keeps it in
 * raw_notes and the call in plan_runs, joined to Mixpanel by `client` (lib/onboarding/trace.ts).
 */
export async function POST(req: Request) {
  const user = await verifyFirebaseToken(bearer(req))
  // Signed in or not: the value comes first, sign-in comes after Day 1. Anonymous callers are limited by IP.
  const who = user ? user.uid : `ip:${clientIp(req)}`
  if (!rateLimit(`start-hook:${who}`, user ? 12 : 8, 60 * 60 * 1000)) {
    return NextResponse.json({ error: 'rate_limited' }, { status: 429 })
  }

  let body: { answers?: StartAnswers; client?: StartClient }
  try {
    body = await req.json()
  } catch {
    return NextResponse.json({ error: 'invalid_json' }, { status: 400 })
  }
  const answers = answersBody(body.answers)
  if (!answers) return NextResponse.json({ error: 'answers_required' }, { status: 400 })

  try {
    const ask = (a: AnswersBody) => backendPost<V2Day1>('/api/v2/day1', { ...a, script: false, client: clientBody(body.client, req, user?.uid) }, BACKEND_TIMEOUT.day1)
    let out = await ask(answers)
    if (out.verse && !out.plan && answers.note && !out.safety) {
      // No prebuilt plan fits what they wrote, so there would be no week after Day 1. Their feeling word still has
      // one: ask again without the note, as the backend itself does when a note is off topic (none_fits).
      out = { ...(await ask({ ...answers, note: null, note_source: null })), none_fits: true }
    }
    const v = out.verse
    const p = out.plan ?? null
    const day1 = v
      ? verseDay({ day: 1, job: 'see', verse: v, reading: out.reading, meaning: out.meaning, today: out.today, heading: p?.days.find((d) => d.day === 1)?.heading, plan: p?.slug })
      : null
    if (day1) day1.about = { feeling: answers.feeling, situation: answers.situation, ai: answers.ai }
    const sealed: SealedDay1 | null = day1 && { day: day1, plan: p && { slug: p.slug, title: p.title, days: p.days.map((d) => d.day) }, noneFits: !!out.none_fits }
    return NextResponse.json({
      hook: day1,
      matched: v?.matched?.[0]?.label ?? null,
      plan: p && { slug: p.slug, title: p.title, days: p.days.map((d) => ({ day: d.day, beat: beatOf(d.job) })) },
      safety: out.safety ?? null,
      chosenBy: out.chosen_by ?? null,
      reading: out.cached ? 'cache' : out.reading_source ?? null,
      noneFits: !!out.none_fits,
      day1: sealed && seal(sealed, DAY1_AAD),
    })
  } catch (e) {
    console.error('[start/hook]', e)
    return NextResponse.json({ error: 'backend_unavailable' }, { status: 502 })
  }
}
