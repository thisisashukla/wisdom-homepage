/**
 * Every Wisdom video that cites this verse (lib/videos CITES), under the meaning. One video
 * shows as a player; several show as a player with the others listed under it, the page's
 * language first and videos built around this verse ahead of ones that pass through it.
 *
 *   <VerseVideo chapter={6} verse={5} lang="en" />
 *
 * Server component; renders nothing for verses no video cites.
 * Events come from VideoFigure (Video Played / Video Opened), location verse_<c>_<v>_video or
 * verse_hi_<c>_<v>_video, with position for the row in a list.
 */
import VideoFigure from '@/components/site/VideoFigure'
import VideoShelf from '@/components/site/VideoShelf'
import { captionFor, verseVideos } from '@/lib/videos'
import './verse.css'

const COPY = {
  en: { one: 'Watch', many: (n: number) => `Watch: ${n} videos on this verse` },
  hi: { one: 'वीडियो देखें', many: (n: number) => `इस श्लोक पर ${n} वीडियो` },
} as const

export default function VerseVideo({ chapter, verse, lang }: { chapter: number; verse: number; lang: 'en' | 'hi' }) {
  const videos = verseVideos(chapter, verse, lang)
  if (!videos.length) return null
  const loc = `verse_${lang === 'hi' ? 'hi_' : ''}${chapter}_${verse}_video`
  const head = videos.length > 1 ? COPY[lang].many(videos.length) : COPY[lang].one
  return (
    <section className="vp-video" aria-label={head} data-mp-section={loc}>
      <h2 className="vp-sechead">{head}</h2>
      {videos.length > 1 ? (
        <VideoShelf videos={videos} location={loc} lang={lang} numbered={false} />
      ) : (
        <VideoFigure video={videos[0]} location={loc} caption={captionFor(videos[0], lang)} />
      )}
    </section>
  )
}
