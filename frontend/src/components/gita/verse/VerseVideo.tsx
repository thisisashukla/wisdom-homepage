/**
 * The Wisdom videos that cite this verse (lib/videos CITES), low on the page. One shows as a player, the best match:
 * the page's language first, then videos built around this verse. The others stay folded under it.
 * An offer (components/offers) may bring the first one up beside the meaning; this block then steps aside.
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
  en: { head: 'Watch', more: (n: number) => (n === 1 ? 'One more video on this verse' : `${n} more videos on this verse`) },
  hi: { head: 'वीडियो देखें', more: (n: number) => `इस श्लोक पर ${n} और वीडियो` },
} as const

export default function VerseVideo({ chapter, verse, lang }: { chapter: number; verse: number; lang: 'en' | 'hi' }) {
  const videos = verseVideos(chapter, verse, lang)
  if (!videos.length) return null
  const loc = `verse_${lang === 'hi' ? 'hi_' : ''}${chapter}_${verse}_video`
  const { head, more } = COPY[lang]
  return (
    <section className="vp-video of-home-video" aria-label={head} data-mp-section={loc}>
      <h2 className="vp-sechead">{head}</h2>
      {videos.length > 1 ? (
        <VideoShelf videos={videos} location={loc} lang={lang} numbered={false} foldLabel={more(videos.length - 1)} />
      ) : (
        <VideoFigure video={videos[0]} location={loc} caption={captionFor(videos[0], lang)} />
      )}
    </section>
  )
}
