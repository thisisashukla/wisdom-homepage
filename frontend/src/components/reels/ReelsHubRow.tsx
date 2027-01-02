'use client'

/** Gita hubs, below the chapters: one slim row that starts the chapter's reels, or picks them up where the reader stopped. */
import { useEffect, useState } from 'react'
import { HUB_REEL_CHAPTER, reelCover, reelsFor, reelsMemory } from '@/lib/reels'
import type { Locale } from '@/lib/locale'
import { reelsCopy } from './copy'
import { useReels } from './useReels'
import './reels.css'

export default function ReelsHubRow({ lang }: { lang: Locale }) {
  const t = reelsCopy(lang)
  const chapter = HUB_REEL_CHAPTER
  const { open, player, warm } = useReels(chapter, lang)
  const [last, setLast] = useState<number | null>(null)
  useEffect(() => {
    const at = reelsMemory(chapter).last
    setLast(at && at > 1 && at < reelsFor(chapter).length ? at : null)
  }, [chapter, player])
  const first = reelsFor(chapter)[0]
  if (!first) return null
  return (
    <div className="rc-wrap" lang={lang} data-mp-section="reels_hub" onPointerEnter={warm} onTouchStart={warm}>
      <button type="button" className="rc" onClick={() => open(last ?? first.v, 'hub', { resumed: !!last })}>
        <span className="rc-img">
          <img src={reelCover(chapter, last ?? first.v, lang)} alt="" width={360} height={640} loading="lazy" decoding="async" />
          <span className="rs-play" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M8 5v14l11-7z" /></svg></span>
        </span>
        <span className="rc-body">
          <strong>{t.hubTitle(chapter)}</strong>
          <span>{last ? t.resume(chapter, last) : t.hubLine}</span>
        </span>
      </button>
      {player}
    </div>
  )
}
