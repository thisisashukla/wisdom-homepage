import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import {
  getAllChapters,
  getChapter,
  getChapterVerses,
  getVerse,
  chapterImage,
  chapterLede,
  chapterUrl,
  splitSpeaker,
  verseUrl,
  getChapterGist,
} from '@/lib/gita'
// GitaAppCTA source preserved at @/components/gita/GitaAppCTA — currently swapped out
// for the Scripture AI waitlist while that product launches.
import VerseFunnelCTA from '@/components/funnel/VerseFunnelCTA'
import ChapterTop from '@/components/gita/chapter/ChapterTop'
import ChapterVerses from '@/components/gita/chapter/ChapterVerses'
import ChapterMore from '@/components/gita/chapter/ChapterMore'
import Offers from '@/components/offers/Offers'
import { chapterOffers } from '@/lib/offersServer'
import BlogTracker from '@/components/BlogTracker'
import FeedbackWidget from '@/components/FeedbackWidget'

type Params = { chapter: string }

export async function generateStaticParams() {
  return getAllChapters().map((ch) => ({ chapter: String(ch.number) }))
}

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const num = Number(params.chapter)
  const ch = getChapter(num)
  if (!ch) return { title: 'Chapter not found' }
  const title = `Bhagavad Gita Chapter ${ch.number} — ${ch.enName} (${ch.enTitle})`
  const description = `Bhagavad Gita Chapter ${ch.number}, ${ch.enName} — all ${ch.totalVerses} verses with Sanskrit, Hindi and English translation. ${ch.enTitle}.`
  return {
    title,
    description,
    alternates: {
      canonical: `https://wisdomquotes.in${chapterUrl(ch.number)}`,
      languages: {
        'en': `https://wisdomquotes.in${chapterUrl(ch.number, 'en')}`,
        'en-IN': `https://wisdomquotes.in${chapterUrl(ch.number, 'en')}`,
        'hi': `https://wisdomquotes.in${chapterUrl(ch.number, 'hi')}`,
        'hi-IN': `https://wisdomquotes.in${chapterUrl(ch.number, 'hi')}`,
        'x-default': `https://wisdomquotes.in${chapterUrl(ch.number, 'en')}`,
      },
    },
    openGraph: {
      title,
      description,
      url: `https://wisdomquotes.in${chapterUrl(ch.number)}`,
      type: 'article',
      siteName: 'Wisdom',
      locale: 'en_IN',
      alternateLocale: ['hi_IN'],
      images: [
        {
          url: `https://wisdomquotes.in${chapterImage(ch.number).src}`,
          alt: chapterImage(ch.number).alt,
        },
      ],
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description,
      images: [`https://wisdomquotes.in${chapterImage(ch.number).src}`],
    },
  }
}

export default async function ChapterPage({ params }: { params: Params }) {
  const num = Number(params.chapter)
  const ch = getChapter(num)
  if (!ch) notFound()

  const [verses, firstVerse] = await Promise.all([
    getChapterVerses(num),
    getVerse(num, 1),
  ])

  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Chapter',
    name: `${ch.enName} — ${ch.enTitle}`,
    isPartOf: {
      '@type': 'Book',
      name: 'Bhagavad Gita',
      url: 'https://wisdomquotes.in/gita',
    },
    position: ch.number,
    inLanguage: ['sa', 'en', 'hi'],
  }

  const breadcrumbLd = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Bhagavad Gita', item: 'https://wisdomquotes.in/gita' },
      {
        '@type': 'ListItem',
        position: 2,
        name: `Chapter ${ch.number}: ${ch.enName}`,
        item: `https://wisdomquotes.in${chapterUrl(ch.number)}`,
      },
    ],
  }

  const lede = chapterLede(ch.number, 'en')
  const gist = getChapterGist(ch.number)
  const famousVerses = (gist?.famous ?? []).flatMap((f) => verses.filter((v) => v.verse === f.verse))
  const famous = (gist?.famous ?? []).map((f) => f.verse).filter((n) => n !== 1)

  const rows = verses.map((v) => ({
    verse: v.verse,
    line: v.essence || v.englishTranslation,
    more: v.simpleInsight || v.simpleMeaning || undefined,
  }))

  return (
    <main className="gita-main">
      <BlogTracker pageName={`gita_chapter_${ch.number}`} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbLd) }} />

      <ChapterTop chapter={ch.number} lang="en" name={ch.enName} title={ch.enTitle} lede={lede ?? ch.enTitle} famous={famous} />
      <ChapterVerses
        chapter={ch.number}
        lang="en"
        total={ch.totalVerses}
        first={firstVerse ? { sanskrit: firstVerse.sanskrit, meaning: firstVerse.englishTranslation || firstVerse.essence || '' } : null}
        rows={rows}
      />
      <Offers surface="chapter" lang="en" data={chapterOffers(ch.number, 'en')} />

      <div className="gita-pn">
        <a
          className={`gita-pn-link ${ch.number <= 1 ? 'disabled' : ''}`}
          href={ch.number > 1 ? chapterUrl(ch.number - 1) : '#'}
          data-mp-location={`chapter_${ch.number}_prev`}
        >
          <div className="gita-pn-label">← Previous chapter</div>
          {ch.number > 1 && (
            <div className="gita-pn-target">
              {ch.number - 1}. {getChapter(ch.number - 1)?.enName}
            </div>
          )}
        </a>
        <a
          className={`gita-pn-link right ${ch.number >= 18 ? 'disabled' : ''}`}
          href={ch.number < 18 ? chapterUrl(ch.number + 1) : '#'}
          data-mp-location={`chapter_${ch.number}_next`}
        >
          <div className="gita-pn-label">Next chapter →</div>
          {ch.number < 18 && (
            <div className="gita-pn-target">
              {ch.number + 1}. {getChapter(ch.number + 1)?.enName}
            </div>
          )}
        </a>
      </div>

      <ChapterMore
        chapter={ch.number}
        lang="en"
        gist={gist?.en.saar}
        famous={famousVerses.map((v) => ({
          href: verseUrl(v.chapter, v.verse),
          kicker: `Verse ${v.chapter}.${v.verse}`,
          title: v.essence || v.englishTranslation,
          orig: splitSpeaker(v.sanskrit).text.split(/[।॥]/)[0]?.trim(),
          location: `chapter_${ch.number}_famous_card_${v.verse}`,
        }))}
        credit="Wisdom translation, edited by Ankur Shukla. Commentary AI-drafted, human-reviewed. Reviewed June 2026."
      />
      <VerseFunnelCTA variant="chapter" locale="en" chapter={ch} pageName={`Gita Chapter ${ch.number}`} />
      <FeedbackWidget pageType="chapter" pageId={`chapter_${ch.number}`} pageName={`gita_chapter_${ch.number}`} />
    </main>
  )
}
