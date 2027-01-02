import type { Locale } from '@/lib/locale'

const COPY = {
  en: {
    close: 'Not now',
    reels: {
      chapter: 'See it happen',
      verse: 'See this verse happen',
      hub: 'Not sure where to begin?',
      hubLine: 'Begin where the story does. A blind king, two armies, and the best archer alive putting down his bow.',
      hubBtn: 'Watch Chapter 1',
      btn: (ref: string, sec: number) => `Watch ${ref}, ${sec} seconds`,
      resume: (ref: string) => `Carry on from ${ref}`,
    },
    listen: {
      chapter: 'Rest your eyes and keep going',
      verse: 'Let the next ones be read to you',
      hub: 'Not sure where to begin?',
      line: (title: string, from: number, to: number) => `${title}. ${from === to ? `Verse ${to}` : `Verses ${from} to ${to}`}, chanted and then explained.`,
      btn: (min: number) => `Listen, ${min} min`,
    },
    video: { title: 'Stay with this verse a little longer' },
    bio_maker: {
      copied: 'Make it yours',
      copiedLine: 'Add your name, your city or a symbol to the line you just copied.',
      copiedBtn: 'Finish my bio',
      browsing: 'Still looking for the one?',
      browsingLine: 'Pick how you want to come across and see a line that fits.',
      browsingBtn: 'Find my line',
    },
  },
  hi: {
    close: 'अभी नहीं',
    reels: {
      chapter: 'इसे होते हुए देखिए',
      verse: 'इस श्लोक को होते हुए देखिए',
      hub: 'समझ नहीं आ रहा कहाँ से शुरू करें?',
      hubLine: 'जहाँ से कहानी शुरू होती है, वहीं से। एक अंधा राजा, दो सेनाएँ, और धनुष रख देता सबसे बड़ा धनुर्धर।',
      hubBtn: 'अध्याय 1 देखिए',
      btn: (ref: string, sec: number) => `${ref} देखिए, ${sec} सेकंड`,
      resume: (ref: string) => `${ref} से आगे देखिए`,
    },
    listen: {
      chapter: 'आँखों को आराम दीजिए, सुनते हुए चलिए',
      verse: 'अगले श्लोक सुनते हुए चलिए',
      hub: 'समझ नहीं आ रहा कहाँ से शुरू करें?',
      line: (title: string, from: number, to: number) => `${title}। ${from === to ? `श्लोक ${to}` : `श्लोक ${from} से ${to}`}, पाठ और फिर अर्थ।`,
      btn: (min: number) => `सुनिए, ${min} मिनट`,
    },
    video: { title: 'इस श्लोक के साथ थोड़ा और ठहरिए' },
    bio_maker: {
      copied: 'इसे अपना बनाइए',
      copiedLine: 'जो श्लोक आपने कॉपी किया, उसमें अपना नाम, शहर या कोई चिह्न जोड़िए।',
      copiedBtn: 'मेरा बायो पूरा करें',
      browsing: 'अभी मन का श्लोक नहीं मिला?',
      browsingLine: 'चुनिए कि आप कैसे दिखना चाहते हैं, और उसके लिए सही श्लोक देखिए।',
      browsingBtn: 'मेरा श्लोक ढूँढें',
    },
  },
} satisfies Record<Locale, unknown>

export const offersCopy = (lang: Locale) => COPY[lang] as (typeof COPY)['en']
