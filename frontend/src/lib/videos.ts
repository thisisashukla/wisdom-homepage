/**
 * Wisdom's own long-form YouTube videos (youtube.com/@wisdomquotesapp), one entry each.
 * Pages embed one with <VideoFigure video="overthinking" location="..." /> (components/site),
 * which renders the thumbnail, the player, the caption and the VideoObject schema from the
 * entry here. A series renders with <VideoShelf videos={[...]} />.
 *
 * Where each video shows up:
 *  - CITES: every verse a video cites links to it from its verse page (EN + HI), via VerseVideo
 *  - CHAPTER_VIDEO: chapter pages (/gita/chapter/c and the Hindi twin)
 *  - THEME_VIDEO: /gita-for/<slug> (theme plans and the older Gita-for pages)
 *  - hand-placed in blogs, the Hanuman Chalisa hub and /ramayana/valmiki-vs-tulsidas
 */

export type VideoLang = 'en' | 'hi'

export type Video = {
  /** YouTube video id */
  id: string
  /** The title as it reads on YouTube */
  title: string
  /** Schema description: what the viewer will feel or take away (in the video's language) */
  description: string
  /** ISO 8601 */
  uploadDate: string
  /** ISO 8601 duration */
  duration: string
  /** Spoken language of the video */
  lang: VideoLang
  /** Figure caption under the player, in the video's language */
  caption: string
  /** Short label for lists and shelves */
  short?: string
}

export const VIDEOS = {
  overthinking: {
    id: 'gQNhD4W8hHY',
    title: 'How to Stop Overthinking | Bhagavad Gita (What Krishna Told Arjuna)',
    description:
      'Arjuna tells Krishna his mind is as hard to hold as the wind, and Krishna agrees with him. Sit with Gita 6.34, 6.35 and 6.5, Hanuman on his worst night in Lanka, and five small practices to try tonight when the thoughts will not stop.',
    uploadDate: '2026-11-09T05:10:28-08:00',
    duration: 'PT11M15S',
    lang: 'en',
    caption: "Watch: why you can't stop overthinking, and what Krishna told Arjuna",
  },
  overthinkingFocus: {
    id: 'NKUfRmAuGrM',
    title: "Bhagavad Gita on Overthinking: It's Not a Focus Problem",
    description:
      'Arjuna uses four words for a restless mind, and Krishna answers with two: abhyasa and vairagya. See what each one asks of you, watch Hanuman climb out of despair in Lanka, and take five small things to try tonight.',
    uploadDate: '2026-11-12T08:33:41-08:00',
    duration: 'PT9M36S',
    lang: 'en',
    caption: 'Watch: a mind that keeps running, and the two words Krishna gives Arjuna',
  },
  procrastination: {
    id: 'MBVUXJDutmQ',
    title: 'How to Stop Procrastination and Laziness | Bhagavad Gita (What Krishna Told Arjuna)',
    description:
      'Arjuna asks why a person does wrong even when he does not want to, as if dragged by force. Krishna names the pull in Gita 3.36 to 3.43, the same one that keeps you scrolling at 2 a.m., and shows where to start the fight tonight.',
    uploadDate: '2026-11-14T23:39:21-08:00',
    duration: 'PT7M22S',
    lang: 'en',
    caption: 'Watch: why you put off what you care about, from Gita 3.36 to 3.43',
  },
  quitting: {
    id: '43ct8QQmfSU',
    title: 'Feel Like Quitting Everything? What Krishna Told Arjuna | Bhagavad Gita Chapter 3 (Karma Yoga)',
    description:
      'Arjuna wanted to walk away, and Chapter 3 is what Krishna told him. Hear why no one stops acting even after quitting (3.5), why Krishna still works though he needs nothing (3.22), and how to tell when a job really should be left.',
    uploadDate: '2026-11-18T04:30:09-08:00',
    duration: 'PT5M58S',
    lang: 'en',
    caption: 'Watch: feel like quitting everything? Krishna answers in Chapter 3',
  },
  quittingHi: {
    id: 'QM5ndCScO80',
    title: 'Job छोड़ दूँ? पहले Gita 3.5 सुन लो | Bhagavad Gita Ch 3',
    description:
      'अर्जुन भी सब छोड़ना चाहते थे। गीता 3.5 और 3.22 में कृष्ण बताते हैं कि काम से छुट्टी होती ही नहीं, और उन्हें कुछ नहीं चाहिए फिर भी वो काम क्यों करते हैं। साथ में: job कब छोड़नी चाहिए, और कैसे।',
    uploadDate: '2026-11-28T22:30:28-08:00',
    duration: 'PT2M59S',
    lang: 'hi',
    caption: 'देखें: Job छोड़ दूँ? पहले गीता 3.5 सुन लो',
  },
  burnout: {
    id: 'O3pjHfQQCCE',
    title: "How to Deal With Burnout: Krishna's Forgotten Rule | Bhagavad Gita 6.17",
    description:
      'Krishna says yoga is not for the one who never stops: not too much food or too little, not too much sleep or none (6.16). Then he gives four dials for a measured life (6.17). Find the one dial to turn tonight.',
    uploadDate: '2026-11-20T04:30:04-08:00',
    duration: 'PT5M25S',
    lang: 'en',
    caption: "Watch: running on empty? Krishna's four dials in Gita 6.17",
  },
  burnoutHi: {
    id: 'JUkmcnVCXiY',
    title: 'रात 1 बजे तक काम? कृष्ण इसे योग नहीं मानते | Bhagavad Gita 6.16',
    description:
      'गीता 6.16 में कृष्ण 4 तरह के लोगों के लिए योग नहीं मानते, और उनमें दो वो हैं जो रुकते ही नहीं। गीता 6.17 के 4 dials से समझिए कि आज रात कौन सा एक dial घुमाना है।',
    uploadDate: '2026-11-27T22:30:09-08:00',
    duration: 'PT2M47S',
    lang: 'hi',
    caption: 'देखें: रात 1 बजे तक काम? गीता 6.16 और 6.17',
  },
  givingUp: {
    id: 'tzfABwkoVKA',
    title: 'When You Feel Like Giving Up | What Hanuman Did in Lanka (Bhagavad Gita 6.5)',
    description:
      'Even Hanuman almost gave up. He searched all of Lanka, found nothing and was ready to quit, until one sentence to himself sent him to the Ashoka grove. Krishna put the same truth into Gita 6.5: lift yourself by yourself.',
    uploadDate: '2026-11-26T03:35:18-08:00',
    duration: 'PT4M47S',
    lang: 'en',
    caption: 'Watch: when you feel like giving up, what Hanuman did in Lanka (Gita 6.5)',
  },
  givingUpHi: {
    id: '-mATTcULeSQ',
    title: 'हनुमान जी भी Give Up करने वाले थे… फिर क्या हुआ? | Sundar Kand',
    description:
      'लंका में पूरी रात खोजने पर भी सीता जी नहीं मिलीं, और हनुमान जी हार मानने वाले थे। फिर खुद से कही एक बात उन्हें अशोक वाटिका तक ले गई। गीता 6.5 में कृष्ण यही कहते हैं: खुद को खुद ऊपर उठाओ।',
    uploadDate: '2026-11-27T08:33:26-08:00',
    duration: 'PT2M52S',
    lang: 'hi',
    caption: 'देखें: हनुमान जी भी give up करने वाले थे, फिर क्या हुआ?',
  },
  judgment: {
    id: 'ftFxd5jJLM8',
    title: 'How to Stop Worrying What People Think | Bhagavad Gita on "Log Kya Kahenge"',
    description:
      'Krishna uses "what will people say" on Arjuna in Gita 2.34, then spends the rest of the Gita teaching him to weigh praise and blame the same (12.18 to 19). Four practices to loosen the grip of other people\'s opinions, including the tortoise of 2.58.',
    uploadDate: '2026-11-22T04:30:26-08:00',
    duration: 'PT4M58S',
    lang: 'en',
    caption: 'Watch: log kya kahenge? How Krishna answers it (Gita 2.34, 12.18)',
  },
  chapter1Hi: {
    id: 'gXg_KXbnIjw',
    title: 'Bhagwad Gita Chapter 1 | From Vishaad to Yoga',
    description:
      'कुरुक्षेत्र में अपनों को सामने देखकर अर्जुन का मन टूट जाता है, और यहीं से गीता शुरू होती है। पहले अध्याय, अर्जुन विषाद योग, की पूरी कहानी: विषाद से योग तक।',
    uploadDate: '2024-02-17T18:30:19-08:00',
    duration: 'PT9M',
    lang: 'hi',
    caption: 'देखें: अध्याय 1, विषाद से योग तक',
  },
  chapter2Hi: {
    id: '2H3IEmXBRZc',
    title: 'Bhagwad Gita Chapter 2 | Krishna’s 5 Step Answer',
    description:
      'दूसरे अध्याय में कृष्ण अर्जुन को पाँच कदमों में जवाब देते हैं: प्रेरणा, दृष्टि, स्पष्टता, स्थिरता और प्रयोग। पूरे अध्याय को एक साथ समझिए।',
    uploadDate: '2024-03-07T18:30:01-08:00',
    duration: 'PT9M58S',
    lang: 'hi',
    caption: 'देखें: अध्याय 2, कृष्ण का पाँच कदम वाला जवाब',
  },
  manas1: {
    id: 'JtAxn-YZpC8',
    title: 'Ramcharitmanas Summarised | Hindi | Episode 1',
    description: 'बालकांड की शुरुआत: मंगलाचरण, गुरु वंदना और संत वंदना। तुलसीदास जी रामकथा से पहले किसे प्रणाम करते हैं, और क्यों।',
    uploadDate: '2024-01-28T10:22:25-08:00',
    duration: 'PT2M19S',
    lang: 'hi',
    caption: 'देखें: रामचरितमानस, एपिसोड 1',
    short: 'मंगलाचरण और गुरु वंदना',
  },
  manas2: {
    id: 'AaKg1t1S9K8',
    title: 'Tulsidas Ji Ne Bure Logo ki Vandana Kyu Ki? Ramcharitmanas Summarised | Hindi | Episode 2',
    description: 'तुलसीदास जी ने संतों के साथ दुष्टों की भी वंदना क्यों की? कीचड़ में कमल से लेकर संगति के असर तक, बालकांड की चौपाइयाँ।',
    uploadDate: '2024-01-31T00:18:48-08:00',
    duration: 'PT3M32S',
    lang: 'hi',
    caption: 'देखें: रामचरितमानस, एपिसोड 2',
    short: 'दुष्टों की भी वंदना क्यों?',
  },
  manas3: {
    id: 'unTP9jcfVjM',
    title: 'Tulsidas ki Vinamrata Apko Bhavuk Kar Degi | Ramcharitmanas Summarised | Hindi | Episode 3',
    description: 'तुलसीदास जी की विनम्रता: हर जीव में सियाराम को देखना, और अपनी कविता को राम के नाम के सहारे छोड़ देना।',
    uploadDate: '2024-02-02T18:51:06-08:00',
    duration: 'PT5M23S',
    lang: 'hi',
    caption: 'देखें: रामचरितमानस, एपिसोड 3',
    short: 'तुलसीदास जी की विनम्रता',
  },
  manas4: {
    id: '1tu6JkznwiQ',
    title: 'Shiv, Parvati, Kavion ki Vandana | Ramcharitmanas Summarised | Hindi | Episode 4',
    description: 'शिव, पार्वती और कवियों की वंदना: तुलसीदास जी किन्हें प्रणाम करते हैं, और उनकी विनती में क्या माँगते हैं।',
    uploadDate: '2024-02-07T17:30:01-08:00',
    duration: 'PT4M3S',
    lang: 'hi',
    caption: 'देखें: रामचरितमानस, एपिसोड 4',
    short: 'शिव, पार्वती और कवियों की वंदना',
  },
  manas5: {
    id: 'vWWDqtJyczg',
    title: 'Kalyug me Ram se bhi Badi Shakti Kaun Si Hai? Ramcharitmanas Summarised | Hindi | Episode 5',
    description: 'सीताराम धाम परिकर वंदना और राम नाम वंदना: तुलसीदास जी कलियुग में राम नाम को राम से भी बड़ा क्यों कहते हैं।',
    uploadDate: '2024-02-11T17:30:31-08:00',
    duration: 'PT6M16S',
    lang: 'hi',
    caption: 'देखें: रामचरितमानस, एपिसोड 5',
    short: 'राम नाम की महिमा',
  },
  manas6: {
    id: 'WsDnK-2JbCc',
    title: 'Ek Sundar Sarovar | Ramcharitmanas Summarised | Hindi | Episode 6',
    description: 'मानस सरोवर: तुलसीदास जी रामचरितमानस को चार घाटों और सात सीढ़ियों वाली झील की तरह बताते हैं, जिसमें चौपाइयाँ और दोहे कमल हैं।',
    uploadDate: '2024-02-24T20:41:12-08:00',
    duration: 'PT8M10S',
    lang: 'hi',
    caption: 'देखें: रामचरितमानस, एपिसोड 6',
    short: 'मानस सरोवर',
  },
  manas7: {
    id: 'YUy2o5irOz4',
    title: 'Why did Sati Pray for Death? Ramcharitmanas Summarised | Hindi | Episode 7',
    description: 'सती ने मृत्यु की प्रार्थना क्यों की? शिव और सती का संवाद, दक्ष का यज्ञ, और इस कथा में छिपी सीख।',
    uploadDate: '2024-03-20T05:06:44-07:00',
    duration: 'PT9M21S',
    lang: 'hi',
    caption: 'देखें: रामचरितमानस, एपिसोड 7',
    short: 'सती ने मृत्यु क्यों माँगी?',
  },
} satisfies Record<string, Video>

export type VideoKey = keyof typeof VIDEOS

/** Ramcharitmanas Summarised, in episode order. */
export const MANAS_SERIES: VideoKey[] = ['manas1', 'manas2', 'manas3', 'manas4', 'manas5', 'manas6', 'manas7']

/** Theme plan / Gita-for slug -> the video shown on /gita-for/<slug>. */
export const THEME_VIDEO: Partial<Record<string, VideoKey>> = {
  overthinking: 'overthinking',
  stress: 'burnout',
  'cant-sleep': 'burnout',
  'losing-hope': 'givingUp',
  comparison: 'judgment',
  'family-problems': 'judgment',
  'decision-making': 'quitting',
}

type ByLang = Partial<Record<VideoLang, VideoKey>>

const range = (c: number, from: number, to: number) => Array.from({ length: to - from + 1 }, (_, i) => `${c}.${from + i}`)

/**
 * Every Gita verse each video cites ("c.v"), taken from the video's description (chapters,
 * "Verses in this video" and Sources). The two 2024 chapter videos walk their whole chapter.
 * Each cited verse's page links to the video.
 */
const CITES: Partial<Record<VideoKey, string[]>> = {
  overthinking: ['2.41', '2.62', '2.63', '2.67', '6.5', '6.17', '6.19', '6.23', '6.26', '6.34', '6.35', '6.40'],
  overthinkingFocus: ['2.62', '2.63', '6.5', '6.17', '6.19', '6.23', '6.26', '6.34', '6.35', '6.38', '6.40'],
  procrastination: range(3, 36, 43),
  quitting: ['1.21', '2.49', '3.1', '3.2', '3.5', '3.6', '3.8', '3.9', '3.19', '3.20', '3.21', '3.22', '3.23', '3.24', '3.25', '3.31'],
  quittingHi: ['1.21', '3.1', '3.5', '3.6', '3.9', '3.20', '3.21', '3.22', '3.23'],
  burnout: ['2.14', '2.47', '6.5', '6.16', '6.17', '18.37', '18.38'],
  burnoutHi: ['2.47', '6.16', '6.17', '18.37', '18.38'],
  givingUp: ['1.20', '6.5', '6.6'],
  givingUpHi: ['6.5', '6.6'],
  judgment: ['1.44', '2.34', '2.35', '2.36', '2.38', '2.47', '2.56', '2.58', '6.7', '12.18', '12.19', '14.24', '14.25', '18.73'],
  chapter1Hi: range(1, 1, 47),
  chapter2Hi: range(2, 1, 72),
}

/** The verses each video is built around; these pages list the video first. */
const FOCUS: Partial<Record<VideoKey, string[]>> = {
  overthinking: ['6.34', '6.35'],
  overthinkingFocus: ['6.19', '6.26', '2.62', '2.63'],
  procrastination: range(3, 36, 43),
  quitting: ['3.1', '3.5', '3.6', '3.20', '3.21', '3.22', '3.23', '3.24', '3.25'],
  quittingHi: ['3.1', '3.5', '3.6', '3.20', '3.22'],
  burnout: ['6.16', '6.17', '18.38'],
  burnoutHi: ['6.16', '6.17', '18.38'],
  givingUp: ['6.5', '6.6'],
  givingUpHi: ['6.5', '6.6'],
  judgment: ['2.34', '2.35', '2.36', '12.18', '12.19'],
}

const VIDEO_ORDER = Object.keys(VIDEOS) as VideoKey[]

/**
 * Videos that cite this verse, in the order a verse page lists them: the page's language
 * first, then videos built around the verse before ones that pass through it.
 */
export function verseVideos(chapter: number, verse: number, lang: VideoLang): VideoKey[] {
  const ref = `${chapter}.${verse}`
  const rank = (k: VideoKey) =>
    (VIDEOS[k].lang === lang ? 0 : 2) + (FOCUS[k]?.includes(ref) ? 0 : 1) + VIDEO_ORDER.indexOf(k) / 100
  return VIDEO_ORDER.filter((k) => CITES[k]?.includes(ref)).sort((a, b) => rank(a) - rank(b))
}

/** Chapter -> the video shown on the chapter page, per page language. */
const CHAPTER_VIDEO: Record<number, ByLang> = {
  1: { en: 'chapter1Hi', hi: 'chapter1Hi' },
  2: { en: 'chapter2Hi', hi: 'chapter2Hi' },
  3: { en: 'quitting', hi: 'quittingHi' },
  6: { en: 'overthinking', hi: 'givingUpHi' },
}

/** A Hindi page falls back to the English video when there is no Hindi one. */
export const chapterVideo = (chapter: number, lang: VideoLang): VideoKey | undefined => {
  const m = CHAPTER_VIDEO[chapter]
  return m?.[lang] ?? (lang === 'hi' ? m?.en : undefined)
}

/** Title without the channel suffix ("How to Stop Overthinking"). */
export const shortTitle = (key: VideoKey) => {
  const v: Video = VIDEOS[key]
  return v.short ?? v.title.split('|')[0].trim()
}

/** Caption for a video shown on a page in another language ("Watch in Hindi: …"). */
export function captionFor(key: VideoKey, pageLang: VideoLang): string {
  const v: Video = VIDEOS[key]
  if (v.lang === pageLang) return v.caption
  if (pageLang === 'en') return `Watch in Hindi: ${shortTitle(key)}`
  return `English में देखें: ${shortTitle(key)}`
}

export const youtubeWatchUrl = (id: string) => `https://www.youtube.com/watch?v=${id}`
export const youtubeThumb = (id: string) => `https://i.ytimg.com/vi_webp/${id}/maxresdefault.webp`
export const youtubeThumbSmall = (id: string) => `https://i.ytimg.com/vi_webp/${id}/mqdefault.webp`
export const youtubeEmbedUrl = (id: string) =>
  `https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0&playsinline=1`

export const videoLd = (v: Video) => ({
  '@context': 'https://schema.org',
  '@type': 'VideoObject',
  name: v.title,
  description: v.description,
  thumbnailUrl: [youtubeThumb(v.id), `https://i.ytimg.com/vi_webp/${v.id}/hqdefault.webp`],
  uploadDate: v.uploadDate,
  duration: v.duration,
  contentUrl: youtubeWatchUrl(v.id),
  embedUrl: `https://www.youtube.com/embed/${v.id}`,
  inLanguage: v.lang,
  publisher: { '@type': 'Organization', name: 'Wisdom', logo: { '@type': 'ImageObject', url: 'https://wisdomquotes.in/assets/new-light-logo.webp' } },
})
