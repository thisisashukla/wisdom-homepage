/**
 * A chapter's painting at card size. The originals are 200 to 400 KB each; these are about 15 KB (phones) and 60 KB.
 * Files: public/assets/thumbs/chapter<N>-320.webp and -640.webp, made from public/assets/chapter<N>.webp.
 *
 *   <ChapterThumb chapter={3} className="gita-card-art-img" phone="88px" />
 */
import { chapterImage } from '@/lib/gita'

export default function ChapterThumb({ chapter, className, phone = '88px', wide = '340px' }: { chapter: number; className?: string; phone?: string; wide?: string }) {
  const at = (w: number) => `/assets/thumbs/chapter${chapter}-${w}.webp`
  return (
    <img
      className={className}
      src={at(640)}
      srcSet={`${at(320)} 320w, ${at(640)} 640w`}
      sizes={`(max-width: 640px) ${phone}, ${wide}`}
      alt={chapterImage(chapter).alt}
      loading="lazy"
      decoding="async"
    />
  )
}
