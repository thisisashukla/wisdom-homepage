import type { Metadata } from 'next'
import PageTracker from '@/components/BlogTracker'
import { Faq, GameLauncher, GitaBridge, JsonLd, LinkCards, NextStep, PageHero, Section, VerseCard } from '@/components/site'
import { chapterUrl, getVerse, sanskritPadas, verseUrl } from '@/lib/gita'
import { NEXT } from '@/lib/funnels/mahabharata/next'
import { PATHS, graph } from '@/lib/funnels/mahabharata/seo'
import { ORG_ID, abs, pageMeta } from '@/lib/seo'
import '@/components/funnels/mahabharata/mbh.css'

const PAGE_KEY = 'mbh-kurukshetra-game'
const PATH = PATHS.game
const SLUG = 'kurukshetra'
const ART = '/assets/kurukshetra-game-arjuna-chariot.webp'
const OG = '/og/kurukshetra-game.webp'
const DESC =
  'Stand on the chariot behind Arjuna, hear Krishna sound the conch, and draw the bow at sunset. A free Mahabharata game that opens in your browser.'

export const metadata: Metadata = pageMeta({
  title: 'Kurukshetra: Play as Arjuna, a Free Mahabharata Game | Wisdom',
  description: DESC,
  path: PATH,
  ogImage: OG,
  type: 'website',
})

const HANDS = [
  { t: 'Look', d: 'Move the mouse, or slide a thumb anywhere on the screen. The aim moves with you until you let go.' },
  { t: 'Draw', d: 'Press and hold. A short draw is a quick arrow. A full draw goes through a shield.' },
  { t: 'Let go', d: 'Release as the ring closes. After that, the arrow is on its own.' },
  { t: 'Move', d: 'Wait for the orange ring to close, then step. Tap the arrows on a phone, or use A and D.' },
  { t: 'Call an astra', d: 'Fell three men without a wound and Krishna names a divya astra. Press Space, or tap it.' },
]

const FAQ = [
  { q: 'Can I play on my phone?', a: 'Yes, on a phone, tablet or computer, straight from the browser. There is nothing to install. It loads about 5 MB on a phone, so the first time is easier on Wi-Fi.' },
  { q: 'Is it free?', a: 'Yes. No account and no ads.' },
  { q: 'Does Krishna fight?', a: 'No. In the Mahabharata he promises not to take up a weapon in this war, and he drives Arjuna’s chariot. In the game he holds the reins, and nothing on the field can touch him.' },
  { q: 'What comes from the Mahabharata, and what did you make up?', a: 'The white horses, the two conches and their names, and Hanuman on the banner come from chapter 1 of the Bhagavad Gita (1.14, 1.15 and 1.20). The five waves, the score and the way the fight unfolds are ours.' },
  { q: 'Did Arjuna want this battle?', a: 'He put his bow down before it began. Chapter 1 of the Gita ends with him sitting in the chariot, unable to fight (1.47). The rest of the Gita is what Krishna says to him.' },
]

export default async function Page() {
  const conch = await getVerse(1, 15)
  if (!conch) throw new Error('[kurukshetra] Gita 1.15 missing')
  const ld = graph({
    '@type': 'VideoGame',
    name: 'Kurukshetra',
    description: DESC,
    url: abs(PATH),
    image: abs(OG),
    genre: 'Action',
    gamePlatform: 'Web browser',
    applicationCategory: 'Game',
    operatingSystem: 'Any',
    playMode: 'SinglePlayer',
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
          eyebrow="A Mahabharata game"
          title="Kurukshetra: play as Arjuna"
          sub="Krishna has the reins. The conches sound. Breathe, draw, and let go."
          facts={['Free', 'A few minutes', 'Best with sound']}
          art={{ src: ART, alt: 'Arjuna with his bow on a gold chariot at sunset, Krishna driving four white horses toward the army', width: 1600, height: 900, position: '58% 50%' }}
          below={
            <div className="sx-actions">
              <GameLauncher slug={SLUG} label="Step onto the field" title="Kurukshetra, a Mahabharata game" />
            </div>
          }
        />

        <Section track="how_to_play" title="Take the bow slowly">
          <ol className="mb-hands" data-stagger="60">
            {HANDS.map((h) => (
              <li key={h.t} className="rv">
                <h3>{h.t}</h3>
                <p>{h.d}</p>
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
