'use client'

/**
 * The one way the site shows a Wisdom YouTube video. Framed like the blogs' header image
 * (rounded card, gold hairline border, italic caption strip). Shows the thumbnail until the
 * reader presses play, so no YouTube script loads before then; the player is the
 * privacy-enhanced (youtube-nocookie) embed. Renders VideoObject schema from lib/videos.ts.
 *
 * Every video tap is tracked here, through trackVideo (lib/mixpanel), and nowhere else:
 *   Video Played  { trigger: 'thumbnail' }  play pressed on the thumbnail
 *   Video Played  { trigger: 'list' }       started from a VideoShelf row (autoPlay)
 *   Video Opened  { trigger: 'youtube_link' } the "YouTube ↗" link in the caption
 * with item_id, item_type 'video', video_key, video_title, video_lang, video_duration,
 * location and position. Pages and other components never call Mixpanel for videos.
 */

import { useEffect, useRef, useState } from 'react'
import { trackVideo } from '@/lib/mixpanel'
import { VIDEOS, type Video, type VideoKey, videoLd, youtubeEmbedUrl, youtubeThumb, youtubeWatchUrl } from '@/lib/videos'
import JsonLd from './JsonLd'
import './site.css'

export type VideoFigureProps = {
  video: VideoKey
  /** Where on the page the video sits, for analytics ("theme_overthinking_video") */
  location: string
  /** Overrides the caption in lib/videos.ts */
  caption?: string
  /** VideoObject JSON-LD; turn off if the page already lists this video */
  ld?: boolean
  /** Load the thumbnail eagerly when the video sits near the top of the page */
  priority?: boolean
  /** Start with the player open. Only for a play the reader asked for (a VideoShelf row tap). */
  autoPlay?: boolean
  /** 1-based row when the video sits in a list (VideoShelf) */
  position?: number
  className?: string
}

export default function VideoFigure({ video, location, caption, ld = true, priority = false, autoPlay = false, position, className }: VideoFigureProps) {
  const v: Video = VIDEOS[video]
  const [playing, setPlaying] = useState(autoPlay)
  const tracked = { key: video, id: v.id, title: v.title, lang: v.lang, duration: v.duration }

  // A shelf mounts the figure with autoPlay after a row tap: count that play once.
  const autoTracked = useRef(false)
  useEffect(() => {
    if (!autoPlay || autoTracked.current) return
    autoTracked.current = true
    trackVideo('played', tracked, { location, trigger: 'list', position })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const play = () => {
    setPlaying(true)
    trackVideo('played', tracked, { location, trigger: 'thumbnail', position })
  }

  return (
    <figure className={['sx-video', className].filter(Boolean).join(' ')}>
      <div className="sx-video-frame">
        {playing ? (
          <iframe
            src={youtubeEmbedUrl(v.id)}
            title={v.title}
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
            referrerPolicy="strict-origin-when-cross-origin"
            allowFullScreen
          />
        ) : (
          <button type="button" className="sx-video-play" onClick={play} aria-label={`Play video: ${v.title}`}>
            <img src={youtubeThumb(v.id)} alt="" width={1280} height={720} loading={priority ? 'eager' : 'lazy'} decoding="async" />
            <span className="sx-video-icon" aria-hidden="true">
              <svg viewBox="0 0 24 24" width="26" height="26"><path d="M8 5.5v13l10.5-6.5z" fill="currentColor" /></svg>
            </span>
          </button>
        )}
      </div>
      <figcaption>
        <span lang={!caption || caption === v.caption ? v.lang : undefined}>{caption ?? v.caption}</span>
        <a
          href={youtubeWatchUrl(v.id)}
          target="_blank"
          rel="noopener"
          data-mp-tracked
          onClick={() => trackVideo('opened', tracked, { location, trigger: 'youtube_link', position })}
        >
          YouTube ↗
        </a>
      </figcaption>
      {ld && <JsonLd data={videoLd(v)} />}
    </figure>
  )
}
