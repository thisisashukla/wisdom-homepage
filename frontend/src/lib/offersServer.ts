/** What each Gita page can offer (components/offers), read on the server so the page carries only what it needs. */
import type { Locale } from '@/lib/locale'
import type { OfferData } from '@/components/offers/OfferCard'
import { listenSessionsForChapter } from '@/lib/listenServer'
import { HUB_REEL_CHAPTER, reelFor, reelsFor } from '@/lib/reels'
import { verseVideos } from '@/lib/videos'

const listenOptions = (chapter: number, lang: Locale) =>
  listenSessionsForChapter(chapter).map((s) => ({
    chapter: s.chapter,
    n: s.n,
    from: s.from,
    to: s.to,
    title: s.title[lang],
    minutes: Math.max(1, Math.round(s.dur[lang] / 60)),
  }))

export const chapterOffers = (chapter: number, lang: Locale): OfferData => ({
  ...(reelsFor(chapter).length > 0 && { reels: { chapter } }),
  listen: listenOptions(chapter, lang),
})

export const hubOffers = (lang: Locale): OfferData => ({
  ...(reelsFor(HUB_REEL_CHAPTER).length > 0 && { reels: { chapter: HUB_REEL_CHAPTER } }),
  listen: listenOptions(1, lang).slice(0, 1),
})

/** Reel first; a long video only where there is no reel. Listen: the session this verse sits in, if more of it is left. */
export const verseOffers = (chapter: number, verse: number, lang: Locale): OfferData => ({
  ...(reelFor(chapter, verse) ? { reels: { chapter } } : verseVideos(chapter, verse, lang)[0] ? { video: verseVideos(chapter, verse, lang)[0] } : {}),
  listen: listenOptions(chapter, lang).filter((s) => verse >= s.from && verse < s.to),
})
