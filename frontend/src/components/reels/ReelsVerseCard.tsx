'use client'

/** Verse page, low down: this verse's reel (an offer may bring it up beside the meaning; this card then steps aside). Opens the player here and carries on to the next verses. */
import { reelCover, reelFor } from '@/lib/reels'
import type { Locale } from '@/lib/locale'
import { reelsCopy } from './copy'
import { useReels } from './useReels'
import './reels.css'

export default function ReelsVerseCard({ chapter, verse, lang }: { chapter: number; verse: number; lang: Locale }) {
  const t = reelsCopy(lang)
  const reel = reelFor(chapter, verse)
  const { open, player, warm } = useReels(chapter, lang)
  if (!reel) return null
  return (
    <div className="rc-wrap of-home-reels" lang={lang} data-mp-section="reels_verse_card" onPointerEnter={warm} onTouchStart={warm}>
      <button type="button" className="rc" onClick={() => open(verse, 'verse_card')}>
        <span className="rc-img">
          <img src={reelCover(chapter, verse, lang)} alt="" width={360} height={640} decoding="async" />
          <span className="rs-play" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M8 5v14l11-7z" /></svg></span>
        </span>
        <span className="rc-body">
          <strong>{t.cardTitle}</strong>
          <span>{reel[lang].hook}</span>
          <small>{t.secs(reel[lang].sec)}</small>
        </span>
      </button>
      {player}
    </div>
  )
}
