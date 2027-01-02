import type { Metadata } from 'next'
import { getAllChapters, chapterUrl } from '@/lib/gita'
import BlogTracker from '@/components/BlogTracker'
import GitaHub from '@/components/gita/hub/GitaHub'

export const metadata: Metadata = {
  title: 'भगवद गीता के 700 श्लोक हिंदी में — अर्थ सहित, 18 अध्याय',
  description:
    'सम्पूर्ण भगवद् गीता हिन्दी में पढ़ें: संस्कृत श्लोक, शब्द-अर्थ और भावार्थ सहित। 18 अध्याय, 700 श्लोक, सरल हिन्दी में। यहीं ऑनलाइन पढ़ें या मुफ़्त PDF डाउनलोड करें।',
  alternates: {
    canonical: 'https://wisdomquotes.in/hi/gita',
    languages: {
      'en': 'https://wisdomquotes.in/gita',
      'en-IN': 'https://wisdomquotes.in/gita',
      'hi': 'https://wisdomquotes.in/hi/gita',
      'hi-IN': 'https://wisdomquotes.in/hi/gita',
      'x-default': 'https://wisdomquotes.in/gita',
    },
  },
  openGraph: {
    title: 'भगवद् गीता — 700 श्लोक हिन्दी अर्थ सहित | सभी 18 अध्याय',
    description: 'सम्पूर्ण भगवद् गीता हिन्दी में: संस्कृत श्लोक, शब्द-अर्थ और भावार्थ। 18 अध्याय, 700 श्लोक। ऑनलाइन पढ़ें या PDF डाउनलोड करें।',
    url: 'https://wisdomquotes.in/hi/gita',
    type: 'website',
    siteName: 'Wisdom',
    locale: 'hi_IN',
    alternateLocale: ['en_IN'],
    images: ['/og-image.webp'],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'भगवद् गीता — 700 श्लोक हिन्दी अर्थ सहित',
    description: 'सम्पूर्ण भगवद् गीता हिन्दी में: संस्कृत श्लोक, शब्द-अर्थ और भावार्थ। ऑनलाइन पढ़ें या PDF डाउनलोड करें।',
    images: ['/og-image.webp'],
  },
}

export default function GitaIndexPageHi() {
  const chapters = getAllChapters()

  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Book',
    name: 'भगवद् गीता',
    alternateName: ['Bhagavad Gita', 'श्रीमद्भगवद्गीता', 'Geeta', 'Gita'],
    inLanguage: ['sa', 'hi', 'en'],
    bookFormat: 'EBook',
    numberOfPages: 700,
    isAccessibleForFree: true,
    url: 'https://wisdomquotes.in/hi/gita',
    author: {
      '@type': 'Person',
      name: 'व्यास',
      alternateName: 'Vyasa',
    },
    character: [
      { '@type': 'Person', name: 'श्रीकृष्ण', alternateName: 'Krishna' },
      { '@type': 'Person', name: 'अर्जुन', alternateName: 'Arjuna' },
    ],
    hasPart: chapters.map((ch) => ({
      '@type': 'Chapter',
      name: `${ch.hiName} — भगवद् गीता अध्याय ${ch.number}`,
      url: `https://wisdomquotes.in${chapterUrl(ch.number, 'hi')}`,
      position: ch.number,
    })),
  }

  return (
    <main className="gita-main-wide">
      <BlogTracker pageName="gita_index_hi" />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <GitaHub lang="hi" />
    </main>
  )
}
