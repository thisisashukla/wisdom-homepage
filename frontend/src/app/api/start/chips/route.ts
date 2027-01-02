import { NextResponse } from 'next/server'
import { BACKEND_TIMEOUT, backendPost, clientIp, rateLimit } from '@/lib/server/backend'
import { chipsBody, type StartAnswers } from '@/lib/server/startShared'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

/** The note screen's situations for their feeling word (POST /api/v2/chips, as in the app). [] when there are none or it can't be reached. */
export async function POST(req: Request) {
  if (!rateLimit(`start-chips:${clientIp(req)}`, 60, 60 * 60 * 1000)) return NextResponse.json({ chips: [] })
  let body: ReturnType<typeof chipsBody> = null
  try {
    body = chipsBody(((await req.json()) as { answers?: StartAnswers }).answers)
  } catch {}
  if (!body) return NextResponse.json({ error: 'invalid' }, { status: 400 })
  try {
    const out = await backendPost<{ chips?: { id: string; label: string }[] }>('/api/v2/chips', body, BACKEND_TIMEOUT.chips)
    return NextResponse.json({ chips: (out.chips ?? []).filter((c) => c?.id && c?.label).slice(0, 4).map((c) => ({ id: c.id, label: c.label })) })
  } catch (e) {
    console.error('[start/chips]', e)
    return NextResponse.json({ chips: [] })
  }
}
