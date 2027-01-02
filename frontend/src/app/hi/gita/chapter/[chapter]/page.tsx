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
  getChapterHindiCommentary,
  getChapterJointGroups,
  hindiVerseLine,
  jointRefsHi,
  hasHindiTranslation,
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
  if (!ch) return { title: 'अध्याय नहीं मिला' }
  const title = `भगवद् गीता अध्याय ${ch.number} — ${ch.hiName}`
  const description = `भगवद् गीता का ${ch.number}वाँ अध्याय (${ch.hiName}) — सभी ${ch.totalVerses} श्लोक संस्कृत, हिन्दी और अंग्रेज़ी अनुवाद सहित।`
  return {
    title,
    description,
    alternates: {
      canonical: `https://wisdomquotes.in${chapterUrl(ch.number, 'hi')}`,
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
      type: 'article',
      siteName: 'Wisdom',
      url: `https://wisdomquotes.in${chapterUrl(ch.number, 'hi')}`,
      locale: 'hi_IN',
      alternateLocale: ['en_IN'],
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

export default async function ChapterPageHi({ params }: { params: Params }) {
  const num = Number(params.chapter)
  const ch = getChapter(num)
  if (!ch) notFound()
  const [verses, firstVerse] = await Promise.all([
    getChapterVerses(num),
    getVerse(num, 1),
  ])

  const lede = chapterLede(ch.number, 'hi')
  const gist = getChapterGist(ch.number)
  const [commentary, joints] = await Promise.all([
    getChapterHindiCommentary(ch.number),
    getChapterJointGroups(ch.number),
  ])
  const famousVerses = (gist?.famous ?? []).flatMap((f) => verses.filter((v) => v.verse === f.verse))
  const famous = (gist?.famous ?? []).map((f) => f.verse).filter((n) => n !== 1)

  const rows = verses.map((v) => {
    const hcv = commentary.get(v.verse)
    const group = joints.get(v.verse)
    const hindi = (v.hindiTranslation || '').replace(/\s+/g, ' ').trim()
    return {
      verse: v.verse,
      line: hindiVerseLine(v, hcv),
      more: hcv?.saar && hasHindiTranslation(v) ? `${hindi.slice(0, 120)}${hindi.length > 120 ? '…' : ''}` : undefined,
      note: group ? <span className="gita-verse-depth gita-verse-joint">{jointRefsHi(v.chapter, group)} का अर्थ साथ में</span> : undefined,
    }
  })
  const credit = [...commentary.values()].some((x) => !x.reviewed)
    ? 'Wisdom अनुवाद, संपादन: अंकुर शुक्ला। इस अध्याय की हिंदी टिप्पणी पारंपरिक भाष्यों के आधार पर AI की मदद से तैयार की गई है, और इसकी समीक्षा अभी बाकी है।'
    : 'Wisdom अनुवाद, संपादन: अंकुर शुक्ला। टिप्पणी AI से तैयार, फिर व्यक्ति द्वारा जाँची गई (जून 2026)।'

  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Chapter',
    name: `${ch.hiName} — भगवद् गीता अध्याय ${ch.number}`,
    alternateName: [`Bhagavad Gita Chapter ${ch.number}`, `भगवद् गीता अध्याय ${ch.number}`],
    isPartOf: {
      '@type': 'Book',
      name: 'भगवद् गीता',
      alternateName: 'Bhagavad Gita',
      url: 'https://wisdomquotes.in/hi/gita',
    },
    position: ch.number,
    inLanguage: ['sa', 'hi', 'en'],
  }

  const breadcrumbLd = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'भगवद् गीता', item: 'https://wisdomquotes.in/hi/gita' },
      {
        '@type': 'ListItem',
        position: 2,
        name: `अध्याय ${ch.number}: ${ch.hiName}`,
        item: `https://wisdomquotes.in${chapterUrl(ch.number, 'hi')}`,
      },
    ],
  }

  return (
    <main className="gita-main">
      <BlogTracker pageName={`gita_chapter_hi_${ch.number}`} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbLd) }} />
      <ChapterTop chapter={ch.number} lang="hi" name={ch.hiName} title={ch.hiTitle} lede={lede ?? ch.hiTitle} famous={famous} />
      <ChapterVerses
        chapter={ch.number}
        lang="hi"
        total={ch.totalVerses}
        first={firstVerse ? { sanskrit: firstVerse.sanskrit, meaning: firstVerse.hindiTranslation || hindiVerseLine(firstVerse, commentary.get(1)) } : null}
        rows={rows}
      />
      <Offers surface="chapter" lang="hi" data={chapterOffers(ch.number, 'hi')} />

      <div className="gita-pn">
        <a
          className={`gita-pn-link ${ch.number <= 1 ? 'disabled' : ''}`}
          href={ch.number > 1 ? chapterUrl(ch.number - 1, 'hi') : '#'}
          data-mp-location={`chapter_hi_${ch.number}_prev`}
        >
          <div className="gita-pn-label">← पिछला अध्याय</div>
          {ch.number > 1 && (
            <div className="gita-pn-target">
              {ch.number - 1}. {getChapter(ch.number - 1)?.hiName}
            </div>
          )}
        </a>
        <a
          className={`gita-pn-link right ${ch.number >= 18 ? 'disabled' : ''}`}
          href={ch.number < 18 ? chapterUrl(ch.number + 1, 'hi') : '#'}
          data-mp-location={`chapter_hi_${ch.number}_next`}
        >
          <div className="gita-pn-label">अगला अध्याय →</div>
          {ch.number < 18 && (
            <div className="gita-pn-target">
              {ch.number + 1}. {getChapter(ch.number + 1)?.hiName}
            </div>
          )}
        </a>
      </div>

      <ChapterMore
        chapter={ch.number}
        lang="hi"
        gist={gist?.hi.saar}
        famous={famousVerses.map((v) => ({
          href: verseUrl(v.chapter, v.verse, 'hi'),
          kicker: `श्लोक ${v.chapter}.${v.verse}`,
          title: hindiVerseLine(v, commentary.get(v.verse), 80),
          orig: splitSpeaker(v.sanskrit).text.split(/[।॥]/)[0]?.trim(),
          location: `chapter_hi_${ch.number}_famous_card_${v.verse}`,
        }))}
        credit={credit}
      />
      <VerseFunnelCTA variant="chapter" locale="hi" chapter={ch} pageName={`Hindi Gita Chapter ${ch.number}`} />
      <FeedbackWidget pageType="chapter" pageId={`chapter_hi_${ch.number}`} pageName={`gita_chapter_hi_${ch.number}`} />
    </main>
  )
}
