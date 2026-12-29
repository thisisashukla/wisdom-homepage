import type { Metadata } from 'next'
import PageTracker from '@/components/BlogTracker'
import { Faq, GitaBridge, JsonLd, LinkCards, NextStep, PageHero, Section } from '@/components/site'
import FamilyTree, { type TreeLine } from '@/components/funnels/mahabharata/FamilyTree'
import FamilyList from '@/components/funnels/mahabharata/FamilyList'
import { PEOPLE, ROWS } from '@/lib/funnels/mahabharata/family'
import { PARVAS } from '@/lib/funnels/mahabharata/parvas'
import { CHARACTERS } from '@/lib/funnels/mahabharata/characters'
import { domIdOf, heroVerseOf, line } from '@/lib/funnels/mahabharata/lines'
import { NEXT } from '@/lib/funnels/mahabharata/next'
import { PATHS, articleLd, graph, meta, ogImage } from '@/lib/funnels/mahabharata/seo'
import { abs } from '@/lib/seo'
import '@/components/funnels/mahabharata/mbh.css'

const PAGE_KEY = 'mbh-hub'
const PATH = PATHS.hub
const CARD = 'mbh-3-314-119'
const TITLE = 'Mahabharata: Family Tree, Characters and the Gita'
const DESC =
  "The Mahabharata's 18 books in brief, the Kuru family and who fought on which side, the people who matter, and where the Bhagavad Gita sits."

export const metadata: Metadata = meta({ title: TITLE, description: DESC, path: PATH, cardId: CARD })

const FAQ = [
  { q: 'Is the Mahabharata a true story?', a: 'The epic calls itself itihasa, "so it was". Many in the tradition read it as history; scholars differ on what memory of real events lies behind it. We present the text and the tradition and leave that question open.' },
  { q: 'Who wrote the Mahabharata?', a: 'Tradition names the sage Vyasa, who is also a character: grandfather of both the Pandavas and the Kauravas. The Adi Parva says Ganesha wrote it down as Vyasa recited. Vaishampayana tells it at King Janamejaya\'s sacrifice, and the bard Ugrashravas retells it in the Naimisha forest. Scholars describe a text that grew over a long time.' },
  { q: 'Is the Mahabharata longer than the Bible?', a: 'Yes, by a wide margin. Tradition calls it the collection of a hundred thousand verses. K. M. Ganguli\'s complete English translation runs past two million words; the King James Bible has under 800,000.' },
  { q: 'Who are the 100 Kauravas?', a: 'Gandhari\'s hundred sons with Dhritarashtra, led by Duryodhana and Duhshasana, and one daughter, Duhshala. The Adi Parva lists all hundred names. Dhritarashtra also had a son, Yuyutsu, by a woman who served the queen; he crossed to the Pandava side on the first day.' },
  { q: 'Is Ashwatthama still alive?', a: 'In the Sauptika Parva, after his night raid on the sleeping camp, Krishna curses him to wander the earth for three thousand years, alone and in pain. Popular tradition counts him among the chiranjivis, the long-lived ones. The epic does not say where he is now.' },
  { q: 'Where is the Bhagavad Gita in the Mahabharata?', a: 'In the Bhishma Parva, the sixth book: chapters 23 to 40 in the Pune critical edition, 25 to 42 in the vulgate. Sanjaya tells it to the blind king Dhritarashtra.' },
  { q: 'Why did Karna side with Duryodhana?', a: 'He tells Krishna: the charioteer\'s family raised him, and Duryodhana stood by him for thirteen years. Not for the whole earth could he make those bonds false (MBh 5.141.12).' },
]

export default function Page() {
  const lines: Record<string, TreeLine> = {}
  for (const p of PEOPLE) {
    if (!p.lineId) continue
    const l = line(p.lineId)
    lines[p.lineId] = { deva: l.deva, iast: l.iast, en: l.en, ref: l.ref, speaker: l.speaker.en, anchor: domIdOf(l.id) }
  }
  const ld = graph(
    articleLd({ headline: 'The Mahabharata: family tree, characters and where the Gita sits', description: DESC, path: PATH, image: ogImage(CARD), about: 'Mahabharata' }),
    {
      '@type': 'ItemList',
      name: 'The eighteen books of the Mahabharata',
      itemListElement: PARVAS.map((p) => ({ '@type': 'ListItem', position: p.n, name: p.name, description: p.summary, ...(p.href ? { url: abs(p.href) } : {}) })),
    },
  )
  return (
    <>
      <JsonLd data={ld} />
      <PageTracker pageName="Mahabharata Hub" />
      <main className="fx-mbh" lang="en">
        <PageHero
          crumbs={[{ label: 'Mahabharata', href: PATH }]}
          eyebrow="Vyasa’s epic of the Kuru family"
          title="The Mahabharata"
          facts={['18 books', 'The Gita is in book six']}
          actions={[{ href: '#tree', label: 'Pull a thread in the family tree', location: 'hub_hero_tree' }]}
          verse={heroVerseOf('mbh.3.314.119')}
        />

        <Section spacing="tight">
          <div className="sx-prose rv">
            <p id="quick-answer">
              The Mahabharata is a Sanskrit epic in eighteen books about one family, the Kurus, and the war between its two branches. Tradition names
              the sage Vyasa as its author; he is also grandfather to both sides. The Bhagavad Gita sits in book six, and its lines echo elsewhere:
              Vidura speaks Gita 16.21 word for word (MBh 5.33.73).
            </p>
          </div>
        </Section>

        <Section
          tone="band"
          id="tree"
          track="family_tree"
          title="Pull a thread"
          intro="Pick someone you know from the story and follow their family out from there, then see who stood on which side on the first day of the war."
        >
          <FamilyTree people={PEOPLE} rows={ROWS} lines={lines} />
          <FamilyList />
        </Section>

        <Section track="start_here" title="Start here">
          <LinkCards
            columns={3}
            items={[
              { href: PATHS.gita, title: 'Where the Gita sits', body: 'Book six, chapters 23 to 40, told by Sanjaya after Bhishma falls.', location: 'hub_start_gita' },
              { href: PATHS.yaksha, title: <>The Yaksha&apos;s questions</>, body: 'What is heavier than the earth? Yudhishthira’s answers, and a chance to try your own.', location: 'hub_start_yaksha' },
              { href: PATHS.game, title: 'Play the Mahabharat as Arjuna', body: 'A free game in your browser. Hear the conches, draw the bow, and hold your nerve as the sun goes down.', location: 'hub_start_game' },
              { href: PATHS.quotes, title: '25 lines from the Mahabharata', body: 'Lines people still quote, and the moment in the story each one comes from.', location: 'hub_start_quotes' },
            ]}
          />
        </Section>

        <Section tone="band" track="characters" title="Six people and the choice each one made">
          <LinkCards
            columns={3}
            items={CHARACTERS.map((c) => ({ href: PATHS.character(c.slug), title: c.name, body: c.choice.moment, location: 'hub_characters' }))}
          />
        </Section>

        <Section
          id="books"
          track="parvas"
          title="The eighteen books"
          intro={<>Each book in a few lines, so you know where you are in the story.</>}
        >
          <ol className="mb-parvas" data-stagger="40">
            {PARVAS.map((p) => (
              <li key={p.n} className="mb-parva rv" data-held={p.held ? '' : undefined} data-gita={p.gita ? '' : undefined}>
                <span className="mb-parva-n" aria-hidden="true">
                  {p.n}
                </span>
                <div>
                  <h3>
                    {p.href ? <a href={p.href}>{p.name}</a> : p.name} <span lang="hi">{p.hi}</span>
                  </h3>
                  <p>{p.summary}</p>
                  {p.held && <span className="mb-parva-tag">Sanskrit here</span>}
                  {p.gita && (
                    <p className="mb-parva-gita">
                      <GitaBridge variant="inline" href="/gita" location="hub_parvas" label="Read the Bhagavad Gita" />
                    </p>
                  )}
                </div>
              </li>
            ))}
          </ol>
        </Section>

        <Section tone="band" track="screen" title="If you came here from a series" width="narrow">
          <div className="sx-prose rv">
            <p>
              BR Chopra&apos;s Mahabharat (1988), the Star Plus serial (2013) and Kurukshetra, the animated series on Netflix since October 2025,
              all draw on these books, closely in places and freely in others. Kurukshetra tells the war in 18 episodes, each from one
              warrior&apos;s side. If a character from the screen stayed with you, find them in the family above and read what the Sanskrit has them say.
            </p>
          </div>
        </Section>

        <Section track="faq" title="Questions people ask" width="narrow">
          <Faq items={FAQ} />
        </Section>

        <Section tone="band" track="next_step" title={NEXT.en.head} width="narrow">
          <div className="rv">
            <NextStep locale="en" pageKey={PAGE_KEY} placement="end" copy={NEXT.en.copy} />
          </div>
        </Section>

        <Section className="mb-method" title="Sources and method" width="narrow">
          <p>
            The family tree uses only well-established relations. Divine fathers and mothers the epic leaves unnamed are given in words, never as
            names on the tree. Lines come from the Sanskrit we hold for books 3, 5, 12, 13 and 14, a southern-recension text whose numbering runs
            close to the Kumbhakonam edition. The English is Wisdom&apos;s own, read with Nilakantha&apos;s commentary, with K. M. Ganguli&apos;s
            public-domain translation consulted.
          </p>
          <p>Wisdom translation, edited by Ankur Shukla.</p>
        </Section>
      </main>
    </>
  )
}
