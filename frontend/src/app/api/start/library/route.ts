import { NextResponse } from 'next/server'
import { BACKEND_TIMEOUT, BACKEND_URL } from '@/lib/server/backend'
import { themePlanBySlug } from '@/lib/themePlans'

export const runtime = 'nodejs'
export const revalidate = 3600

/**
 * The reading plans the onboarding unwraps (GET /api/v2/library, as in the app), with their covers. Only the ones with a
 * page here (/gita-for/<slug>): the rest can be read in the app alone. [] when it can't be reached: the screen steps aside.
 */
export async function GET() {
  try {
    const res = await fetch(`${BACKEND_URL}/api/v2/library`, { signal: AbortSignal.timeout(BACKEND_TIMEOUT.library), next: { revalidate: 3600 } })
    if (!res.ok) throw new Error(`library ${res.status}`)
    const j = (await res.json()) as { plans?: { slug: string; title: string; image?: string | null }[] }
    const plans = (j.plans ?? []).filter((p) => p?.slug && p?.title && themePlanBySlug(p.slug)).map((p) => ({ slug: p.slug, title: p.title, image: p.image ?? null }))
    return NextResponse.json({ plans })
  } catch (e) {
    console.error('[start/library]', e)
    return NextResponse.json({ plans: [] }, { headers: { 'Cache-Control': 'no-store' } })
  }
}
