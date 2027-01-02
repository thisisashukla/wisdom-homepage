/**
 * Gita reels: short vertical videos, one per verse, in English and Hindi, watched in one full-screen
 * swipe player (components/reels). Each reel leads into the next, so a chapter plays as one story.
 *
 * Files live in Supabase Storage with a one-year cache, so a changed video needs a new REELS_VERSION:
 *   <base>/<version>/<lang>/<chapter>-<verse>.mp4        720 x 1280
 *   <base>/<version>/<lang>/<chapter>-<verse>.webp       cover, 360 wide
 *   <base>/<version>/<lang>/<chapter>-<verse>-full.webp  first frame, 720 wide (behind the video while it loads)
 *
 * To add a chapter: upload its files, add content/gita/reels/chapter-N.json (hook line and seconds per
 * verse and language) and list it in CHAPTERS. Every entry point and event picks it up.
 */
import chapter1 from '@/content/gita/reels/chapter-1.json'
import { chapterUrl } from './gitaUrls'
import type { Locale } from './locale'
import { readJSON, writeJSON } from './storage'

const REELS_VERSION = 'v1'
const REELS_PUBLISHED = '2027-01-02T08:00:00+05:30'
const REELS_BASE = `https://pheysuesndqmmsogtdbt.supabase.co/storage/v1/object/public/wisdom-homepage/video/gita-reels/${REELS_VERSION}`

type ReelText = { hook: string; sec: number }
export type Reel = { v: number } & Record<Locale, ReelText>

const CHAPTERS: Record<number, Reel[]> = { 1: chapter1 }

/** The chapter the Gita hub pages open. */
export const HUB_REEL_CHAPTER = 1

export const reelsFor = (chapter: number): Reel[] => CHAPTERS[chapter] ?? []
export const reelFor = (chapter: number, verse: number): Reel | undefined => reelsFor(chapter).find((r) => r.v === verse)

export const reelVideo = (chapter: number, verse: number, lang: Locale) => `${REELS_BASE}/${lang}/${chapter}-${verse}.mp4`
export const reelCover = (chapter: number, verse: number, lang: Locale) => `${REELS_BASE}/${lang}/${chapter}-${verse}.webp`
export const reelFrame = (chapter: number, verse: number, lang: Locale) => `${REELS_BASE}/${lang}/${chapter}-${verse}-full.webp`

/** Link that opens the player at one reel: /gita/chapter/1?reel=12. */
export const REEL_PARAM = 'reel'
export const reelUrl = (chapter: number, verse: number, lang: Locale) => `${chapterUrl(chapter, lang)}?${REEL_PARAM}=${verse}`

/** VideoObject schema for a verse page that carries its reel. */
export const reelVideoLd = (chapter: number, reel: Reel, lang: Locale) => ({
  '@context': 'https://schema.org',
  '@type': 'VideoObject',
  name: `${lang === 'hi' ? 'भगवद्गीता' : 'Bhagavad Gita'} ${chapter}.${reel.v}: ${reel[lang].hook}`,
  description:
    lang === 'hi'
      ? `भगवद्गीता ${chapter}.${reel.v}: श्लोक का पाठ, शब्दों का अर्थ और सरल हिन्दी में मतलब।`
      : `Bhagavad Gita ${chapter}.${reel.v}: the shloka recited in Sanskrit, with its word meanings and what it says in plain English.`,
  thumbnailUrl: [reelFrame(chapter, reel.v, lang)],
  contentUrl: reelVideo(chapter, reel.v, lang),
  uploadDate: REELS_PUBLISHED,
  duration: `PT${reel[lang].sec}S`,
  inLanguage: lang,
})

/** A reel counts as watched from here on (share of its length). */
export const WATCHED_AT = 0.8
/** Reels watched before the one-tap question comes up. */
export const QUESTION_AFTER = 3

// ── What this device remembers, per chapter ─────────────────────────────────
export type ReelsMemory = {
  /** Verse last on screen. */
  last?: number
  /** Verses watched. */
  seen?: number[]
  /** Answer to "other chapters too?"; 'closed' when dismissed. Asked once. */
  more?: 'yes' | 'no' | 'closed'
  /** The end-of-chapter form was sent. */
  rated?: boolean
}
const KEY = 'wq_reels'
export const reelsMemory = (chapter: number): ReelsMemory => readJSON<Record<string, ReelsMemory>>(KEY, {})[chapter] ?? {}
export function rememberReels(chapter: number, patch: Partial<ReelsMemory>): ReelsMemory {
  const all = readJSON<Record<string, ReelsMemory>>(KEY, {})
  const next = { ...all[chapter], ...patch }
  writeJSON(KEY, { ...all, [chapter]: next })
  return next
}
