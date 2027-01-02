'use client'

/**
 * Chapter page: the chapter's reels as a row of covers, with one button that starts (or picks up) the story.
 * Also opens the player for shared links (/gita/chapter/1?reel=12). Renders nothing for a chapter without reels.
 */
import { useEffect, useRef, useState } from 'react'
import { REEL_PARAM, reelCover, reelFor, reelsFor, reelsMemory } from '@/lib/reels'
import type { Locale } from '@/lib/locale'
import { reelsCopy } from './copy'
import { useReels } from './useReels'
import './reels.css'

export default function ReelsShelf({ chapter, lang }: { chapter: number; lang: Locale }) {
  const t = reelsCopy(lang)
  const reels = reelsFor(chapter)
  const { open, player, warm } = useReels(chapter, lang)
  const [last, setLast] = useState<number | null>(null)
  const row = useRef<HTMLUListElement>(null)

  useEffect(() => {
    const asked = Number(new URLSearchParams(window.location.search).get(REEL_PARAM))
    if (asked && reelFor(chapter, asked)) open(asked, 'shared_link', { deepLink: true })
  }, [chapter, open])

  // Back from the player (or a later visit): the button and the row pick up where the reader stopped.
  useEffect(() => {
    if (player) return
    const at = reelsMemory(chapter).last ?? null
    setLast(at && at > 1 && at < reels.length ? at : null)
    const li = at ? row.current?.children[at - 1] : null
    if (row.current && li instanceof HTMLElement) row.current.scrollLeft = li.offsetLeft - row.current.offsetLeft
  }, [chapter, player, reels.length])

  if (!reels.length) return null
  return (
    <section className="rs" lang={lang} aria-labelledby={`rs-${chapter}`} data-mp-section={`reels_chapter_${chapter}`} onPointerEnter={warm} onTouchStart={warm}>
      <h2 className="rs-h" id={`rs-${chapter}`}>{t.shelfTitle(chapter)}</h2>
      <p className="rs-intro">{t.shelfIntro}</p>
      <ul className="rs-row" ref={row}>
        {reels.map((r, i) => (
          <li key={r.v}>
            <button type="button" onClick={() => open(r.v, 'chapter_shelf')} aria-label={t.reel(chapter, r.v, r[lang].hook)}>
              <img src={reelCover(chapter, r.v, lang)} alt="" width={360} height={640} loading={i < 3 ? 'eager' : 'lazy'} decoding="async" />
              <span className="rs-play" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M8 5v14l11-7z" /></svg></span>
              <span className="rs-ref" aria-hidden="true">{chapter}.{r.v}</span>
            </button>
          </li>
        ))}
      </ul>
      <div className="rs-go">
        <button type="button" className="sx-btn sx-btn--primary" onClick={() => (last ? open(last, 'chapter_resume', { resumed: true }) : open(reels[0].v, 'chapter_start'))}>
          {last ? t.resume(chapter, last) : t.start}
        </button>
        {last && <button type="button" className="rs-again" onClick={() => open(reels[0].v, 'chapter_start')}>{t.start}</button>}
      </div>
      {player}
    </section>
  )
}
