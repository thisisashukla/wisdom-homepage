/**
 * Where this browser first landed, and which visit this is. Registered as super properties
 * (lib/mixpanel initMixpanel) before the first event, so every report can be split by first page:
 *
 *   first_landing_path     '/hi/kabir-ke-dohe/...'; 'before_tracking' for browsers seen before this shipped
 *   first_landing_funnel   funnel of that path ('sayings', 'blog', ...)
 *   first_landing_locale   'en' | 'hi'
 *   first_landing_source   utm_source, else the referring host, else 'direct'
 *   first_landing_date     'YYYY-MM-DD' (local)
 *   visit_number           visits counted since this shipped; a new one starts after 30 quiet minutes
 *   is_returning           true on any later visit, and for browsers seen before this shipped
 *
 * Kept in localStorage only. Blocked storage: the props describe this page load alone.
 */

import { localeForPath } from '@/lib/locale'
import { readJSON, storage, writeJSON } from '@/lib/storage'

const LANDING_KEY = 'wq_first_landing'
const VISIT_KEY = 'wq_visit'
const GAP_MS = 30 * 60_000
const WRITE_EVERY_MS = 30_000

type Landing = { path: string; funnel: string; locale: string; source: string; date: string }
type Visit = { n: number; last: number }

let landing: Landing | null = null
let visit: Visit | null = null
let written = 0

function sourceOf(): string {
  try {
    const utm = new URLSearchParams(window.location.search).get('utm_source')
    if (utm) return utm.slice(0, 40).toLowerCase()
    if (!document.referrer) return 'direct'
    const host = new URL(document.referrer).hostname.replace(/^www\./, '')
    return host === window.location.hostname.replace(/^www\./, '') ? 'direct' : host
  } catch {
    return 'direct'
  }
}

/** Mixpanel's own storage key exists before init only when this browser has been here before. */
function seenBefore(token: string): boolean {
  try {
    return !!storage()?.getItem(`mp_${token}_mixpanel`)
  } catch {
    return false
  }
}

const today = () => {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

/** Call once per page load, before mixpanel.init. */
export function startVisit(token: string, funnelOf: (path: string) => string | null): void {
  const path = window.location.pathname
  landing = readJSON<Landing | null>(LANDING_KEY, null)
  if (!landing?.path) {
    landing = seenBefore(token)
      ? { path: 'before_tracking', funnel: 'before_tracking', locale: 'before_tracking', source: 'before_tracking', date: 'before_tracking' }
      : { path, funnel: funnelOf(path) ?? 'none', locale: localeForPath(path), source: sourceOf(), date: today() }
    writeJSON(LANDING_KEY, landing)
  }
  const now = Date.now()
  const v = readJSON<Visit | null>(VISIT_KEY, null)
  const known = v && v.n > 0 && Number.isFinite(v.last) ? v : null
  visit = { n: known ? known.n + (now - known.last > GAP_MS ? 1 : 0) : 1, last: now }
  written = now
  writeJSON(VISIT_KEY, visit)
}

/** Marks activity now. True when this activity opened a new visit (the caller re-registers the props). */
export function touchVisit(): boolean {
  if (!visit) return false
  const now = Date.now()
  // Another tab may have kept the visit alive while this one sat quiet.
  const last = now - visit.last > GAP_MS ? Math.max(visit.last, readJSON<Visit | null>(VISIT_KEY, null)?.last ?? 0) : visit.last
  const fresh = now - last > GAP_MS
  visit = { n: visit.n + (fresh ? 1 : 0), last: now }
  if (fresh || now - written > WRITE_EVERY_MS) {
    written = now
    writeJSON(VISIT_KEY, visit)
  }
  return fresh
}

export function visitProps(): Record<string, unknown> {
  if (!landing || !visit) return {}
  return {
    first_landing_path: landing.path,
    first_landing_funnel: landing.funnel,
    first_landing_locale: landing.locale,
    first_landing_source: landing.source,
    first_landing_date: landing.date,
    visit_number: visit.n,
    is_returning: visit.n > 1 || landing.path === 'before_tracking',
  }
}
