import type { Metadata } from 'next'
import PageTracker from '@/components/BlogTracker'
import { Faq, GameLauncher, GitaBridge, JsonLd, LinkCards, NextStep, PageHero, Section, VerseCard } from '@/components/site'
import { chapterUrl, getVerse, sanskritPadas, verseUrl } from '@/lib/gita'
import { NEXT } from '@/lib/funnels/mahabharata/next'
import { PATHS, graph } from '@/lib/funnels/mahabharata/seo'
import { AUTHOR_LD, ORG_ID, abs, pageMeta } from '@/lib/seo'
import '@/components/funnels/mahabharata/mbh.css'

const PAGE_KEY = 'mbh-kurukshetra-game'
const PATH = PATHS.game
const SLUG = 'kurukshetra'
const ART = '/assets/kurukshetra-game-arjuna-chariot.webp'
const OG = '/og/kurukshetra-game.webp'
const DESC =
  'Play a free Mahabharat game in your browser. Stand on Arjuna’s chariot, draw the bow and call on three divya astras. No download, on phone or computer.'

export const metadata: Metadata = pageMeta({
  title: 'Mahabharat Game Online: Play as Arjuna, Free | Wisdom',
  description: DESC,
  path: PATH,
  ogImage: OG,
  type: 'website',
})

const HANDS = [
  { t: 'Turn', d: 'Move the mouse, or slide a thumb. Arjuna turns with you, all the way round. They come from every side.' },
  { t: 'Draw', d: 'Press and hold. He takes aim and the field slows while your focus lasts. A full draw goes through a shield.' },
  { t: 'Let go', d: 'Release as the ring closes. After that, the arrow is on its own.' },
  { t: 'Step', d: 'Wait for the orange ring to close, then step. If the arrow comes from behind, turn and face it.' },
]

/** What each weapon does in the text (K. M. Ganguli's section numbers), and what you do with it. */
const ASTRAS = [
  { t: 'Vayavyastra, the wind', d: 'Their arrows hide the sky. Call the wind and watch men and shafts blow away like dry leaves, as they do in Drona Parva 19.' },
  { t: 'Tvashtrastra, the many Arjunas', d: 'Fill the field with your own likeness. In Drona Parva 19 the soldiers strike each other, each sure he has found Arjuna.' },
  { t: 'Nagastra, the serpents', d: 'Bind their feet and take your time. In Karna Parva 53 the warriors stand like stone with snakes around their legs.' },
]

const FAQ = [
  { q: 'Where can I play a Mahabharat game online for free?', a: 'Right here. Kurukshetra opens in your browser on this page. There is nothing to download, no account and no ads.' },
  { q: 'Can I play on my phone?', a: 'Yes. It runs in the browser on Android phones, iPhones, tablets and computers. Slide a thumb to turn, hold to draw, and step aside with the other. It loads about 5 MB the first time.' },
  { q: 'Does Krishna fight?', a: 'No. In the Mahabharata he promises not to take up a weapon in this war, and he drives Arjuna’s chariot. In the game he holds the reins, and nothing on the field can touch him.' },
  { q: 'What comes from the Mahabharata, and what did you make up?', a: 'The white horses, the two conches and Hanuman on the banner come from chapter 1 of the Bhagavad Gita (1.14, 1.15 and 1.20). What the three astras do comes from the Drona and Karna Parvas, and so does the moment Krishna presses the chariot into the earth to save Arjuna (Karna Parva 90). The five waves, the score and Krishna’s advice on which astra to use are ours. In the text Arjuna chooses them himself.' },
  { q: 'Did Arjuna want this battle?', a: 'He put his bow down before it began. Chapter 1 of the Gita ends with him sitting in the chariot, unable to fight (1.47). The rest of the Gita is what Krishna says to him.' },
  { q: 'What was the game of dice in the Mahabharat called?', a: 'The text calls it dyuta, Sanskrit for gambling, played with aksha, or dice. Many people today picture it as chaupar or pachisi, though the Mahabharat does not describe a board like theirs. Shakuni throws for Duryodhana in the Sabha Parva, and Yudhishthira loses everything. The war you step into here grows out of that day.' },
  { q: 'Was this game made with AI?', a: 'Yes. Ankur Shukla made it with Claude, an AI model. The AI wrote the code and shaped the figures and their movement. The ground and sky are scans of real places, and the conch is a recording of a real shell horn. The battle itself runs on fixed rules, and no AI chats with you or writes scenes as you play.' },
]

export default async function Page() {
  const conch = await getVerse(1, 15)
  if (!conch) throw new Error('[kurukshetra] Gita 1.15 missing')
  const ld = graph({
    '@type': ['VideoGame', 'WebApplication'],
    '@id': `${abs(PATH)}#game`,
    name: 'Kurukshetra',
    alternateName: ['Kurukshetra: Play as Arjuna', 'Mahabharat game online'],
    description: DESC,
    url: abs(PATH),
    image: abs(OG),
    screenshot: abs(ART),
    genre: ['Action', 'Archery', 'Mythology'],
    gamePlatform: ['Web browser', 'Android', 'iOS', 'Windows', 'macOS'],
    applicationCategory: 'GameApplication',
    operatingSystem: 'Any',
    browserRequirements: 'Needs a browser with WebGL 2',
    playMode: 'SinglePlayer',
    numberOfPlayers: { '@type': 'QuantitativeValue', value: 1 },
    character: [
      { '@type': 'Person', name: 'Arjuna' },
      { '@type': 'Person', name: 'Krishna' },
    ],
    about: { '@type': 'Book', name: 'Mahabharata', alternateName: 'Mahabharat', sameAs: 'https://en.wikipedia.org/wiki/Mahabharata' },
    author: AUTHOR_LD,
    datePublished: '2026-12-29',
    dateModified: '2026-12-30',
    mainEntityOfPage: abs(PATH),
    inLanguage: 'en',
    isAccessibleForFree: true,
    offers: { '@type': 'Offer', price: 0, priceCurrency: 'INR' },
    publisher: { '@id': ORG_ID },
  })
  return (
    <>
      <JsonLd data={ld} />
      <PageTracker pageName="Kurukshetra Game" />
      <main className="fx-mbh" lang="en">
        <PageHero
          crumbs={[
            { label: 'Mahabharata', href: PATHS.hub },
            { label: 'Kurukshetra', href: PATH },
          ]}
          eyebrow="A free Mahabharat game"
          title="Play the Mahabharat as Arjuna"
          sub="Kurukshetra, sunset. Krishna has the reins and the conches sound. Breathe, draw, and let go."
          facts={['Free', 'No download', 'Phone or computer', 'Best with sound']}
          art={{ src: ART, alt: 'Arjuna with his bow on a gold chariot at sunset, Krishna driving four white horses toward the army', width: 1600, height: 900, position: '58% 50%' }}
          below={
            <div className="sx-actions">
              <GameLauncher slug={SLUG} label="Step onto the field" title="Kurukshetra, a Mahabharata game" />
            </div>
          }
        />

        <Section spacing="tight">
          <div className="sx-prose rv">
            <p id="quick-answer">
              Kurukshetra is a free 3D Mahabharat game you play in the browser, with nothing to download. You stand on the chariot behind Arjuna
              while Krishna drives faster with every wave. Turn to face archers, spearmen, elephants and war chariots on every side, and hold the field through five waves until the sun goes
              down. It plays on phones and computers, and the astras you call on do what they do in the Mahabharata.
            </p>
          </div>
        </Section>

        <Section tone="band" track="how_to_play" title="Take the bow slowly">
          <ol className="mb-hands" data-stagger="60">
            {HANDS.map((h) => (
              <li key={h.t} className="rv">
                <h3>{h.t}</h3>
                <p>{h.d}</p>
              </li>
            ))}
          </ol>
        </Section>

        <Section track="astras" title="Three astras Krishna may name" intro="Fell three men without a wound and he tells you which one to call. Press Space, or tap the one that glows. Fell five and it comes at full power.">
          <ol className="mb-hands" data-stagger="60">
            {ASTRAS.map((a) => (
              <li key={a.t} className="rv">
                <h3>{a.t}</h3>
                <p>{a.d}</p>
              </li>
            ))}
          </ol>
        </Section>

        <Section tone="band" track="conches" width="narrow" title="The sound before the first arrow" intro="Listen for the two conches when the chariot rolls out. Sanjaya names them in the first chapter of the Gita.">
          <VerseCard
            rv
            original={sanskritPadas(conch.sanskrit)}
            meaning={conch.englishTranslation}
            source="Sanjaya · Bhagavad Gita 1.15"
            sourceHref={verseUrl(1, 15)}
          />
        </Section>

        <Section track="let_go" width="narrow" title="When the arrow has left your hand">
          <div className="rv">
            <GitaBridge
              href={verseUrl(2, 47)}
              location="kurukshetra_let_go"
              label="You have a right to action alone, never to its fruits (2.47)"
              why="You can steady your breath and your aim. Where the arrow lands is out of your hands. Notice what that feels like, then read what Krishna says about it."
            />
          </div>
        </Section>

        <Section tone="band" track="faq" title="Before you step on" width="narrow">
          <Faq items={FAQ} />
        </Section>

        <Section track="related" title="Stay on the field a little longer">
          <LinkCards
            columns={3}
            items={[
              { href: chapterUrl(1), title: 'Read chapter 1', body: 'Arjuna looks across the field, sees his own people, and cannot go on.', location: 'kurukshetra_related' },
              { href: PATHS.gita, title: 'Where the Gita sits', body: 'Find the moment in the war when everything stops and two people talk.', location: 'kurukshetra_related' },
              { href: PATHS.character('karna'), title: 'Meet Karna', body: 'Stand on the other side for a while, with the man Arjuna had to face.', location: 'kurukshetra_related' },
            ]}
          />
        </Section>

        <Section tone="band" track="next_step" title={NEXT.en.head} width="narrow">
          <div className="rv">
            <NextStep locale="en" pageKey={PAGE_KEY} placement="end" copy={NEXT.en.copy} />
          </div>
        </Section>
      </main>
    </>
  )
}
