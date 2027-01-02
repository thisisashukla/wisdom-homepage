'use client'

/**
 * A list of Wisdom YouTube videos: one player (VideoFigure) with the videos listed under it.
 * Tapping a row swaps that video into the player and starts it. Renders VideoObject schema for
 * every video. Tracking lives in VideoFigure: a row tap arrives as Video Played
 * { trigger: 'list', position }, a thumbnail play as { trigger: 'thumbnail' }.
 * With numbered={false} it lists separate videos (verse pages) instead of a series.
 *
 *   <VideoShelf videos={MANAS_SERIES} location="ramayana_compare_manas" lang="hi" />
 */

import { useState } from 'react'
import { captionFor, shortTitle, VIDEOS, type Video, type VideoKey, videoLd, youtubeThumbSmall } from '@/lib/videos'
import JsonLd from './JsonLd'
import VideoFigure from './VideoFigure'
import './site.css'

export type VideoShelfProps = {
  videos: VideoKey[]
  location: string
  /** Language of the page the shelf sits on (labels, and captions for videos in another language) */
  lang?: 'en' | 'hi'
  /** Episodes of one series ("Episode 3 · 5:23") or a list of separate videos ("5:23 · Hindi") */
  numbered?: boolean
  /** Keeps the list closed behind this label ("3 more videos"), so only one video shows. */
  foldLabel?: string
  className?: string
}

const minutes = (iso: string) => {
  const m = /PT(?:(\d+)M)?(?:(\d+)S)?/.exec(iso)
  const total = Number(m?.[1] ?? 0) * 60 + Number(m?.[2] ?? 0)
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`
}

export default function VideoShelf({ videos, location, lang = 'en', numbered = true, foldLabel, className }: VideoShelfProps) {
  const [current, setCurrent] = useState(0)
  // Bumped on each row tap so the player remounts and starts the chosen video.
  const [plays, setPlays] = useState(0)
  const epLabel = lang === 'hi' ? 'एपिसोड' : 'Episode'
  const langLabel = { en: 'English', hi: lang === 'hi' ? 'हिंदी' : 'Hindi' }

  const pick = (i: number) => {
    if (i === current && plays > 0) return
    setCurrent(i)
    setPlays((n) => n + 1)
  }

  const list = (
      <ol className="sx-vshelf-list" lang={lang}>
        {videos.map((key, i) => {
          const v: Video = VIDEOS[key]
          return (
            <li key={key}>
              <button type="button" className="sx-vshelf-item" aria-current={i === current ? 'true' : undefined} onClick={() => pick(i)}>
                <img src={youtubeThumbSmall(v.id)} alt="" width={160} height={90} loading="lazy" decoding="async" />
                <span className="sx-vshelf-text">
                  <span className="sx-vshelf-kicker">
                    {numbered ? `${epLabel} ${i + 1} · ${minutes(v.duration)}` : [minutes(v.duration), v.lang !== lang && langLabel[v.lang]].filter(Boolean).join(' · ')}
                  </span>
                  <span className="sx-vshelf-title" lang={v.lang}>{shortTitle(key)}</span>
                </span>
              </button>
            </li>
          )
        })}
      </ol>
  )

  return (
    <div className={['sx-vshelf', className].filter(Boolean).join(' ')}>
      <VideoFigure
        key={`${videos[current]}_${plays}`}
        video={videos[current]}
        location={location}
        position={current + 1}
        caption={captionFor(videos[current], lang)}
        ld={false}
        autoPlay={plays > 0}
      />
      {foldLabel ? (
        <details className="sx-vshelf-fold" data-mp-disclosure="more_videos">
          <summary>{foldLabel}</summary>
          {list}
        </details>
      ) : (
        list
      )}
      {videos.map((key) => (
        <JsonLd key={key} data={videoLd(VIDEOS[key])} />
      ))}
    </div>
  )
}
