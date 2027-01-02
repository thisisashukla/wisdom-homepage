'use client'

/** Gita hub pages (/gita, /hi/gita): one large cover in the hero that starts the chapter's reels. */
import { useEffect, useState } from 'react'
import { HUB_REEL_CHAPTER, reelFrame, reelsFor, reelsMemory } from '@/lib/reels'
import type { Locale } from '@/lib/locale'
import { reelsCopy } from './copy'
import { useReels } from './useReels'
import './reels.css'

/** Verse of the cover in front, and the two behind it. */
const FRONT = 1
const BEHIND = [14, 30]

export default function ReelsHubCover({ lang }: { lang: Locale }) {
  const t = reelsCopy(lang)
  const chapter = HUB_REEL_CHAPTER
  const { open, player, warm } = useReels(chapter, lang)
  const [last, setLast] = useState<number | null>(null)
  useEffect(() => {
    const at = reelsMemory(chapter).last
    setLast(at && at > 1 && at < reelsFor(chapter).length ? at : null)
  }, [chapter, player])
  return (
    <div className="rh-wrap" lang={lang} data-mp-section="reels_hub" onPointerEnter={warm} onTouchStart={warm}>
      <button type="button" className="rh" onClick={() => open(last ?? reelsFor(chapter)[0].v, 'hub', { resumed: !!last })}>
        <span className="rh-fan" aria-hidden="true">
          {BEHIND.map((v) => <img key={v} src={reelFrame(chapter, v, lang)} alt="" width={720} height={1280} decoding="async" />)}
          <img src={reelFrame(chapter, FRONT, lang)} alt="" width={720} height={1280} decoding="async" />
        </span>
        <span className="rh-body">
          <strong>{t.hubTitle(chapter)}</strong>
          <span>{t.hubLine}</span>
          <span className="rh-btn">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5v14l11-7z" /></svg>
            {last ? t.resume(chapter, last) : t.hubBtn}
          </span>
        </span>
      </button>
      {player}
    </div>
  )
}
