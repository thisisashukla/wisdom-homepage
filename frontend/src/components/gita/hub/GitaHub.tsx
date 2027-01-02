/**
 * The Gita hubs, /gita and /hi/gita. People arrive searching for shlokas with their meaning (and, in Hindi, the PDF),
 * and most go on to Chapter 1. So: start reading, then the best known shlokas with their meaning, then the 18 chapters.
 * Reels and Listen are offered between the chapters to a reader who keeps scrolling without choosing (lib/offers.ts).
 * Server component, both languages. Anything new goes below the chapters.
 */
import { Fragment } from 'react'
import { chapterUrl, getAllChapters, getAllTopics, getChapterGist, hindiTagName, topicUrl, verseUrl } from '@/lib/gita'
import type { GitaLang } from '@/lib/gitaUrls'
import { PATH_LENGTH } from '@/lib/learningPath'
import { listenHubUrl } from '@/lib/listen'
import { EVENTS } from '@/lib/analytics/events'
import { hubOffers } from '@/lib/offersServer'
import { getQuotes } from '@/lib/quotes'
import ChapterThumb from '@/components/gita/ChapterThumb'
import PdfDownloadWatch from '@/components/gita/PdfDownloadWatch'
import SavedVersesPanel from '@/components/gita/SavedVersesPanel'
import Offers from '@/components/offers/Offers'
import OfferSlot, { slotAfter } from '@/components/offers/OfferSlot'
import ReelsHubRow from '@/components/reels/ReelsHubRow'
import ResumeCard from '@/components/reader/ResumeCardLazy'
import VerseJump from '@/components/search/VerseJump'
import '@/components/site/site.css'
import '@/components/gita/chapter/chapter.css'
import './hub.css'

const KNOWN = ['bg-2-47', 'bg-4-7', 'bg-18-66', 'bg-2-20', 'bg-6-5', 'bg-9-22']
const PDF = '/downloads/bhagavad-gita-700-shlok-hindi.pdf'

const COPY = {
  en: {
    h1: 'The Bhagavad Gita, all 700 verses',
    lede: 'Arjuna puts down his bow, and Krishna answers him over 18 chapters. Read every verse in Sanskrit with its meaning.',
    start: 'Start with Chapter 1',
    listen: 'Listen with meaning',
    today: 'Today’s verse',
    other: 'हिन्दी में पढ़ें',
    known: 'The verses people come for',
    knownAll: 'See 30 famous verses',
    knownHref: '/blogs/bhagavad-gita-quotes-sanskrit',
    chapters: 'All 18 chapters',
    chapter: (n: number, v: number) => `Chapter ${n} · ${v} verses`,
    themes: 'Find verses by theme',
    ideas: `New to the Gita? Start with its ${PATH_LENGTH} key ideas, in order`,
    ideasHref: '/gita/key-ideas',
    verses: (n: number) => `${n} verses`,
    loc: 'gita_index',
    jump: 'gita_hub',
  },
  hi: {
    h1: 'भगवद् गीता के 700 श्लोक हिंदी में, अर्थ सहित',
    lede: 'कुरुक्षेत्र में अर्जुन धनुष रख देते हैं, और श्रीकृष्ण उत्तर देते हैं। 18 अध्याय, हर श्लोक संस्कृत और हिंदी अर्थ के साथ।',
    start: 'अध्याय 1 से पढ़ना शुरू करें',
    listen: 'अर्थ सहित सुनें',
    today: 'आज का श्लोक',
    other: 'Read in English',
    known: 'गीता के प्रसिद्ध श्लोक, अर्थ सहित',
    knownAll: 'सभी 50 प्रसिद्ध श्लोक देखें',
    knownHref: '/hi/blogs/bhagavad-gita-quotes',
    chapters: 'सभी 18 अध्याय',
    chapter: (n: number, v: number) => `अध्याय ${n} · ${v} श्लोक`,
    themes: 'विषय के अनुसार श्लोक',
    ideas: `गीता पहली बार पढ़ रहे हैं? उसके ${PATH_LENGTH} मूल शब्द क्रम से पढ़ें`,
    ideasHref: '/hi/gita/mool-shabd',
    verses: (n: number) => `${n} श्लोक`,
    loc: 'gita_hi_index',
    jump: 'hi_gita_hub',
  },
} as const

export default function GitaHub({ lang }: { lang: GitaLang }) {
  const t = COPY[lang]
  const hi = lang === 'hi'
  const chapters = getAllChapters()
  const topics = getAllTopics().slice(0, 18)
  const known = getQuotes(KNOWN)
  const top = (
    <header className="gh-top">
      <h1 className="gita-h1 gh-h1">{t.h1}</h1>
      <p className="ch-lede">{t.lede}</p>
      <a className="sx-btn sx-btn--primary gh-start" href={chapterUrl(1, lang)} data-mp-location={`${t.loc}_chapter_1`}>{t.start}</a>
      <div className="ch-ways">
        {hi && (
          <a
            className="ch-way"
            href={PDF}
            download="bhagavad-gita-700-shlok-hindi.pdf"
            data-mp-location={`${t.loc}_pdf`}
            data-mp-event={EVENTS.DownloadClicked}
            data-mp-props={JSON.stringify({ item_id: 'bhagavad-gita-700-shlok-hindi', item_type: 'pdf' })}
          >
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4v11M7 11l5 5 5-5M5 20h14" /></svg>
            <span>पूरी गीता PDF</span>
          </a>
        )}
        <a className="ch-way" href={listenHubUrl(lang)} data-mp-location={hi ? 'hi_gita_index_listen' : 'gita_index_listen'}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5v14l11-7z" fill="currentColor" stroke="none" /></svg>
          <span>{t.listen}</span>
        </a>
      </div>
      <VerseJump lang={lang} location={t.jump} className="gita-hub-jump" />
      <p className="gh-links">
        <a href={hi ? '/hi/gita/today' : '/gita/today'} data-mp-location={`${t.loc}_today`}>{t.today}</a>
        <a href={hi ? '/gita' : '/hi/gita'} hrefLang={hi ? 'en' : 'hi'} lang={hi ? 'en' : 'hi'} data-mp-location={`${t.loc}_language`}>{t.other}</a>
      </p>
    </header>
  )
  return (
    <div lang={lang}>
      {hi ? <PdfDownloadWatch href={PDF} lang="hi" location="pdf">{top}</PdfDownloadWatch> : top}
      <ResumeCard lang={lang} location={hi ? 'hi_gita_index' : 'gita_index'} showSaved={false} />

      <section aria-labelledby="gh-known" data-mp-section={`${t.loc}_known`}>
        <h2 className="gita-h2 ch-h2" id="gh-known">{t.known}</h2>
        <ul className="gh-rail">
          {known.map((q) => (
            <li key={q.id}>
              <a href={verseUrl(Number(q.chapter), Number(q.verse), lang)} data-mp-location={`${t.loc}_known_${q.chapter}_${q.verse}`}>
                <span className="gh-sa" lang="sa">
                  {q.sanskritLine.split(/(?<=[।॥])\s+/u).map((p) => <span key={p}>{p}</span>)}
                </span>
                <span className="gh-mean">{q.meaning[lang]}</span>
                <span className="gh-ref">{hi ? 'गीता' : 'Gita'} {q.chapter}.{q.verse}</span>
              </a>
            </li>
          ))}
        </ul>
        <p className="gh-links">
          <a href={t.knownHref} data-mp-location={`${t.loc}_famous_shlokas`}>{t.knownAll}</a>
        </p>
      </section>

      <section aria-labelledby="gh-chapters">
        <h2 className="gita-h2 ch-h2" id="gh-chapters">{t.chapters}</h2>
        <div className="gita-grid gh-grid">
          {chapters.map((ch, i) => (
            <Fragment key={ch.number}>
              <a href={chapterUrl(ch.number, lang)} className="gita-card-art" data-offer-item="" data-mp-location={hi ? `gita_hi_chapter_card_${ch.number}` : `gita_index_chapter_card_${ch.number}`}>
                <ChapterThumb chapter={ch.number} className="gita-card-art-img" />
                <div className="gita-card-art-body">
                  <p className="gh-num">{t.chapter(ch.number, ch.totalVerses)}</p>
                  <p className="gita-card-title">{hi ? ch.hiName : ch.enName}</p>
                  <p className="gh-line">{getChapterGist(ch.number)?.[lang].line ?? (hi ? ch.hiTitle : ch.enTitle)}</p>
                </div>
              </a>
              {slotAfter(i, chapters.length) && <OfferSlot />}
            </Fragment>
          ))}
        </div>
      </section>
      <Offers surface="gita_hub" lang={lang} data={hubOffers(lang)} />

      <SavedVersesPanel locale={lang} />
      <ReelsHubRow lang={lang} />

      <section aria-labelledby="gh-themes">
        <h2 className="gita-h2 ch-h2" id="gh-themes">{t.themes}</h2>
        <ul className="gh-themes">
          {topics.map((x) => (
            <li key={x.slug}>
              <a href={topicUrl(x.slug, lang)} data-mp-location={hi ? `gita_hi_topic_${x.slug}` : `gita_index_topic_${x.slug}`}>
                {hi ? hindiTagName(x.slug) : x.label} <small>{x.verseCount}</small>
              </a>
            </li>
          ))}
        </ul>
        <p className="gh-links">
          <a href={t.ideasHref} data-mp-location={hi ? 'gita_hi_index_mool_shabd' : 'gita_index_key_ideas'}>{t.ideas}</a>
        </p>
      </section>
    </div>
  )
}
