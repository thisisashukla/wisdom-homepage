import { NextResponse } from 'next/server'
import { clientIp, rateLimit } from '@/lib/server/backend'
import { narrate } from '@/lib/server/narration'
import { getPlan, TOKEN_RE } from '@/lib/server/webPlans'
import type { FullDay } from '@/lib/server/startShared'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'
export const maxDuration = 60

/** A saved plan's open day, spoken (/plan). The token is the access; a day not open yet, or saved before Listen came, has none. */
export async function POST(req: Request) {
  if (!rateLimit(`plan-listen:${clientIp(req)}`, 30, 60 * 60 * 1000)) return NextResponse.json({ error: 'rate_limited' }, { status: 429 })
  let body: { t?: string; d?: number }
  try {
    body = await req.json()
  } catch {
    return NextResponse.json({ error: 'invalid_json' }, { status: 400 })
  }
  if (typeof body.t !== 'string' || !TOKEN_RE.test(body.t)) return NextResponse.json({ error: 'invalid' }, { status: 400 })
  const plan = await getPlan(body.t)
  const open = (plan?.days ?? []).filter((d): d is FullDay & { locked?: false } => !d.locked)
  const day = open.find((d) => d.day === Number(body.d))
  const about = open.find((d) => d.day === 1)?.about
  if (!plan || !day?.id || !about) return NextResponse.json({ error: 'not_found' }, { status: 404 })
  try {
    const previous = open.filter((d) => d.day < day.day && d.id).map((d) => d.id as string)
    const n = await narrate(day, { age: plan.age, stages: plan.stages ?? [], feeling: about.feeling, situation: about.situation, note: null, ai: about.ai }, previous)
    return n ? NextResponse.json(n) : NextResponse.json({ error: 'no_audio' }, { status: 404 })
  } catch (e) {
    console.error('[plan/listen]', e)
    return NextResponse.json({ error: 'backend_unavailable' }, { status: 502 })
  }
}
