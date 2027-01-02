/**
 * Typed content layer for Bhagavad Gita pages.
 *
 * All data is generated at build time by `npm run gita:update` and committed
 * under `src/content/gita/`. This module is the only thing the routes touch —
 * if the data shape ever changes, only this file updates.
 *
 * V2 (May 2026): we now ship the rich commentary fields (simpleMeaning,
 * detailedMeaning, modernRelevance, translationLiteral) to the web. Earlier
 * versions held these back; with 1,604 thin verse pages producing near-zero
 * clicks, the SEO upside is far larger than any "moat" value left in keeping
 * the commentary app-only.
 *
 * V3 (July 2026): full enrichment ships to the web — quoteVariants,
 * requisiteConcepts, insight, category, tone, targetAudience, nodeId,
 * nodePath, depth. Verse pages use these for shareable quote cards,
 * concept chips, and reading-mood metadata.
 */

import fs from 'fs'
import path from 'path'
import chaptersJson from '@/content/gita/chapters.json'
import indexJson from '@/content/gita/index.json'
import topicsJson from '@/content/gita/topics.json'
import chapterGistJson from '@/content/gita/chapter-gist.json'
import topicNamesHiJson from '@/content/gita/topic-names-hi.json'
import { normaliseDevanagari, splitSpeaker, sanskritPadas } from '@/lib/devanagari'

export { normaliseDevanagari, splitSpeaker, sanskritPadas }

// ── Types ────────────────────────────────────────────────────────────────────

export type Verse = {
  chapter: number
  verse: number
  order: number
  sanskrit: string
  hindiTranslation: string
  englishTranslation: string
  essence: string
  speaker: string
  /** Deity context, if any (e.g. "Krishna", "Vishnu"). Optional. */
  deity?: string
  tags: string[]
  // ── V2 enrichment (optional — older verse files may omit these) ──
  /** One-sentence "what this verse is saying" — easy reading. */
  simpleMeaning?: string
  /** One-line takeaway, the practical insight a reader can carry. */
  simpleInsight?: string
  /** 2–3 sentence detailed context: who is speaking to whom, why, what's at stake. */
  detailedMeaning?: string
  /** A modern scenario where this verse lands — bridges 2,500 years for a reader. */
  modernRelevance?: string
  /** Word-by-word Sanskrit gloss, useful for study. */
  translationLiteral?: string
  /** Category: "philosophical", "narrative", "declaration", etc. Used for structuring. */
  verseType?: string
  // ── V3 enrichment (optional — full pipeline data) ──
  /** Sharper analytical one-liner, distinct from simpleInsight. */
  insight?: string
  /** Short shareable phrasings: card / widget / notification / lockscreen. */
  quoteVariants?: { format: string; text: string }[]
  /** Concepts a reader should know to fully absorb this verse (e.g. Karma, Dharma). */
  requisiteConcepts?: string[]
  /** "philosophical" | "narrative" | "declaration" | ... */
  category?: string
  /** Emotional register of the verse: "grounding", "urgent", "consoling", ... */
  tone?: string
  /** Who this verse most speaks to: "students", "professionals", ... */
  targetAudience?: string[]
  /** Internal knowledge-graph node (e.g. "vairagya"). */
  nodeId?: string
  /** Knowledge-graph path (e.g. "action"). */
  nodePath?: string
  /** "surface" | "mid" | "deep" — how esoteric the verse is. */
  depth?: string
}

export type Chapter = {
  number: number
  enName: string
  enTitle: string
  hiName: string
  hiTitle: string
  totalVerses: number
  processedVerses: number
  verses: number[]
}

export type IndexEntry = {
  chapter: number
  verse: number
  order: number
  speaker: string
  essence: string
  snippet: string
  tags: string[]
}

export type TopicSummary = {
  slug: string
  label: string
  verseCount: number
}

export type Topic = TopicSummary & {
  verses: { chapter: number; verse: number }[]
}

// ── Loaders ──────────────────────────────────────────────────────────────────

const chapters = chaptersJson as Chapter[]
const indexEntries = (indexJson as IndexEntry[]).map((e) => ({
  ...e,
  snippet: normaliseDevanagari(e.snippet),
}))
const topicSummaries = topicsJson as TopicSummary[]

export const getAllChapters = (): Chapter[] => chapters

export const getChapter = (number: number): Chapter | undefined =>
  chapters.find((c) => c.number === number)

export const getAllVerseRefs = (): Array<{ chapter: number; verse: number }> =>
  indexEntries.map((e) => ({ chapter: e.chapter, verse: e.verse }))

/**
 * Fix encoding faults in the generated verse JSON at load time (prebuild regenerates
 * src/content/gita/verses, so the files themselves are not edited). Returns a copy.
 */
const normaliseVerse = (v: Verse): Verse => ({
  ...v,
  sanskrit: normaliseDevanagari(v.sanskrit),
  hindiTranslation: normaliseDevanagari(v.hindiTranslation),
  ...(v.translationLiteral !== undefined && { translationLiteral: normaliseDevanagari(v.translationLiteral) }),
})

export const getVerse = async (chapter: number, verse: number): Promise<Verse | null> => {
  try {
    const data = await import(`@/content/gita/verses/${chapter}-${verse}.json`)
    return normaliseVerse(data.default as Verse)
  } catch {
    return null
  }
}

export const getChapterVerses = async (chapter: number): Promise<Verse[]> => {
  const ch = getChapter(chapter)
  if (!ch) return []
  const verses: Verse[] = []
  for (const v of ch.verses) {
    const verse = await getVerse(chapter, v)
    if (verse) verses.push(verse)
  }
  return verses
}

export const getAllTopics = (): TopicSummary[] => topicSummaries

const topicSlugSet = new Set(topicSummaries.map((t) => t.slug))

/** True when a /gita/topic/<slug> hub page exists for this tag. */
export const hasTopic = (slug: string): boolean => topicSlugSet.has(slug)

const topicLabelMap = new Map(topicSummaries.map((t) => [t.slug, t.label]))

/** Display name for a tag slug ("karma-yoga" → "Karma Yoga"). */
export const topicLabel = (slug: string): string =>
  (topicLabelMap.get(slug) ?? slug.replace(/-/g, ' '))
    .split(' ')
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ')

const topicNamesHi = topicNamesHiJson as Record<string, string>

/** Hindi display name for a tag slug ("karma-yoga" → "कर्म योग"); falls back to topicLabel. */
export const hindiTagName = (slug: string): string => topicNamesHi[slug] ?? topicLabel(slug)

// Retired topic URLs (tags without a hub) are 308-redirected by
// src/middleware.ts using src/content/gita/topic-redirects.json, which
// scripts/build-topic-redirects.mjs generates at prebuild.

export const getTopic = async (slug: string): Promise<Topic | null> => {
  try {
    const data = await import(`@/content/gita/topics/${slug}.json`)
    return data.default as Topic
  } catch {
    return null
  }
}

export const getTopicVerses = async (slug: string, limit = 50): Promise<Verse[]> => {
  const topic = await getTopic(slug)
  if (!topic) return []
  const verses: Verse[] = []
  for (const ref of topic.verses.slice(0, limit)) {
    const v = await getVerse(ref.chapter, ref.verse)
    if (v) verses.push(v)
  }
  return verses
}

// ── Navigation helpers ───────────────────────────────────────────────────────

/** Get prev/next verse refs for a given verse. Wraps across chapters. */
export const getVerseNeighbors = (
  chapter: number,
  verse: number,
): {
  prev: IndexEntry | null
  next: IndexEntry | null
} => {
  const sorted = [...indexEntries].sort((a, b) => a.order - b.order)
  const idx = sorted.findIndex((e) => e.chapter === chapter && e.verse === verse)
  if (idx === -1) return { prev: null, next: null }
  const prev = idx > 0 ? sorted[idx - 1] : null
  const next = idx < sorted.length - 1 ? sorted[idx + 1] : null
  return {
    prev,
    next,
  }
}

/**
 * Related verses — tag overlap weighted higher than chapter proximity, but
 * deliberately picks a mix so the page links *across* the Gita rather than
 * to its immediate neighbours (which are already linked via prev/next).
 *
 * Returns up to `limit` entries: at most 2 from the same chapter, the rest
 * from other chapters. This spreads internal PageRank to thin verse pages.
 */
export const getRelatedVerses = (
  chapter: number,
  verse: number,
  tags: string[],
  limit = 6,
): IndexEntry[] => {
  const target = `${chapter}-${verse}`
  const tagSet = new Set(tags)

  const scored = indexEntries
    .filter((e) => `${e.chapter}-${e.verse}` !== target)
    .map((e) => {
      const overlap = e.tags.filter((t) => tagSet.has(t)).length
      // Heavier weight on tag overlap; small bonus for same chapter so we
      // still surface intra-chapter relations, but don't dominate the list.
      const sameChapter = e.chapter === chapter ? 1 : 0
      return { entry: e, score: overlap * 10 + sameChapter, sameChapter }
    })
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score)

  // Quota: at most 2 same-chapter, rest cross-chapter — improves topical link
  // diversity, which helps thin pages get discovered through related-verse
  // crawls instead of relying only on the sitemap.
  const out: IndexEntry[] = []
  let sameChapterCount = 0
  const sameChapterCap = 2
  for (const x of scored) {
    if (x.sameChapter) {
      if (sameChapterCount >= sameChapterCap) continue
      sameChapterCount++
    }
    out.push(x.entry)
    if (out.length >= limit) break
  }
  return out
}

/**
 * Topical bridges — for a verse with tags, find the top-level topic hubs
 * (already-published /gita/topic/[slug] pages) it belongs to. This lets the
 * verse page link "up" into hub pages, which Google crawls more often and
 * which already have authority.
 */
/**
 * Resolve a free-form concept name (e.g. "Nishkama", "Karma") to a published
 * topic hub, if one exists. Used to turn requisiteConcepts into internal links.
 */
export const findTopicForConcept = (concept: string): TopicSummary | null => {
  const slug = concept.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '')
  return topicSummaries.find((t) => t.slug === slug) ?? null
}

export const getTopicBridgesForVerse = (tags: string[], limit = 3): TopicSummary[] => {
  const tagSet = new Set(tags)
  const bridges = topicSummaries
    .filter((t) => tagSet.has(t.slug))
    .sort((a, b) => b.verseCount - a.verseCount)
  return bridges.slice(0, limit)
}

// ── Hindi commentary, chapter gist, joint translations ──────────────────────

export type HindiCommentary = {
  chapter: number
  verse: number
  /** One line: what the verse says. */
  saar: string
  /** भावार्थ: the meaning in plain Hindi. */
  bhavarth: string
  /** शब्दार्थ: word and its meaning, in shloka order. */
  shabdarth: { w: string; m: string }[]
  /** संदर्भ: who is speaking, why, what is at stake. */
  sandarbh: string
  /** आज के जीवन में: a present day scene where the verse lands. */
  aaj: string
  /** Other verses of this chapter whose meaning is given together with this one. */
  jointWith?: number[]
  source?: string
  reviewed?: boolean
}

/** Hindi commentary for a verse (src/content/gita/hi-commentary/{ch}-{vs}.json), or null. */
export const getHindiCommentary = async (chapter: number, verse: number): Promise<HindiCommentary | null> => {
  try {
    const data = await import(`@/content/gita/hi-commentary/${chapter}-${verse}.json`)
    const hc = data.default as HindiCommentary
    return hc && hc.bhavarth ? hc : null
  } catch {
    return null
  }
}

/** Hindi commentary for every verse of a chapter that has one, keyed by verse number. */
export const getChapterHindiCommentary = async (chapter: number): Promise<Map<number, HindiCommentary>> => {
  const out = new Map<number, HindiCommentary>()
  for (const v of getChapter(chapter)?.verses ?? []) {
    const hc = await getHindiCommentary(chapter, v)
    if (hc) out.set(v, hc)
  }
  return out
}

export type ChapterGist = {
  chapter: number
  hi: { line: string; saar: string }
  en: { line: string; saar: string }
  famous: { verse: number }[]
}

const chapterGists = chapterGistJson as ChapterGist[]

/** One-line and two-sentence summary of a chapter in both languages, plus its 3 famous verses. */
export const getChapterGist = (chapter: number): ChapterGist | null =>
  chapterGists.find((g) => g.chapter === chapter) ?? null

const SPEAKER_HI: Record<string, string> = {
  krishna: 'कृष्ण',
  arjuna: 'अर्जुन',
  sanjaya: 'संजय',
  dhritarashtra: 'धृतराष्ट्र',
  duryodhana: 'दुर्योधन',
}

/** Speaker name in Hindi ("Krishna" → "कृष्ण"); empty string when unknown. */
export const speakerHi = (speaker: string | undefined): string =>
  SPEAKER_HI[(speaker || '').trim().toLowerCase()] ?? ''

/** A real Hindi translation: at least 20 Devanagari letters (a few corpus rows are stubs; 18.2 is just "॥"). */
const isRealHindi = (hindi: string | undefined): boolean => (hindi || '').replace(/[^\u0900-\u097F]/g, '').length >= 20

/** The verse has a real Hindi translation (not a stub). Use this, not a local check. */
export const hasHindiTranslation = (v: Pick<Verse, 'hindiTranslation'>): boolean => isRealHindi(v.hindiTranslation)

/** Whitespace-free Hindi translation, or '' when it is a stub. */
const jointKey = (hindi: string | undefined): string => {
  const k = (hindi || '').replace(/\s+/g, '')
  return isRealHindi(k) ? k : ''
}

/**
 * Verses (of the same chapter) whose meaning is given together with this one, in order and
 * including `verse` itself; [verse] when it stands alone. Uses the Hindi commentary's
 * jointWith when present, otherwise neighbouring verses with an identical Hindi translation.
 */
export const jointGroup = async (chapter: number, verse: number): Promise<number[]> => {
  const hc = await getHindiCommentary(chapter, verse)
  if (hc?.jointWith?.length) {
    return Array.from(new Set([verse, ...hc.jointWith])).sort((a, b) => a - b)
  }
  const self = await getVerse(chapter, verse)
  const key = jointKey(self?.hindiTranslation)
  if (!key) return [verse]
  const group = [verse]
  for (let n = verse - 1; n >= 1; n--) {
    const o = await getVerse(chapter, n)
    if (!o || jointKey(o.hindiTranslation) !== key) break
    group.unshift(n)
  }
  for (let n = verse + 1; ; n++) {
    const o = await getVerse(chapter, n)
    if (!o || jointKey(o.hindiTranslation) !== key) break
    group.push(n)
  }
  return group
}

/** jointGroup for every verse of a chapter that shares its meaning with others. */
export const getChapterJointGroups = async (chapter: number): Promise<Map<number, number[]>> => {
  const out = new Map<number, number[]>()
  for (const v of getChapter(chapter)?.verses ?? []) {
    const g = await jointGroup(chapter, v)
    if (g.length > 1) out.set(v, g)
  }
  return out
}

/** "3.1 और 3.2", "1.4, 1.5 और 1.6" */
export const jointRefsHi = (chapter: number, group: number[]): string => {
  const refs = group.map((n) => `${chapter}.${n}`)
  return refs.length > 1 ? `${refs.slice(0, -1).join(', ')} और ${refs[refs.length - 1]}` : refs[0] ?? ''
}

/**
 * Short Hindi line for a verse in lists: the commentary's saar, else the Hindi translation
 * trimmed to whole words, else the first pada of the shloka.
 */
export const hindiVerseLine = (v: Verse, hc: HindiCommentary | null | undefined, max = 110): string => {
  if (hc?.saar) return hc.saar
  const hindi = (v.hindiTranslation || '').replace(/\s+/g, ' ').trim()
  if (jointKey(hindi)) {
    if (hindi.length <= max) return hindi
    const cut = hindi.slice(0, max)
    const sp = cut.lastIndexOf(' ')
    return `${(sp > 40 ? cut.slice(0, sp) : cut).replace(/[,;:।]$/, '')}…`
  }
  return splitSpeaker(v.sanskrit).text.split(/[।॥]/)[0]?.trim() ?? ''
}

/** One Hindi line for a verse by reference (next-verse cards, related verses). */
export const hindiTeaser = async (chapter: number, verse: number, max = 90): Promise<string> => {
  const v = await getVerse(chapter, verse)
  return v ? hindiVerseLine(v, await getHindiCommentary(chapter, verse), max) : ''
}

// ── Chapter imagery ──────────────────────────────────────────────────────────

/**
 * Thematic mapping of each chapter to a Krishna/Arjuna illustration in /public/assets.
 * Drives chapter cards on /gita and hero art on /gita/chapter/[N].
 */
const CHAPTER_IMAGE: Record<number, { src: string; alt: string }> = {
  1:  { src: '/assets/chapter1.webp',  alt: "Arjuna's despair on the battlefield of Kurukshetra" },
  2:  { src: '/assets/chapter2.webp',  alt: 'Krishna teaching the Sankhya — the eternal nature of the self' },
  3:  { src: '/assets/chapter3.webp',  alt: 'Krishna guiding Arjuna toward selfless action — Karma Yoga' },
  4:  { src: '/assets/chapter4.webp',  alt: 'Krishna on the lineage of yoga and the wisdom of action' },
  5:  { src: '/assets/chapter5.webp',  alt: 'Krishna on action and renunciation as one path' },
  6:  { src: '/assets/chapter6.webp',  alt: 'Krishna on the inward path of meditation — Dhyana Yoga' },
  7:  { src: '/assets/chapter7.webp',  alt: 'Krishna revealing knowledge and wisdom — Jnana Vijnana Yoga' },
  8:  { src: '/assets/chapter8.webp',  alt: 'Krishna on the imperishable Brahman and what lies beyond' },
  9:  { src: '/assets/chapter9.webp',  alt: 'Krishna sharing the royal knowledge and royal secret' },
  10: { src: '/assets/chapter10.webp', alt: 'Krishna describing his divine glories — Vibhuti Yoga' },
  11: { src: '/assets/chapter11.webp', alt: 'The Vishwarupa — Krishna\'s cosmic universal form' },
  12: { src: '/assets/chapter12.webp', alt: 'Arjuna asking Krishna about the path of devotion — Bhakti Yoga' },
  13: { src: '/assets/chapter13.webp', alt: 'Krishna on the field and the knower of the field' },
  14: { src: '/assets/chapter14.webp', alt: 'Krishna on the three modes of nature — the Gunas' },
  15: { src: '/assets/chapter15.webp', alt: 'Krishna as the Supreme Person — Purushottama Yoga' },
  16: { src: '/assets/chapter16.webp', alt: 'Krishna on divine and demoniac qualities — the two natures' },
  17: { src: '/assets/chapter17.webp', alt: 'Krishna on the three kinds of faith — Shraddha' },
  18: { src: '/assets/chapter18.webp', alt: 'Krishna and Arjuna — the final teaching and complete surrender' },
}

export const chapterImage = (n: number): { src: string; alt: string } =>
  CHAPTER_IMAGE[n] ?? { src: '/assets/gita.webp', alt: 'Bhagavad Gita — Krishna and Arjuna' }

// ── Hand-crafted intros (overrides for templated copy) ──────────────────────

/**
 * For top-tier topics we write evocative one-paragraph intros by hand.
 * Falls back to a templated line for everything else.
 */
const TOPIC_INTRO_EN: Record<string, string> = {
  karma:
    "What you do, you become. Karma is the Gita's word for action — and its central question is whether action enslaves you or sets you free. These are the verses where Krishna answers.",
  dharma:
    "Dharma is what holds the world together — your role, your duty, the path that is yours to walk. The Gita doesn't hand dharma to Arjuna. It helps him recognise his own.",
  bhakti:
    "Devotion is not something you feel. It is something you live — every act, every breath, offered. These are the verses where the Gita teaches the path of remembering.",
  vairagya:
    "Detachment is not coldness. It is the steadiness that lets you act fully and let go cleanly. Vairagya is the Gita's medicine for a mind tossed by gain and loss.",
  krishna:
    "Wherever the speaker is named, it is here. Verses where Krishna himself takes the voice — revealing, instructing, declaring.",
  arjuna:
    "Arjuna's questions are humanity's questions. Doubt, despair, confusion. The Gita opens with him collapsing on the field. These are the verses where he speaks.",
  manas:
    "The mind is harder to subdue than the wind. Manas is the seat of restless thought — and the Gita's most practical teaching is how to steady it.",
  buddhi:
    "Buddhi is intelligence — not cleverness, but discernment. The faculty that sees what is real beneath what is changing. These verses speak to it directly.",
  kurukshetra:
    "The field of duty. The battlefield where the Gita is spoken. These are the verses that ground the entire conversation in the place it was held.",
  brahman:
    "The unchanging substrate of all that changes. Brahman is the Gita's word for ultimate reality — that which is, before anything appears.",
  nishkama:
    "Action without craving for its fruit. Nishkama karma is the Gita's hardest teaching and its most freeing — the verses where Krishna shows the way.",
  battlefield:
    "Verses set on Kurukshetra. The conch shells, the armies, the silence before the first arrow. The Gita lives in this place.",
  sanjaya:
    "Sanjaya is the witness. Through him, the blind king Dhritarashtra hears the conversation he could not see. These are the verses he reports.",
  dhritarashtra:
    "The blind king who asks. Dhritarashtra's question opens the Gita — and his fear shapes everything that follows.",
  ahankara:
    "Ahaṅkāra is the I-maker — the mechanism by which the infinite self mistakes itself for a limited, named, positioned person. The Gita doesn't condemn the ego. It diagnoses it as the root misidentification and points beyond it.",
  maya:
    "Māyā is not illusion in the sense that the world is fake. It is the power that makes the real appear as something other than it is. The Gita calls it divine, composed of the three gunas, and almost impossible to cross — except by surrender.",
  moksha:
    "Moksha is the Gita's word for liberation — not escape from the world, but freedom within it. It is what remains when the misidentification falls away. These are the verses where Krishna names what the entire teaching is ultimately for.",
  atman:
    "The ātman is what you actually are, before any label. Not the body, not the mind, not the roles. The part that watches the changing while remaining unchanged. The Gita's first move — and its last — is always toward this.",
  kama:
    "Kāma is desire in the deepest sense: not preference, but the pull that drags the senses toward objects and starts the cascade the Gita warns against. These are the verses where Krishna traces what kāma does to a human life.",
  krodha:
    "From desire comes frustration. From frustration comes krodha — the anger that clouds the intellect and makes clear action impossible. The Gita's teaching on anger is almost clinical: understand its origin, and the grip loosens.",
  viveka:
    "Viveka is discernment — the capacity to distinguish the real from the unreal, the permanent from the transient, ātman from non-ātman. Without it, every other practice is blind. These are the verses where the Gita trains that faculty.",
  tapas:
    "Tapas is austerity — not punishment, but the voluntary friction that purifies. The Gita names three kinds: of body, speech, and mind. And it describes the one kind of tapas that destroys the practitioner rather than refining them.",
  dhyana:
    "Dhyāna is meditation — not as technique but as state. The Gita is precise: what the posture should be, what the mind should do, and what the signs of progress look like. It is simultaneously the hardest practice and the most necessary.",
  shraddha:
    "Shraddha is faith — not belief in a creed, but the orientation of trust that shapes everything a person does. The Gita says it plainly: you are made of your shraddha. Whatever you trust, you become.",
  samatva:
    "Samatva is equanimity — not indifference, but equal-mindedness toward pleasure and pain, gain and loss, praise and blame. The Gita calls it yoga. This steadiness is what practice is actually building toward.",
  yajna:
    "Yajna is sacrifice — the act of offering that turns action into something larger than its immediate purpose. The Gita expands it far beyond ritual: the sacrifice of knowledge, the sacrifice of breath, the sacrifice of attachment to results.",
  prakriti:
    "Prakriti is the entirety of manifest nature — everything that arises, changes, and passes. The Gita teaches that all you see, feel, and think emerges from prakriti. The purusha, the conscious witness, is distinct from it — and recognising that distinction is the beginning of freedom.",
}

const TOPIC_INTRO_HI: Record<string, string> = {
  karma:
    "जो आप करते हैं, वही आप बनते हैं। कर्म गीता का केंद्रीय प्रश्न है — क्या कर्म बंधन है या मुक्ति? ये वे श्लोक हैं जहाँ कृष्ण इसका उत्तर देते हैं।",
  dharma:
    "धर्म वह है जो संसार को धारण करता है — आपकी भूमिका, आपका कर्तव्य, आपका मार्ग। गीता अर्जुन को धर्म थमाती नहीं — उसे पहचानने में मदद करती है।",
  bhakti:
    "भक्ति अनुभव नहीं — जीवन है। हर कर्म, हर साँस, समर्पित। ये वे श्लोक हैं जहाँ गीता स्मरण का मार्ग सिखाती है।",
  vairagya:
    "वैराग्य उदासीनता नहीं — स्थिरता है। पूरी तरह कर्म करना और शांत हृदय से छोड़ देना। यही गीता की औषधि है।",
  krishna: "जहाँ वक्ता का नाम लिया गया है, वे श्लोक यहाँ हैं — जहाँ कृष्ण स्वयं बोलते हैं।",
  arjuna: "अर्जुन के प्रश्न हम सबके प्रश्न हैं। संशय, विषाद, उलझन। ये वे श्लोक हैं जहाँ अर्जुन बोलते हैं।",
  manas:
    "मन को वश में करना वायु से भी कठिन है। मनस् चंचल विचार का स्थान है — और गीता की सबसे व्यावहारिक शिक्षा है इसे स्थिर करना।",
  buddhi:
    "बुद्धि चतुराई नहीं — विवेक है। जो बदलते हुए के पीछे अपरिवर्तनीय को देखती है। ये श्लोक उसी से बात करते हैं।",
  kurukshetra:
    "कर्तव्य का क्षेत्र। वह भूमि जहाँ गीता कही गई। ये वे श्लोक हैं जो पूरे संवाद को उसके स्थान में बाँधते हैं।",
  brahman: "अपरिवर्तनीय का अपरिवर्तनीय। ब्रह्म गीता का अंतिम सत्य है — जो किसी प्रकट होने से पहले है।",
  nishkama: "फल की कामना के बिना कर्म। निष्काम कर्म गीता की सबसे कठिन और सबसे मुक्त शिक्षा है।",
  battlefield: "कुरुक्षेत्र में स्थापित श्लोक। शंख, सेनाएँ, और प्रथम बाण से पहले की चुप्पी।",
  sanjaya: "संजय साक्षी हैं। उन्हीं के माध्यम से अंधे राजा धृतराष्ट्र वह संवाद सुनते हैं जो वे देख नहीं सके।",
  dhritarashtra: "अंधे राजा का प्रश्न गीता खोलता है — और उनका भय उसे आकार देता है।",
  ahankara:
    "अहंकार वह 'मैं-निर्माता' है — जिससे असीम आत्मा एक सीमित, नामधारी व्यक्ति होने की भूल करती है। गीता अहंकार की निंदा नहीं करती — वह उसे मूल भ्रांति के रूप में पहचानती है और उससे परे इशारा करती है।",
  maya:
    "माया का अर्थ यह नहीं कि संसार झूठा है। यह वह शक्ति है जो सत्य को उससे भिन्न दिखाती है जैसा वह है। गीता इसे दैवी, तीन गुणों से बनी, और पार करने में अत्यंत कठिन बताती है — केवल शरण से पार होती है।",
  moksha:
    "मोक्ष गीता का शब्द है मुक्ति के लिए — संसार से पलायन नहीं, उसमें स्वतंत्रता। जब भ्रांति मिटती है, जो शेष रहता है वही मोक्ष है। ये वे श्लोक हैं जहाँ कृष्ण उस लक्ष्य का नाम लेते हैं जिसके लिए सारी शिक्षा है।",
  atman:
    "आत्मा वह है जो आप वास्तव में हैं — किसी नाम, शरीर या भूमिका से पहले। जो बदलते को देखती है, स्वयं अपरिवर्तित रहकर। गीता का पहला क़दम और अंतिम क़दम — दोनों इसी की ओर।",
  kama:
    "काम केवल इच्छा नहीं — वह खिंचाव है जो इन्द्रियों को विषयों की ओर ले जाता है और उस पूरी शृंखला को शुरू करता है जिसके विरुद्ध गीता चेतावनी देती है। ये वे श्लोक हैं जहाँ कृष्ण दिखाते हैं कि काम एक जीवन के साथ क्या करता है।",
  krodha:
    "इच्छा से निराशा, निराशा से क्रोध — वह क्रोध जो बुद्धि को धुंधला करता है और स्पष्ट कर्म को असंभव बनाता है। गीता का क्रोध पर उपदेश लगभग वैज्ञानिक है: उसके मूल को समझो, और पकड़ ढीली होती है।",
  viveka:
    "विवेक वह भेदबुद्धि है — सत्य को असत्य से, नित्य को अनित्य से, आत्मा को अनात्मा से पहचानने की क्षमता। इसके बिना सभी साधनाएँ अंधी हैं। ये वे श्लोक हैं जहाँ गीता इस क्षमता को प्रशिक्षित करती है।",
  tapas:
    "तपस् साधना है — दंड नहीं, बल्कि वह स्वैच्छिक अनुशासन जो परिष्कृत करता है। गीता तीन प्रकार बताती है: शरीर का, वाणी का, मन का। और वह तपस् भी जो साधक को परिष्कृत नहीं — नष्ट करता है।",
  dhyana:
    "ध्यान केवल एक विधि नहीं — एक अवस्था है। गीता इस पर सटीक है: आसन कैसा हो, मन क्या करे, सफलता के लक्षण क्या हैं। और यह सबसे कठिन साधना क्यों है और सबसे आवश्यक भी।",
  shraddha:
    "श्रद्धा विश्वास है — किसी मत का नहीं, बल्कि वह विश्वास जो व्यक्ति के हर कर्म को आकार देता है। गीता सीधे कहती है: आप अपनी श्रद्धा से बने हैं। जो आप पर विश्वास करते हैं, वैसे ही बन जाते हैं।",
  samatva:
    "समत्व वह समभाव है — उदासीनता नहीं, बल्कि सुख और दुःख, लाभ और हानि, प्रशंसा और निंदा के प्रति एक-सी स्थिरता। गीता इसे योग कहती है। यही स्थिरता साधना का असली गंतव्य है।",
  yajna:
    "यज्ञ समर्पण का कर्म है — वह अर्पण जो किसी क्रिया को उसके तात्कालिक उद्देश्य से परे ले जाता है। गीता इसे अनुष्ठान से बहुत आगे ले जाती है: ज्ञान-यज्ञ, प्राण-यज्ञ, फल की कामना का समर्पण।",
  prakriti:
    "प्रकृति वह समस्त प्रकट सत्ता है — जो कुछ भी उठता, बदलता और मिटता है। गीता सिखाती है कि आप जो देखते, अनुभव करते और सोचते हैं वह सब प्रकृति से उठता है। और पुरुष — चेतन साक्षी — उससे अलग है। यही पहचान मुक्ति का आरम्भ है।",
}

export const topicIntro = (slug: string, locale: 'en' | 'hi' = 'en'): string | null =>
  (locale === 'hi' ? TOPIC_INTRO_HI : TOPIC_INTRO_EN)[slug] ?? null

/**
 * Per-chapter evocative lede. Falls back to chapter.enTitle if absent.
 */
const CHAPTER_LEDE_EN: Record<number, string> = {
  1: "Two armies face each other on Kurukshetra. Arjuna sees his own kin across the field, and his bow falls. The Gita begins with a man unable to act.",
  2: "Krishna begins the real teaching. The eternal soul, the steady mind, action without attachment. The chapter that holds the Gita's most quoted verse: 2.47.",
  3: "You must act. That isn't a choice. The question Karma yoga answers is how to act without becoming enslaved to what the action produces.",
  4: "Knowledge as a sacrifice. Action as offering. Krishna names his own incarnations and the lineage of yoga that came before.",
  5: "Action and renunciation are not two paths. They are one. The yogi acts in the world while remaining unshaken by it.",
  6: "Meditation as the slow work of steadying the mind. The seat, the breath, the gradual narrowing of attention until only the self remains.",
  7: "Knowledge of the divine comes in two forms: the manifest and the unmanifest. Why few seek, fewer find, and rarer still understand.",
  8: "What happens at the moment of death. The imperishable Brahman. The path of light and the path of smoke.",
  9: "The royal knowledge, the king of secrets. Krishna names his presence in everything that exists, and the simple offering that reaches him.",
  10: "The divine glories. Wherever you find excellence, strength, beauty, wisdom, Krishna is its seed. A chapter to read slowly and look around.",
  11: "Arjuna asks to see. Krishna shows him. The universal form: terrifying, vast, the cosmos with its mouths open. The Gita's most overwhelming chapter.",
  12: "The path of devotion. Of all paths, Krishna says, this one is dearest to him, and most accessible to those who love.",
  13: "The field and the knower of the field. The body, the world, and the awareness that watches both. Where the inquiry into self begins.",
  14: "The three modes of nature: sattva, rajas, tamas. Everything that arises is some weave of these three. The yogi's task is to see them at work.",
  15: "The world as an upside-down tree, rooted above and branching below. Cut it with the axe of detachment, says Krishna. Find the root.",
  16: "Two natures, not as cosmic factions but as tendencies inside every person. The chapter is a mirror, and not always a comfortable one.",
  17: "Three kinds of faith. Three kinds of food. Three kinds of sacrifice and giving. The Gita on what your daily choices reveal about you.",
  18: "The final chapter. Renunciation, action, knowledge, devotion, woven together into a single teaching. Arjuna at last says: I will do as you say.",
}

const CHAPTER_LEDE_HI: Record<number, string> = {
  1: "कुरुक्षेत्र में दो सेनाएँ आमने-सामने। अर्जुन अपनों को देखकर धनुष गिरा देते हैं। गीता एक न-कर सकने वाले मनुष्य से शुरू होती है।",
  2: "वास्तविक उपदेश यहीं से। अविनाशी आत्मा, स्थिर बुद्धि, फल की कामना के बिना कर्म। 2.47 इसी अध्याय में है।",
  3: "कर्म करना ही पड़ेगा। यह चुनाव नहीं है। प्रश्न यह है कि उसमें बँधे बिना कैसे करें। कर्म योग का उत्तर यही है।",
  4: "ज्ञान यज्ञ। कर्म समर्पण। कृष्ण अपने अवतारों और योग की परंपरा का स्मरण कराते हैं।",
  5: "कर्म और संन्यास दो मार्ग नहीं, एक हैं। योगी संसार में कर्म करता है, अडिग रहकर।",
  6: "ध्यान: मन को धीरे-धीरे स्थिर करने का अभ्यास। आसन, श्वास, और अंत में केवल आत्मा।",
  7: "ईश्वर के दो रूप: व्यक्त और अव्यक्त। बिरले खोजते हैं, और भी बिरले समझते हैं।",
  8: "मृत्यु के क्षण में क्या होता है। अक्षर ब्रह्म। प्रकाश का मार्ग, धूम का मार्ग।",
  9: "राजविद्या, सर्वोच्च रहस्य। हर वस्तु में कृष्ण की उपस्थिति। और प्रेम से किया गया छोटा सा अर्पण।",
  10: "विभूतियाँ। जहाँ भी उत्कृष्टता है, बल, सौंदर्य, ज्ञान, कृष्ण उसका बीज हैं।",
  11: "अर्जुन देखना चाहते हैं। कृष्ण दिखाते हैं। विश्वरूप: विराट, भयावह, मुख खोले ब्रह्मांड।",
  12: "भक्ति का मार्ग। कृष्ण कहते हैं: सबसे प्रिय, सबसे सुगम।",
  13: "क्षेत्र और क्षेत्रज्ञ। शरीर, संसार, और दोनों को देखती चेतना। आत्म-विचार यहीं से।",
  14: "प्रकृति के तीन गुण: सत्त्व, रजस्, तमस्। हर उत्पन्न होने वाली वस्तु इन्हीं से बुनी।",
  15: "संसार उल्टा वृक्ष, मूल ऊपर, शाखाएँ नीचे। वैराग्य की कुल्हाड़ी से काटो, मूल खोजो।",
  16: "दो प्रकृतियाँ, दैवी और आसुरी। ये दूर के पात्र नहीं, हर मनुष्य के भीतर की प्रवृत्तियाँ हैं।",
  17: "तीन प्रकार की श्रद्धा। तीन प्रकार का अन्न, यज्ञ, दान। आपकी रोज़मर्रा की पसंद आपके बारे में क्या कहती है।",
  18: "अंतिम अध्याय। संन्यास, कर्म, ज्ञान, भक्ति, सब एक सूत्र में बँधे। अर्जुन अंत में कहते हैं: जैसा आप कहते हैं, वैसा करूँगा।",
}

export const chapterLede = (n: number, locale: 'en' | 'hi' = 'en'): string | null =>
  (locale === 'hi' ? CHAPTER_LEDE_HI : CHAPTER_LEDE_EN)[n] ?? null

// ── Audio manifest ──────────────────────────────────────────────────────────

export type WordMeaning = { word: string; meaning: string }
export type AudioTimestamp = { text: string; start: number; end: number; meanings: WordMeaning[] }

export type VerseAudio = {
  /** Relative path from /public, e.g. "gita/bg_02_047.mp3" */
  audio: string
  timestamps: AudioTimestamp[]
}

let _audioManifest: Record<string, VerseAudio> | null = null

function getAudioManifest(): Record<string, VerseAudio> {
  if (_audioManifest) return _audioManifest
  try {
    const p = path.join(process.cwd(), 'public/audio/gita/manifest.json')
    _audioManifest = JSON.parse(fs.readFileSync(p, 'utf-8'))
    return _audioManifest!
  } catch {
    _audioManifest = {}
    return _audioManifest
  }
}

export function getVerseAudio(chapter: number, verse: number): VerseAudio | null {
  const manifest = getAudioManifest()
  const entry = manifest[`${chapter}:${verse}`]
  if (!entry?.timestamps?.length) return null
  return { audio: entry.audio, timestamps: entry.timestamps }
}

// ── URL helpers ──────────────────────────────────────────────────────────────

// Defined in lib/gitaUrls.ts (client-safe); re-exported so server pages keep one import.
export { verseUrl, chapterUrl, topicUrl, readModeUrl, verseAudioUrl } from '@/lib/gitaUrls'
