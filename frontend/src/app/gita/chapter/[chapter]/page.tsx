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
  verseUrl,
  getChapterGist,
  splitSpeaker,
} from '@/lib/gita'
import type { Verse } from '@/lib/gita'
import ChapterProgress, { ReadTick } from '@/components/reader/ChapterProgress'
import { readModeUrl } from '@/lib/gitaUrls'
import { ChapterListenStrip } from '@/components/listen/ListenLinks'
import ReelsShelf from '@/components/reels/ReelsShelf'
import { reelsFor } from '@/lib/reels'
import { THIRTY_DAYS } from '@/lib/readingPlans'
import SanskritText from '@/components/gita/SanskritText'
import LinkCards from '@/components/site/LinkCards'
// GitaAppCTA source preserved at @/components/gita/GitaAppCTA — currently swapped out
// for the Scripture AI waitlist while that product launches.
import VerseFunnelCTA from '@/components/funnel/VerseFunnelCTA'
import BlogTracker from '@/components/BlogTracker'
import FeedbackWidget from '@/components/FeedbackWidget'
import VideoFigure from '@/components/site/VideoFigure'
import { captionFor, chapterVideo } from '@/lib/videos'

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
  const famous = (gist?.famous ?? [])
    .map((f) => verses.find((v) => v.verse === f.verse))
    .filter((v): v is Verse => Boolean(v))

  /** One verse row of the list, with the reader's read mark. */
  const verseItem = (v: Verse) => (
    <li key={v.verse}>
      <a href={verseUrl(v.chapter, v.verse)} data-mp-location={`chapter_${ch.number}_verse_list_${v.verse}`}>
        <div className="gita-verse-ref">
          <span className="gita-verse-ref-num">{v.chapter}.{v.verse}</span>
          <span className="gita-verse-ref-ch">Ch. {v.chapter}</span>
          <ReadTick chapter={v.chapter} verse={v.verse} lang="en" />
        </div>
        <div className="gita-verse-body">
          <p className="gita-verse-essence">{v.essence || v.englishTranslation}</p>
          {(v.simpleInsight || v.simpleMeaning) && (
            <p className="gita-verse-insight">{v.simpleInsight || v.simpleMeaning}</p>
          )}
          <div className="gita-verse-footer">
            {v.depth ? <span className={`gita-verse-depth gita-verse-depth--${v.depth}`}>{v.depth}</span> : <span />}
            <span className="gita-verse-arrow">→</span>
          </div>
        </div>
      </a>
    </li>
  )

  return (
    <main className="gita-main">
      <BlogTracker pageName={`gita_chapter_${ch.number}`} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbLd) }} />

      <nav className="gita-crumb" aria-label="Breadcrumb">
        <a href="/gita" data-mp-location={`chapter_${ch.number}_crumb_gita`}>Bhagavad Gita</a>
        <span className="sep">›</span>
        <span>Chapter {ch.number}</span>
      </nav>

      <div className="gita-eyebrow">Chapter {ch.number} · {ch.enTitle}</div>
      <h1 className="gita-h1">{ch.enName}</h1>
      <p className="gita-lede">{lede ?? ch.enTitle}</p>
      <p className="gita-lede" style={{ fontSize: 14, color: 'var(--text-dimmer)', marginTop: -8 }}>
        {ch.processedVerses === ch.totalVerses
          ? `All ${ch.totalVerses} verses below.`
          : `${ch.processedVerses} of ${ch.totalVerses} verses available — more being added.`}
      </p>
      <p style={{ fontSize: 12, color: 'var(--text-dimmer)', marginTop: 8, fontStyle: 'italic' }}>
        Wisdom translation, edited by Ankur Shukla. Commentary AI-drafted, human-reviewed. Reviewed June 2026.{' '}
        <a href="/methodology" style={{ color: 'var(--gold-light)', textDecoration: 'underline' }}>Methodology →</a>
      </p>
      <p className="gita-readmode-link">
        <a href={readModeUrl(ch.number, 'en')} data-mp-location={`chapter_${ch.number}_read_mode`}>
          Read the whole chapter on one page, or listen to it →
        </a>
      </p>
      {reelsFor(ch.number).length > 0 && <ReelsShelf chapter={ch.number} lang="en" />}
      <ChapterListenStrip chapter={ch.number} lang="en" />
      <p style={{ fontSize: 13.5, color: 'var(--text-dim)', marginTop: 10 }}>
        Reading a chapter a day? This is day {ch.number} of 18.{' '}
        <a
          href={`/read-gita-in-18-days#day-${ch.number}`}
          data-mp-location={`chapter_${ch.number}_read18`}
          style={{ color: 'var(--gold-light)', textDecoration: 'underline' }}
        >
          {ch.number === 18 ? 'Chapter 18 falls on Gita Jayanti in the 18-day plan →' : 'The 18-day plan →'}
        </a>{' '}
        {(() => {
          const days = THIRTY_DAYS.filter((d) => d.span.ch === ch.number).map((d) => d.day)
          const first = days[0]
          const last = days[days.length - 1]
          return (
            <>
              In <a href={`/bhagavad-gita-in-30-days#day-${first}`} data-mp-location={`chapter_${ch.number}_read30`} style={{ color: 'var(--gold-light)', textDecoration: 'underline' }}>the Gita in 30 days</a>{' '}
              it is {first === last ? `day ${first}` : `days ${first} to ${last}`}.
            </>
          )
        })()}
      </p>

      {gist && (
        <section className="gita-gist" aria-label="The chapter in brief">
          <div className="gita-translation-label">The chapter in brief</div>
          <p className="gita-translation-text">{gist.en.saar}</p>
        </section>
      )}

      <figure className="gita-chapter-hero">
        <img src={chapterImage(ch.number).src} alt={chapterImage(ch.number).alt} loading="eager" />
      </figure>

      {famous.length > 0 && (
        <section className="gita-famous" aria-label="Famous verses of this chapter">
          <h2 className="gita-h2">Famous verses of this chapter</h2>
          <LinkCards
            columns={3}
            items={famous.map((v) => ({
              href: verseUrl(v.chapter, v.verse),
              kicker: `Verse ${v.chapter}.${v.verse}`,
              title: v.essence || v.englishTranslation,
              orig: splitSpeaker(v.sanskrit).text.split(/[।॥]/)[0]?.trim(),
              location: `chapter_${ch.number}_famous_${v.verse}`,
            }))}
          />
        </section>
      )}

      {(() => {
        const video = chapterVideo(ch.number, 'en')
        return video ? <VideoFigure video={video} location={`chapter_${ch.number}_video`} caption={captionFor(video, 'en')} /> : null
      })()}

      {/* ── FIRST VERSE INLINE ── */}
      {firstVerse && (
        <div style={{ margin: '32px 0 8px' }} data-mp-section={`inline_verse_${ch.number}_1`}>
          <div style={{ fontSize: '11px', fontWeight: 700, letterSpacing: '0.14em', textTransform: 'uppercase', color: 'var(--text-dimmer)', marginBottom: '14px' }}>
            First verse · {ch.number}.1
          </div>
          <div style={{ background: 'var(--bg-card, rgba(255,255,255,0.04))', border: '1px solid rgba(245,201,106,0.3)', borderRadius: '14px', padding: '24px 26px' }}>
            {firstVerse.sanskrit && (
              <div style={{ fontFamily: "'Noto Sans Devanagari', 'Mangal', serif", fontSize: '18px', lineHeight: 1.8, color: 'var(--text)', marginBottom: '16px', textAlign: 'center' }}>
                <SanskritText text={firstVerse.sanskrit} />
              </div>
            )}
            <blockquote style={{ borderLeft: '2px solid rgba(245,201,106,0.4)', paddingLeft: '14px', margin: '0 0 14px', fontStyle: 'italic', fontSize: '15px', color: 'var(--gold-pale, #f5e6b8)', lineHeight: 1.6 }}>
              &ldquo;{firstVerse.essence || firstVerse.simpleMeaning || firstVerse.englishTranslation}&rdquo;
            </blockquote>
            {firstVerse.simpleInsight && (
              <p style={{ fontSize: '13.5px', color: 'var(--text-dim)', lineHeight: 1.6, margin: '0 0 18px' }}>
                {firstVerse.simpleInsight}
              </p>
            )}
            <a
              href={verseUrl(ch.number, 1)}
              data-mp-location={`chapter_${ch.number}_inline_verse_1`}
              style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', background: 'var(--gold, #c8881e)', color: '#1a0606', padding: '10px 20px', borderRadius: '8px', fontSize: '13.5px', fontWeight: 700, textDecoration: 'none' }}
            >
              Read full verse {ch.number}.1 →
            </a>
          </div>
        </div>
      )}


      <h2 className="gita-h2" style={{ marginTop: '40px' }}>All verses</h2>
      <ChapterProgress chapter={ch.number} total={ch.totalVerses} lang="en" />
      <ul className="gita-verse-list">
        {verses.slice(0, Math.ceil(verses.length / 2)).map(verseItem)}
      </ul>

      <FeedbackWidget pageType="chapter" pageId={`chapter_${ch.number}`} pageName={`gita_chapter_${ch.number}`} />

      <ul className="gita-verse-list">
        {verses.slice(Math.ceil(verses.length / 2)).map(verseItem)}
      </ul>

      <VerseFunnelCTA variant="chapter" locale="en" chapter={ch} pageName={`Gita Chapter ${ch.number}`} />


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
    </main>
  )
}
