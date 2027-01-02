'use client'

/**
 * Whether they let our AI partners read what they write on /start. The same question, asked at the same moment, as in the
 * app (wisdom/app/services/AIConsent.ts): on "Curate my plan", before anything they wrote leaves the browser. "Not now"
 * still gets a plan, from their taps alone. Change who reads the words → bump the version, and everyone is asked again.
 */
const KEY = 'wisdom_ai_consent'
const VERSION = '2026-10-29.sarvam+cloudflare'

/** true / false once they have answered this version; null before. */
export function aiConsent(): boolean | null {
  try {
    const s = JSON.parse(localStorage.getItem(KEY) || 'null') as { ok?: boolean; v?: string } | null
    return s?.v === VERSION && typeof s.ok === 'boolean' ? s.ok : null
  } catch {
    return null
  }
}

export function setAiConsent(ok: boolean) {
  try { localStorage.setItem(KEY, JSON.stringify({ ok, v: VERSION, at: Date.now() })) } catch {}
}
