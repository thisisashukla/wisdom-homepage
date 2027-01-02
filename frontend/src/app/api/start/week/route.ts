import { NextResponse } from 'next/server'
import { BACKEND_TIMEOUT, backendPost, clientIp, rateLimit } from '@/lib/server/backend'
import { bearer, verifyFirebaseToken } from '@/lib/server/firebaseToken'
import { DAY1_AAD, seal, unseal, WEEK_AAD } from '@/lib/server/seal'
import { answersBody, clientBody, fullDay, previewOf, type FullDay, type StartAnswers, type StartClient, type V2Day } from '@/lib/server/startShared'
import type { SealedDay1 } from '../hook/route'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'
export const maxDuration = 60

/** Stop asking for days this long in, so the route answers before Vercel ends it. */
const BUDGET = 52_000

/**
 * Onboarding "Building your week": days 2 to 7 of the plan Day 1 came from, each read for them (POST /api/v2/day, as in
 * the app). One at a time: each day is told what came before it, and picks up from yesterday's verse. A week is whole
 * or not at all. Only how each later day begins leaves in the clear; the week comes back sealed and opens once they
 * sign in after Day 1 (/api/start/unseal).
 */
export async function POST(req: Request) {
  const t0 = Date.now()
  const user = await verifyFirebaseToken(bearer(req))
  const who = user ? user.uid : `ip:${clientIp(req)}`
  if (!rateLimit(`start-week:${who}`, user ? 12 : 10, 60 * 60 * 1000)) {
    return NextResponse.json({ error: 'rate_limited' }, { status: 429 })
  }

  let body: { answers?: StartAnswers; day1?: string; client?: StartClient }
  try {
    body = await req.json()
  } catch {
    return NextResponse.json({ error: 'invalid_json' }, { status: 400 })
  }
  const answers = answersBody(body.answers)
  const first = typeof body.day1 === 'string' ? unseal<SealedDay1>(body.day1, DAY1_AAD) : null
  if (!answers || !first) return NextResponse.json({ error: 'day1_required' }, { status: 400 })
  // No plan fits what they wrote: the backend chose Day 1 alone, and there is no week to read on from it.
  if (!first.plan) return NextResponse.json({ error: 'no_plan' }, { status: 409 })

  const base = { ...answers, ...(first.noneFits ? { note: null, note_source: null } : {}) }
  const client = clientBody(body.client, req, user?.uid)
  const days: FullDay[] = [first.day]
  try {
    for (const n of first.plan.days.filter((d) => d > 1).sort((a, b) => a - b)) {
      const left = BUDGET - (Date.now() - t0)
      if (left < 1000) throw new Error('week out of time')
      const out = await backendPost<V2Day>(
        '/api/v2/day',
        { ...base, plan: first.plan.slug, day: n, previous: days.map((d) => d.id).filter(Boolean), thread: true, client },
        Math.min(BACKEND_TIMEOUT.day, left),
      )
      const d = fullDay(out, first.plan.slug)
      if (!d) throw new Error(`day ${n} came back empty`)
      days.push(d)
    }
    const weeks = [first.plan.title]
    return NextResponse.json({ weeks, preview: days.map(previewOf), sealed: seal({ days, weeks }, WEEK_AAD) })
  } catch (e) {
    console.error('[start/week]', e)
    return NextResponse.json({ error: 'backend_unavailable' }, { status: 502 })
  }
}
