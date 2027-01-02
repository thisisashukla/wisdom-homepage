import type { Metadata } from 'next'
import { getAllChapters, chapterUrl } from '@/lib/gita'
import BlogTracker from '@/components/BlogTracker'
import GitaHub from '@/components/gita/hub/GitaHub'

export const metadata: Metadata = {
  title: 'Bhagavad Gita — All 18 Chapters, Sanskrit Verses with Hindi & English Translation',
  description:
    'Read the Bhagavad Gita online — all 700 verses across 18 chapters with Sanskrit, Hindi and English translations, organised by chapter and theme. Free, with no ads.',
  alternates: {
    canonical: 'https://wisdomquotes.in/gita',
    languages: {
      'en': 'https://wisdomquotes.in/gita',
      'en-IN': 'https://wisdomquotes.in/gita',
      'hi': 'https://wisdomquotes.in/hi/gita',
      'hi-IN': 'https://wisdomquotes.in/hi/gita',
      'x-default': 'https://wisdomquotes.in/gita',
    },
  },
  openGraph: {
    title: 'Bhagavad Gita — All 18 Chapters with Sanskrit, Hindi & English',
    description: 'Read the Bhagavad Gita online — chapter by chapter, verse by verse.',
    url: 'https://wisdomquotes.in/gita',
    type: 'website',
    siteName: 'Wisdom',
    locale: 'en_IN',
    alternateLocale: ['hi_IN'],
    images: ['/og-image.webp'],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Bhagavad Gita — All 18 Chapters with Sanskrit, Hindi & English',
    description: 'Read the Bhagavad Gita online — chapter by chapter, verse by verse.',
    images: ['/og-image.webp'],
  },
}

export default function GitaIndexPage() {
  const chapters = getAllChapters()

  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Book',
    name: 'Bhagavad Gita',
    alternateName: ['भगवद् गीता', 'Bhagavadgita', 'Geeta'],
    inLanguage: ['sa', 'en', 'hi'],
    bookFormat: 'EBook',
    numberOfPages: 700,
    hasPart: chapters.map((ch) => ({
      '@type': 'Chapter',
      name: `${ch.enName} — ${ch.enTitle}`,
      url: `https://wisdomquotes.in${chapterUrl(ch.number)}`,
    })),
  }

  return (
    <main className="gita-main-wide">
      <BlogTracker pageName="gita_index" />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />

      <GitaHub lang="en" />
    </main>
  )
}
