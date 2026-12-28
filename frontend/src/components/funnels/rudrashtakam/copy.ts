import type { LinkCard } from '@/components/site/LinkCards'
import type { FaqItem } from '@/lib/seo'
import type { Locale } from '@/lib/locale'

type Copy = {
  title: string
  description: string
  crumb: string
  eyebrow: string
  h1: string
  quick: string
  facts: string[]
  read: string
  other: string
  textTitle: string
  textIntro: string
  words: string
  storyTitle: string
  story: string[]
  howTitle: string
  how: string[]
  bridge: { href: string; label: string; why: string }
  faqTitle: string
  faq: FaqItem[]
  related: LinkCard[]
  sources: string
}

/** Festival date checked for India: Mahashivratri 2027 is Saturday, 6 March. Update each year. */
export const COPY: Record<Locale, Copy> = {
  en: {
    title: 'Rudrashtakam Lyrics with Meaning, Word by Word | Wisdom',
    description:
      'Rudrashtakam (Namamisham ishana nirvana rupam) in Sanskrit and English letters: all 8 verses and the closing verse, each with its meaning and key words.',
    crumb: 'Rudrashtakam',
    eyebrow: 'Tulsidas, Ramcharitmanas, Uttarkand',
    h1: 'Rudrashtakam: lyrics and meaning',
    quick:
      'The Rudrashtakam is an eight-verse Sanskrit hymn to Shiva by Goswami Tulsidas. It begins “Namamisham ishana nirvana rupam” and comes near the end of the Ramcharitmanas, where a guru sings it to ask Shiva to forgive his student.',
    facts: ['8 verses and a closing verse', 'In Sanskrit', 'Read on Mahashivratri, 6 March 2027'],
    read: 'Read all 8 verses',
    other: 'हिंदी में अर्थ',
    textTitle: 'The full text, with meaning',
    textIntro: 'Switch to English letters if you do not read Devanagari. Open the words under a verse to see how the meaning is built.',
    words: 'Key words',
    storyTitle: 'Who sings it, and why',
    story: [
      'In the Uttarkand, the crow Kakbhushundi tells Garuda about one of his earlier births. He lived in Ujjain, was devoted to Shiva, and was proud. His guru was gentle and kept correcting him, and he came to resent it. One day, praying in the Shiva temple, he saw his guru come in and did not get up to greet him.',
      'The guru said nothing. Shiva did. A voice from the temple cursed the student to be born as a snake and then to go through many births. The guru was the one who had been insulted, and he was the one who was shaken. He folded his hands and sang these eight verses.',
      'Shiva was pleased and told him to ask for a boon. The guru asked for devotion, and for mercy on the student. The births stayed, but Shiva took the pain out of them and let the student keep what he had learned. That is why the last verse says Shiva is pleased with whoever recites this with devotion.',
    ],
    howTitle: 'When and how to recite it',
    how: [
      'People recite it on Mahashivratri, on Mondays, through the month of Shravan, and at the evening aarti in many Shiva temples. The hymn itself sets no day, no count and no rule. Verse 8 says so plainly: I do not know yoga, or japa, or how to worship.',
      'Every quarter has twelve syllables in the same beat, short, long, long, four times over: na-mā-mī, śa-mī-śā, na-nir-vā, ṇa-rū-paṃ. The metre is called bhujangaprayata, the way a snake moves. Say it slowly in that beat and the long words come apart on their own.',
      'To learn it, take one verse a day for eight days, and read the meaning before you repeat the sound.',
    ],
    bridge: {
      href: '/gita/chapter/9/verse/26',
      label: 'Read Bhagavad Gita 9.26',
      why: 'Verse 8 offers a bow because it has nothing else to give. Krishna says the same is enough: a leaf, a flower, a fruit or water, given with love.',
    },
    faqTitle: 'Questions people ask',
    faq: [
      { q: 'Who wrote the Rudrashtakam?', a: 'Goswami Tulsidas, in the Ramcharitmanas. The Manas is in Awadhi, but he wrote this hymn in Sanskrit. In the story, the guru of Kakbhushundi’s earlier birth is the one who sings it.' },
      { q: 'Where is it in the Ramcharitmanas?', a: 'In the Uttarkand, the seventh and last book, between doha 107 and doha 108 in the common numbering. Some editions number the dohas a little differently.' },
      { q: 'What does “Namamisham ishana nirvana rupam” mean?', a: 'Ishana, I bow to you, the Lord whose very form is liberation. Namami is “I bow”, isham is “the Lord”, Ishana is a name of Shiva, and nirvana rupam is “whose form is freedom”.' },
      { q: 'How many verses does it have?', a: 'Eight, which is what ashtakam means, and then a closing verse in a different metre. The closing verse says who sang the hymn and that Shiva is pleased with those who recite it with devotion.' },
      { q: 'What are the benefits of reciting it?', a: 'The text makes one promise: Shambhu is pleased with those who recite it with devotion. Specific claims about money, health or enemies come from later custom and are not in the hymn.' },
      { q: 'When is Mahashivratri in 2027?', a: 'Saturday, 6 March 2027, in India. Outside India the night can fall on a different date, so check a panchang for your city.' },
      { q: 'Who can recite it?', a: 'Anyone. The hymn sets no condition on who may read it, and verse 8 is spoken by someone who says he does not know how to worship.' },
    ],
    related: [
      { href: '/hanuman-chalisa', title: 'Hanuman Chalisa with meaning', body: 'Also by Tulsidas: all 43 lines', location: 'rudrashtakam_chalisa' },
      { href: '/ramayana', title: 'Ramayana, scene by scene', body: 'What Valmiki and Tulsidas each say', location: 'rudrashtakam_ramayana' },
      { href: '/ram-shalaka', title: 'Shri Ram Shalaka', body: 'The question grid from the Ramcharitmanas', location: 'rudrashtakam_shalaka' },
      { href: '/blogs/gayatri-mantra-meaning', title: 'Gayatri Mantra, word by word', body: 'Rig Veda 3.62.10', location: 'rudrashtakam_gayatri' },
    ],
    sources:
      'Text: Goswami Tulsidas, Ramcharitmanas, Uttarkand, in its common reading. Printed copies differ in how they join words and in a few letters. The English and Hindi meanings and the word notes are Wisdom’s own, edited by Ankur Shukla.',
  },
  hi: {
    title: 'रुद्राष्टकम् अर्थ सहित: नमामीशमीशान निर्वाणरूपं | Wisdom',
    description:
      'श्री रुद्राष्टकम् के आठों श्लोक और फलश्रुति, हर श्लोक का सरल हिंदी अर्थ और शब्दार्थ। नमामीशमीशान निर्वाणरूपं, देवनागरी और रोमन दोनों में।',
    crumb: 'रुद्राष्टकम्',
    eyebrow: 'तुलसीदास, रामचरितमानस, उत्तरकांड',
    h1: 'रुद्राष्टकम् अर्थ सहित',
    quick:
      'रुद्राष्टकम् भगवान शिव की आठ श्लोकों की संस्कृत स्तुति है, जिसे गोस्वामी तुलसीदास ने लिखा। यह “नमामीशमीशान निर्वाणरूपं” से शुरू होती है और रामचरितमानस के उत्तरकांड में आती है, जहाँ एक गुरु अपने शिष्य को क्षमा दिलाने के लिए इसे गाते हैं।',
    facts: ['आठ श्लोक और फलश्रुति', 'भाषा संस्कृत', 'महाशिवरात्रि, 6 मार्च 2027'],
    read: 'आठों श्लोक पढ़ें',
    other: 'Meaning in English',
    textTitle: 'पूरा पाठ, अर्थ के साथ',
    textIntro: 'रोमन में पढ़ना हो तो लिपि बदल लें। हर श्लोक के नीचे मुख्य शब्दों का अर्थ भी है।',
    words: 'शब्दार्थ',
    storyTitle: 'इसे कौन गाता है, और क्यों',
    story: [
      'उत्तरकांड में काकभुशुंडि गरुड़ को अपने एक पुराने जन्म की बात बताते हैं। वे उज्जैन में रहते थे, शिव के भक्त थे, और घमंडी थे। उनके गुरु कोमल स्वभाव के थे और उन्हें समझाते रहते थे, पर शिष्य को यह चुभता था। एक दिन वे शिव मंदिर में जप कर रहे थे। गुरु आए, और वे उठकर प्रणाम करने को खड़े नहीं हुए।',
      'गुरु ने कुछ नहीं कहा। पर शिव से यह सहा नहीं गया। मंदिर से वाणी आई और शिष्य को साँप होने और फिर अनेक जन्म लेने का शाप मिला। अपमान गुरु का हुआ था, और काँप भी गुरु ही उठे। उन्होंने हाथ जोड़े और ये आठ श्लोक गाए।',
      'शिव प्रसन्न हुए और वर माँगने को कहा। गुरु ने भक्ति माँगी, और शिष्य पर दया। जन्म तो रहे, पर शिव ने उनका कष्ट हर लिया और शिष्य का ज्ञान बना रहने दिया। इसीलिए आखिरी श्लोक कहता है कि जो इसे भक्ति से पढ़ते हैं, शंभु उन पर प्रसन्न होते हैं।',
    ],
    howTitle: 'कब और कैसे पढ़ें',
    how: [
      'लोग इसे महाशिवरात्रि पर, सोमवार को, सावन में और कई शिव मंदिरों की संध्या आरती में पढ़ते हैं। स्तुति अपनी ओर से न कोई दिन तय करती है, न गिनती, न नियम। आठवाँ श्लोक साफ़ कहता है: मुझे न योग आता है, न जप, न पूजा।',
      'हर चरण में बारह अक्षर हैं और लय एक ही है, लघु गुरु गुरु, चार बार: न-मा-मी, श-मी-शा, न-निर्-वा, ण-रू-पं। इस छंद का नाम भुजंगप्रयात है, यानी साँप की चाल। इसी लय में धीरे धीरे बोलें, लंबे शब्द अपने आप खुलने लगते हैं।',
      'याद करना हो तो आठ दिन तक रोज़ एक श्लोक लें, और दोहराने से पहले उसका अर्थ पढ़ लें।',
    ],
    bridge: {
      href: '/hi/gita/chapter/9/verse/26',
      label: 'भगवद गीता 9.26 पढ़ें',
      why: 'आठवें श्लोक में देने को बस एक प्रणाम है। श्रीकृष्ण भी कहते हैं कि प्रेम से दिया पत्ता, फूल, फल या जल ही बहुत है।',
    },
    faqTitle: 'लोग अक्सर पूछते हैं',
    faq: [
      { q: 'रुद्राष्टकम् किसने लिखा?', a: 'गोस्वामी तुलसीदास ने, रामचरितमानस में। मानस अवधी में है, पर यह स्तुति उन्होंने संस्कृत में लिखी। कथा में इसे काकभुशुंडि के पुराने जन्म के गुरु गाते हैं।' },
      { q: 'रामचरितमानस में यह कहाँ है?', a: 'सातवें और आखिरी सोपान उत्तरकांड में, प्रचलित क्रम में दोहा 107 और 108 के बीच। कुछ प्रतियों में दोहों की संख्या थोड़ी अलग है।' },
      { q: '“नमामीशमीशान निर्वाणरूपं” का अर्थ क्या है?', a: 'हे ईशान, मैं आपको नमन करता हूँ, आपका रूप ही मोक्ष है। नमामि यानी नमन करता हूँ, ईशम् यानी ईश्वर को, ईशान शिव का नाम है, और निर्वाणरूपं यानी जिनका रूप ही मुक्ति है।' },
      { q: 'रुद्राष्टकम् में कितने श्लोक हैं?', a: 'आठ। अष्टकम् का अर्थ ही है आठ का समूह। उसके बाद दूसरे छंद में एक फलश्रुति है, जो बताती है कि स्तुति किसने गाई और शिव किन पर प्रसन्न होते हैं।' },
      { q: 'रुद्राष्टकम् पढ़ने से क्या लाभ है?', a: 'पाठ में एक ही बात कही गई है: जो इसे भक्ति से पढ़ते हैं, शंभु उन पर प्रसन्न होते हैं। धन, रोग या शत्रु से जुड़े दावे बाद की मान्यताएँ हैं, इस स्तुति में नहीं हैं।' },
      { q: 'महाशिवरात्रि 2027 कब है?', a: 'भारत में शनिवार, 6 मार्च 2027 को। भारत से बाहर तिथि एक दिन अलग हो सकती है, इसलिए अपने शहर का पंचांग देख लें।' },
      { q: 'इसे कौन पढ़ सकता है?', a: 'कोई भी। स्तुति पढ़ने वाले पर कोई शर्त नहीं रखती, और आठवें श्लोक में बोलने वाला खुद कहता है कि उसे पूजा करनी नहीं आती।' },
    ],
    related: [
      { href: '/hi/hanuman-chalisa', title: 'हनुमान चालीसा अर्थ सहित', body: 'तुलसीदास की ही रचना, सभी 43 पंक्तियाँ', location: 'rudrashtakam_chalisa' },
      { href: '/hi/ram-shalaka', title: 'श्रीराम शलाका प्रश्नावली', body: 'रामचरितमानस की नौ चौपाइयाँ', location: 'rudrashtakam_shalaka' },
      { href: '/hi/kabir-ke-dohe', title: 'कबीर के दोहे अर्थ सहित', body: 'पचास दोहे, उनके अपने शब्दों में', location: 'rudrashtakam_kabir' },
      { href: '/hi/gita', title: 'भगवद गीता हिंदी में', body: 'सभी 700 श्लोक, अर्थ के साथ', location: 'rudrashtakam_gita' },
    ],
    sources:
      'मूल पाठ: गोस्वामी तुलसीदास, रामचरितमानस, उत्तरकांड, प्रचलित पाठ। छपी प्रतियों में शब्दों को जोड़ने और कुछ अक्षरों में फ़र्क मिलता है। हिंदी और अंग्रेज़ी अर्थ और शब्दार्थ Wisdom के अपने हैं, अंकुर शुक्ला के संपादन में।',
  },
}
