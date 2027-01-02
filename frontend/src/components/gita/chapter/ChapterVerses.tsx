/**
 * The verses of a chapter: verse 1 in full (Sanskrit and meaning), then one row per verse, with a quiet place for an
 * offer after every third row. Server component, both languages.
 */
import { Fragment } from 'react'
import type { ReactNode } from 'react'
import { verseUrl, type GitaLang } from '@/lib/gitaUrls'
import SanskritText from '@/components/gita/SanskritText'
import ChapterProgress, { ReadTick } from '@/components/reader/ChapterProgress'
import OfferSlot, { slotAfter } from '@/components/offers/OfferSlot'
import './chapter.css'

export type ChapterRow = { verse: number; line: string; more?: string; note?: ReactNode }

const COPY = {
  en: { all: (n: number) => `All ${n} verses`, open: 'Open this verse', ch: 'Ch.' },
  hi: { all: (n: number) => `सभी ${n} श्लोक`, open: 'यह श्लोक खोलें', ch: 'अ.' },
} as const

type Props = { chapter: number; lang: GitaLang; total: number; first: { sanskrit: string; meaning: string } | null; rows: ChapterRow[] }

export default function ChapterVerses({ chapter, lang, total, first, rows }: Props) {
  const t = COPY[lang]
  const loc = lang === 'hi' ? `chapter_hi_${chapter}` : `chapter_${chapter}`
  const list = first ? rows.filter((r) => r.verse !== 1) : rows
  return (
    <section lang={lang} aria-labelledby="ch-verses">
      <h2 className="gita-h2 ch-h2" id="ch-verses">{t.all(total)}</h2>
      <ChapterProgress chapter={chapter} total={total} lang={lang} />
      {first && (
        <a className="ch-first" href={verseUrl(chapter, 1, lang)} data-mp-location={`${loc}_inline_verse_1`} data-mp-section={`inline_verse_${lang === 'hi' ? 'hi_' : ''}${chapter}_1`}>
          <span className="ch-first-ref">{chapter}.1 <ReadTick chapter={chapter} verse={1} lang={lang} /></span>
          <SanskritText text={first.sanskrit} className="ch-first-sa" />
          <span className="ch-first-mean">{first.meaning}</span>
          <span className="ch-first-go">{t.open} <span aria-hidden="true">→</span></span>
        </a>
      )}
      <ul className="gita-verse-list ch-list">
        {list.map((r, i) => (
          <Fragment key={r.verse}>
            <li data-offer-item="">
              <a href={verseUrl(chapter, r.verse, lang)} data-mp-location={`${loc}_verse_list_${r.verse}`}>
                <div className="gita-verse-ref">
                  <span className="gita-verse-ref-num">{chapter}.{r.verse}</span>
                  <span className="gita-verse-ref-ch">{t.ch} {chapter}</span>
                  <ReadTick chapter={chapter} verse={r.verse} lang={lang} />
                </div>
                <div className="gita-verse-body">
                  <p className={`gita-verse-essence${lang === 'hi' ? ' gita-verse-essence--hi' : ''}`}>{r.line}</p>
                  {r.more && <p className="gita-verse-insight">{r.more}</p>}
                  {r.note && <div className="gita-verse-footer">{r.note}</div>}
                </div>
              </a>
            </li>
            {slotAfter(i, list.length) && <OfferSlot as="li" at={list[i + 1].verse} />}
          </Fragment>
        ))}
      </ul>
    </section>
  )
}
