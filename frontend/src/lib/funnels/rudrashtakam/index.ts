/**
 * Rudrashtakam (server). Text: Tulsidas, Ramcharitmanas, Uttarkand, between dohas 107 and 108.
 * Meanings and word notes are Wisdom's own; `reviewed` in rudrashtakam.json flips once Ankur has read them.
 */
import doc from '@/content/funnels/rudrashtakam/rudrashtakam.json'
import { abs } from '@/lib/seo'
import type { Locale } from '@/lib/locale'

export type RkVerse = {
  id: string
  deva: string[]
  iast: string[]
  meaning: { en: string; hi: string }
  gloss: { w: string; r: string; en: string; hi: string }[]
  note?: { en: string; hi: string }
}

const verses = doc.verses as RkVerse[]
if (verses.length !== 9) throw new Error('rudrashtakam: rudrashtakam.json must hold 9 verses')

export const UPDATED = doc.updated
export const RK_PATH = '/rudrashtakam'
export const RK_PATH_HI = '/hi/rudrashtakam'
export const RK_TWIN = { en: RK_PATH, hi: RK_PATH_HI }
export const rkPath = (l: Locale) => (l === 'hi' ? RK_PATH_HI : RK_PATH)
export const getVerses = (): RkVerse[] => verses
export const rkCardOg = (l: Locale) => abs(`/api/quote-card/rk-1?format=post&lang=${l}&theme=paper`)
