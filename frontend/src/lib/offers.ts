/**
 * Offers: reels, Listen, a video or the bio maker, brought to a reader at the moment they are likely to want it.
 *
 * Pages lead with what people came for (the verse, the line, the chapter list). Everything else has one quiet
 * home low on the page, and an offer brings it up early only when the reader's own behaviour asks for it:
 *
 *   browsing        scrolling past verses, chapters or lines without opening one
 *   still_browsing  much further down, still nothing opened
 *   read_meaning    reading the explanation of a verse
 *   heard           a recitation or narration on this page finished
 *   streak          the third verse page (or later) of this visit
 *   copied          a line was copied
 *
 * Rules for every offer (components/offers/Offers.tsx keeps them):
 *   - It fills an empty slot that is still below the screen, so nothing the reader is looking at moves.
 *   - MAX_PER_PAGE; each signal brings up one offer, and one kind is never offered twice on a page.
 *   - What this reader has used before comes first (`taste`).
 *   - Seen IGNORE_LIMIT times without a tap: rests REST_DAYS. Closed: rests CLOSED_DAYS.
 *
 * To tune: RULES. To add a kind: OfferId, a card in components/offers/OfferCard.tsx, and a rule.
 * Events: Offer Viewed / Clicked / Closed { offer, signal, surface, taste, slot, engaged_sec }.
 */
import { readJSON, writeJSON } from '@/lib/storage'

export type OfferId = 'reels' | 'listen' | 'video' | 'bio_maker'
export type Surface = 'gita_hub' | 'chapter' | 'verse' | 'quotes'
export type Signal = 'browsing' | 'still_browsing' | 'read_meaning' | 'heard' | 'streak' | 'copied'

/** What the reader has done on this page so far (versesOpened: in this visit). */
export type Behaviour = {
  engagedSec: number
  /** List items scrolled off the top of the screen. */
  passed: number
  readMeaning: boolean
  heard: boolean
  copied: boolean
  versesOpened: number
}

export type Rule = { signal: Signal; when: (b: Behaviour) => boolean; offers: OfferId[] }

export const MAX_PER_PAGE: Record<Surface, number> = { gita_hub: 1, chapter: 2, verse: 1, quotes: 1 }

/** First matching rule with an offer that can be shown wins. */
export const RULES: Record<Surface, Rule[]> = {
  gita_hub: [{ signal: 'browsing', when: (b) => b.passed >= 5 && b.engagedSec >= 8, offers: ['reels', 'listen'] }],
  chapter: [
    { signal: 'browsing', when: (b) => b.passed >= 5 && b.engagedSec >= 10, offers: ['reels', 'listen'] },
    { signal: 'still_browsing', when: (b) => b.passed >= 22 && b.engagedSec >= 25, offers: ['listen', 'reels'] },
  ],
  verse: [
    { signal: 'streak', when: (b) => b.versesOpened >= 3 && b.readMeaning, offers: ['listen'] },
    { signal: 'heard', when: (b) => b.heard, offers: ['reels', 'video'] },
    { signal: 'read_meaning', when: (b) => b.readMeaning && b.engagedSec >= 8, offers: ['reels', 'video'] },
  ],
  quotes: [
    { signal: 'copied', when: (b) => b.copied, offers: ['bio_maker'] },
    { signal: 'browsing', when: (b) => b.passed >= 6 && b.engagedSec >= 12, offers: ['bio_maker'] },
  ],
}

// ── What this device remembers, per kind ────────────────────────────────────
const KEY = 'wq_offers'
const DAY = 86_400_000
export const IGNORE_LIMIT = 3
export const REST_DAYS = 3
export const CLOSED_DAYS = 14

type Memory = { ignored?: number; used?: number; restUntil?: number }
const all = (): Partial<Record<OfferId, Memory>> => readJSON<Partial<Record<OfferId, Memory>>>(KEY, {}) ?? {}
const remember = (id: OfferId, patch: Memory) => {
  const m = all()
  writeJSON(KEY, { ...m, [id]: { ...m[id], ...patch } })
}

export const offerRests = (id: OfferId): boolean => (all()[id]?.restUntil ?? 0) > Date.now()
export const offerUsed = (id: OfferId): boolean => (all()[id]?.used ?? 0) > 0

/** On screen and not (yet) tapped. */
export function offerSeen(id: OfferId): void {
  const ignored = (all()[id]?.ignored ?? 0) + 1
  remember(id, ignored >= IGNORE_LIMIT ? { ignored: 0, restUntil: Date.now() + REST_DAYS * DAY } : { ignored })
}
export const offerTaken = (id: OfferId): void => remember(id, { ignored: 0, used: (all()[id]?.used ?? 0) + 1, restUntil: 0 })
export const offerClosed = (id: OfferId): void => remember(id, { ignored: 0, restUntil: Date.now() + CLOSED_DAYS * DAY })

/**
 * The next offer for this reader, or null.
 * `has`: kinds this page can show. `shown`: kinds already on it, `fired`: the signals that brought them.
 * `likes`: used before, here or in its own player.
 */
export function pickOffer(
  surface: Surface,
  b: Behaviour,
  { has, shown, fired, likes, rests = offerRests }: { has: OfferId[]; shown: OfferId[]; fired: Signal[]; likes: (id: OfferId) => boolean; rests?: (id: OfferId) => boolean },
): { offer: OfferId; signal: Signal; taste: boolean } | null {
  if (shown.length >= MAX_PER_PAGE[surface]) return null
  const open = (id: OfferId) => has.includes(id) && !shown.includes(id) && !rests(id)
  for (const rule of RULES[surface]) {
    if (fired.includes(rule.signal) || !rule.when(b)) continue
    const fit = rule.offers.filter(open)
    const offer = fit.find(likes) ?? fit[0]
    if (offer) return { offer, signal: rule.signal, taste: likes(offer) }
  }
  return null
}

// ── Verse pages opened in this visit (one tab) ──────────────────────────────
const VISIT_KEY = 'wq_verses_opened'
export function countVerseOpened(ref: string): number {
  try {
    const seen = new Set<string>(JSON.parse(sessionStorage.getItem(VISIT_KEY) ?? '[]') as string[])
    seen.add(ref)
    sessionStorage.setItem(VISIT_KEY, JSON.stringify(Array.from(seen)))
    return seen.size
  } catch {
    return 1
  }
}

/** Sent by the share bar when a line is copied. detail: { id }. */
export const LINE_COPIED_EVENT = 'wq:line-copied'
