/**
 * Top of a chapter page: name, one line on what happens, two ways to take the chapter in (listen, or read it on one
 * page) and jumps to its best known verses. Nothing else goes above the first verse (see ChapterMore).
 * Server component, both languages.
 */
import { readModeUrl, verseUrl, type GitaLang } from '@/lib/gitaUrls'
import { minutesLabel, sessionUrl } from '@/lib/listen'
import { listenSessionsForChapter } from '@/lib/listenServer'
import './chapter.css'

const COPY = {
  en: { gita: 'Bhagavad Gita', chapter: (n: number) => `Chapter ${n}`, listen: 'Listen with meaning', read: 'Read on one page', known: 'Most known', crumb: 'Breadcrumb' },
  hi: { gita: 'भगवद् गीता', chapter: (n: number) => `अध्याय ${n}`, listen: 'अर्थ सहित सुनें', read: 'एक पृष्ठ पर पढ़ें', known: 'प्रसिद्ध श्लोक', crumb: 'आप यहाँ हैं' },
} as const

type Props = { chapter: number; lang: GitaLang; name: string; title: string; lede: string; famous: number[] }

export default function ChapterTop({ chapter, lang, name, title, lede, famous }: Props) {
  const t = COPY[lang]
  const loc = lang === 'hi' ? `chapter_hi_${chapter}` : `chapter_${chapter}`
  const first = listenSessionsForChapter(chapter)[0]
  return (
    <>
      <nav className="gita-crumb ch-crumb" aria-label={t.crumb}>
        <a href={lang === 'hi' ? '/hi/gita' : '/gita'} data-mp-location={`${loc}_crumb_gita`}>{t.gita}</a>
        <span className="sep">›</span>
        <span>{t.chapter(chapter)}</span>
      </nav>
      <header className="ch-top" lang={lang}>
        <p className="ch-eyebrow">{t.chapter(chapter)} · {title}</p>
        <h1 className="gita-h1 ch-h1">{name}</h1>
        <p className="ch-lede">{lede}</p>
        <div className="ch-ways">
          {first && (
            <a className="ch-way" href={sessionUrl(first.chapter, first.n, lang)} data-mp-location={`chapter_${chapter}_listen_1`}>
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5v14l11-7z" fill="currentColor" stroke="none" /></svg>
              <span>{t.listen}<small>{minutesLabel(first.dur[lang], lang)}</small></span>
            </a>
          )}
          <a className="ch-way" href={readModeUrl(chapter, lang)} data-mp-location={`${loc}_read_mode`}>
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 5h14M5 10h14M5 15h14M5 20h8" /></svg>
            <span>{t.read}</span>
          </a>
        </div>
        {famous.length > 0 && (
          <p className="ch-known">
            <span>{t.known}</span>
            {famous.map((v) => (
              <a key={v} href={verseUrl(chapter, v, lang)} data-mp-location={`${loc}_famous_${v}`}>{chapter}.{v}</a>
            ))}
          </p>
        )}
      </header>
    </>
  )
}
