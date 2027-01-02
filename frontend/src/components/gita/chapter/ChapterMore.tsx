/**
 * Below the verses: the quiet home of everything else a chapter has (summary, best known verses, listening sessions, reels, the long
 * video, where it sits in the reading plans, who translated it). Anything new for a chapter page goes here; if readers
 * may want it sooner, add it to the offers (lib/offers.ts) as well. Server component, both languages.
 */
import type { GitaLang } from '@/lib/gitaUrls'
import { THIRTY_DAYS } from '@/lib/readingPlans'
import { reelsFor } from '@/lib/reels'
import { captionFor, chapterVideo } from '@/lib/videos'
import ChapterThumb from '@/components/gita/ChapterThumb'
import { ChapterListenStrip } from '@/components/listen/ListenLinks'
import ReelsShelf from '@/components/reels/ReelsShelf'
import LinkCards, { type LinkCard } from '@/components/site/LinkCards'
import VideoFigure from '@/components/site/VideoFigure'
import './chapter.css'

type Props = { chapter: number; lang: GitaLang; gist?: string; famous: LinkCard[]; credit: string }

export default function ChapterMore({ chapter, lang, gist, famous, credit }: Props) {
  const hi = lang === 'hi'
  const video = chapterVideo(chapter, lang)
  const days = THIRTY_DAYS.filter((d) => d.span.ch === chapter).map((d) => d.day)
  const first = days[0]
  const last = days[days.length - 1]
  return (
    <div className="ch-more" lang={lang}>
      {gist && (
        <section aria-labelledby="ch-gist">
          <h2 className="gita-h2 ch-h2" id="ch-gist">{hi ? 'अध्याय का सार' : 'The chapter in brief'}</h2>
          <figure className="gita-chapter-hero ch-art"><ChapterThumb chapter={chapter} phone="100vw" wide="640px" /></figure>
          <p className="ch-gist">{gist}</p>
        </section>
      )}
      {famous.length > 0 && (
        <section aria-labelledby="ch-famous">
          <h2 className="gita-h2 ch-h2" id="ch-famous">{hi ? 'इस अध्याय के प्रसिद्ध श्लोक' : 'Famous verses of this chapter'}</h2>
          <LinkCards columns={3} items={famous} />
        </section>
      )}
      <ChapterListenStrip chapter={chapter} lang={lang} />
      {reelsFor(chapter).length > 0 && <ReelsShelf chapter={chapter} lang={lang} />}
      {video && <VideoFigure video={video} location={`chapter_${hi ? 'hi_' : ''}${chapter}_video`} caption={captionFor(video, lang)} />}
      {!hi && (
        <p className="ch-note">
          Reading a chapter a day? This is day {chapter} of 18.{' '}
          <a href={`/read-gita-in-18-days#day-${chapter}`} data-mp-location={`chapter_${chapter}_read18`}>
            {chapter === 18 ? 'Chapter 18 falls on Gita Jayanti in the 18-day plan' : 'See the 18-day plan'}
          </a>
          . In <a href={`/bhagavad-gita-in-30-days#day-${first}`} data-mp-location={`chapter_${chapter}_read30`}>the Gita in 30 days</a>{' '}
          it is {first === last ? `day ${first}` : `days ${first} to ${last}`}.
        </p>
      )}
      <p className="ch-note">
        {credit} <a href="/methodology">{hi ? 'यह कैसे बनता है' : 'How we work'}</a>
      </p>
    </div>
  )
}
