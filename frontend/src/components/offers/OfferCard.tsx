'use client'

/** The card of one offer. One look for every kind; what differs is the picture, the words and what the tap does. */
import dynamic from 'next/dynamic'
import { useState, type ReactNode } from 'react'
import { HUB_REEL_CHAPTER, reelCover, reelFor, reelsFor, reelsMemory } from '@/lib/reels'
import { sessionUrl } from '@/lib/listen'
import type { Locale } from '@/lib/locale'
import type { Signal, Surface } from '@/lib/offers'
import { useReels } from '@/components/reels/useReels'
import VideoFigure from '@/components/site/VideoFigure'
import { captionFor, type VideoKey } from '@/lib/videos'
import { offersCopy } from './copy'

const BioMakerHere = dynamic(() => import('@/components/quotes/BioMakerScope').then((m) => m.BioMakerHere), { ssr: false })

export type ListenOption = { chapter: number; n: number; from: number; to: number; title: string; minutes: number }

/** What a page can offer. Leave a kind out and it is never offered there. */
export type OfferData = {
  /** Chapter with reels. */
  reels?: { chapter: number }
  listen?: ListenOption[]
  video?: VideoKey
  bio_maker?: true
}

type CardProps = { surface: Surface; signal: Signal; lang: Locale; data: OfferData; at: number | null; copiedId: string | null }

function Shell({ img, title, line, children }: { img?: string; title: string; line?: string; children: ReactNode }) {
  return (
    <div className="of-in">
      {img && <img className="of-img" src={img} alt="" width={360} height={640} decoding="async" />}
      <div className="of-body">
        <p className="of-title">{title}</p>
        {line && <p className="of-line">{line}</p>}
        {children}
      </div>
    </div>
  )
}

const Play = () => <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5v14l11-7z" /></svg>

export function ReelsOffer({ surface, lang, data, at }: CardProps) {
  const t = offersCopy(lang).reels
  const chapter = data.reels?.chapter ?? HUB_REEL_CHAPTER
  const { open, player, warm } = useReels(chapter, lang)
  const hub = surface === 'gita_hub'
  const last = hub ? reelsMemory(chapter).last : undefined
  const reel = reelFor(chapter, (hub ? last : at) ?? 1) ?? reelsFor(chapter)[0]
  if (!reel) return null
  const ref = `${chapter}.${reel.v}`
  return (
    <div onPointerEnter={warm} onTouchStart={warm}>
      <Shell img={reelCover(chapter, reel.v, lang)} title={hub ? t.hub : surface === 'verse' ? t.verse : t.chapter} line={hub ? t.hubLine : reel[lang].hook}>
        <button type="button" className="sx-btn sx-btn--primary sx-btn--sm of-btn" onClick={() => open(reel.v, `offer_${surface}`, { resumed: hub && !!last && last > 1 })}>
          <Play /> {hub ? (last && last > 1 ? t.resume(ref) : t.hubBtn) : t.btn(ref, reel[lang].sec)}
        </button>
      </Shell>
      {player}
    </div>
  )
}

export function ListenOffer({ surface, lang, data, at }: CardProps) {
  const t = offersCopy(lang).listen
  const list = data.listen ?? []
  const s = list.find((x) => at !== null && at >= x.from && at <= x.to) ?? list[0]
  if (!s) return null
  // On a verse page, carry on from the verse after this one. On a chapter page, start where the reader is, unless the
  // session is nearly over there.
  const here = at === null || at < s.from || at > s.to ? s.from : surface === 'verse' ? Math.min(s.to, at + 1) : s.to - at < 3 ? s.from : at
  const minutes = Math.max(1, Math.round((s.minutes * (s.to - here + 1)) / (s.to - s.from + 1)))
  return (
    <Shell title={surface === 'gita_hub' ? t.hub : t[surface === 'verse' ? 'verse' : 'chapter']} line={t.line(s.title, here, s.to)}>
      <a className="sx-btn sx-btn--primary sx-btn--sm of-btn" href={`${sessionUrl(s.chapter, s.n, lang)}?from=${here}&play=1`} data-mp-location={`offer_${surface}_listen`}>
        <Play /> {t.btn(minutes)}
      </a>
    </Shell>
  )
}

export function VideoOffer({ lang, data, surface }: CardProps) {
  if (!data.video) return null
  return (
    <div className="of-video">
      <p className="of-title">{offersCopy(lang).video.title}</p>
      {/* Schema is on the page's own video, further down. */}
      <VideoFigure video={data.video} location={`offer_${surface}_video`} caption={captionFor(data.video, lang)} ld={false} />
    </div>
  )
}

export function BioMakerOffer({ signal, lang, copiedId }: CardProps) {
  const t = offersCopy(lang).bio_maker
  const [open, setOpen] = useState(false)
  if (open) return <BioMakerHere startId={copiedId} />
  const copied = signal === 'copied'
  return (
    <Shell title={copied ? t.copied : t.browsing} line={copied ? t.copiedLine : t.browsingLine}>
      <button type="button" className="sx-btn sx-btn--primary sx-btn--sm of-btn" onClick={() => setOpen(true)}>
        {copied ? t.copiedBtn : t.browsingBtn}
      </button>
    </Shell>
  )
}

export const CARDS = { reels: ReelsOffer, listen: ListenOffer, video: VideoOffer, bio_maker: BioMakerOffer }
