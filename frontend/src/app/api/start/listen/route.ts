import { NextResponse } from 'next/server'
import { clientIp, rateLimit } from '@/lib/server/backend'
import { narrate } from '@/lib/server/narration'
import { DAY1_AAD, unseal } from '@/lib/server/seal'
import { answersBody, type StartAnswers } from '@/lib/server/startShared'
import type { SealedDay1 } from '../hook/route'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'
export const maxDuration = 60

/** Day 1, spoken for them (POST /api/v1/narration, as in the app). Asked for while they brush the sand away. */
export async function POST(req: Request) {
  if (!rateLimit(`start-listen:${clientIp(req)}`, 12, 60 * 60 * 1000)) return NextResponse.json({ error: 'rate_limited' }, { status: 429 })
  let body: { answers?: StartAnswers; day1?: string }
  try {
    body = await req.json()
  } catch {
    return NextResponse.json({ error: 'invalid_json' }, { status: 400 })
  }
  const a = answersBody(body.answers)
  const first = typeof body.day1 === 'string' ? unseal<SealedDay1>(body.day1, DAY1_AAD) : null
  if (!a || !first) return NextResponse.json({ error: 'day1_required' }, { status: 400 })
  try {
    const n = await narrate(first.day, { ...a, note: first.noneFits ? null : a.note }, [])
    return n ? NextResponse.json(n) : NextResponse.json({ error: 'no_audio' }, { status: 404 })
  } catch (e) {
    console.error('[start/listen]', e)
    return NextResponse.json({ error: 'backend_unavailable' }, { status: 502 })
  }
}
