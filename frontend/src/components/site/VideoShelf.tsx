'use client'

/**
 * A series of Wisdom YouTube videos: one player (VideoFigure) with the episodes listed under it.
 * Tapping an episode swaps it into the player and starts it. Renders VideoObject schema for
 * every episode. Event: Video Played { item_id, item_type: 'video', location: <location>_ep_<n> }
 * (the first play of the opening episode comes from VideoFigure as <location>).
 * With numbered={false} it lists separate videos (verse pages) instead of a series.
 *
 *   <VideoShelf videos={MANAS_SERIES} location="ramayana_compare_manas" lang="hi" />
 */

import { useState } from 'react'
import { EVENTS } from '@/lib/analytics/events'
import { trackEvent } from '@/lib/mixpanel'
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
  className?: string
}

const minutes = (iso: string) => {
  const m = /PT(?:(\d+)M)?(?:(\d+)S)?/.exec(iso)
  const total = Number(m?.[1] ?? 0) * 60 + Number(m?.[2] ?? 0)
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`
}

export default function VideoShelf({ videos, location, lang = 'en', numbered = true, className }: VideoShelfProps) {
  const [current, setCurrent] = useState(0)
  const [picked, setPicked] = useState(false)
  const epLabel = lang === 'hi' ? 'एपिसोड' : 'Episode'
  const langLabel = { en: 'English', hi: lang === 'hi' ? 'हिंदी' : 'Hindi' }

  const pick = (i: number) => {
    const v: Video = VIDEOS[videos[i]]
    setCurrent(i)
    setPicked(true)
    trackEvent(EVENTS.VideoPlayed, { item_id: v.id, item_type: 'video', location: `${location}_ep_${i + 1}` })
  }

  return (
    <div className={['sx-vshelf', className].filter(Boolean).join(' ')}>
      <VideoFigure key={videos[current]} video={videos[current]} location={location} caption={captionFor(videos[current], lang)} ld={false} autoPlay={picked} />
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
      {videos.map((key) => (
        <JsonLd key={key} data={videoLd(VIDEOS[key])} />
      ))}
    </div>
  )
}
