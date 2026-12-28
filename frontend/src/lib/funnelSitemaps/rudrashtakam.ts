import type { MetadataRoute } from 'next'
import { RK_TWIN, UPDATED } from '@/lib/funnels/rudrashtakam'
import { abs } from '@/lib/seo'

/** Sitemap entries for the Rudrashtakam pages (English and Hindi twins). */
export default function entries(): MetadataRoute.Sitemap {
  const en = abs(RK_TWIN.en)
  const hi = abs(RK_TWIN.hi)
  const alternates = { languages: { en, 'en-IN': en, hi, 'hi-IN': hi, 'x-default': en } }
  return [en, hi].map((url) => ({ url, lastModified: new Date(UPDATED), changeFrequency: 'monthly' as const, priority: 0.8, alternates }))
}
