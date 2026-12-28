/** /rudrashtakam and /hi/rudrashtakam: the whole hymn with meaning, word by word. Server. */

import PageTracker from '@/components/BlogTracker'
import { Faq, GitaBridge, JsonLd, LinkCards, NextStep, PageHero, ScriptToggle, Section, VerseCard, VerseList } from '@/components/site'
import type { Locale } from '@/lib/locale'
import { abs, AUTHOR_LD, PUBLISHER_LD } from '@/lib/seo'
import { getVerses, RK_PATH, RK_PATH_HI, rkCardOg, rkPath, UPDATED, type RkVerse } from '@/lib/funnels/rudrashtakam'
import { COPY } from './copy'
import VerseShare from './VerseShare'
import WordsTracker from './WordsTracker'
import './rudrashtakam.css'

const HI_DIGITS = '०१२३४५६७८९'
const label = (i: number, l: Locale) =>
  i === 9 ? (l === 'hi' ? 'फलश्रुति' : 'Closing verse') : l === 'hi' ? `श्लोक ${HI_DIGITS[i]}` : `Verse ${i}`

function shareText(v: RkVerse, i: number, l: Locale) {
  const src = l === 'hi' ? `रुद्राष्टकम्, ${label(i, l)}, तुलसीदास` : `Rudrashtakam, ${label(i, l).toLowerCase()}, Tulsidas`
  return `${v.deva.join('\n')}\n\n${v.meaning[l]}\n\n${src}\n${abs(rkPath(l))}#${v.id}`
}

export default function RudrashtakamPage({ locale }: { locale: Locale }) {
  const t = COPY[locale]
  const verses = getVerses()
  const path = rkPath(locale)
  const first = verses[0]

  const workLd = {
    '@context': 'https://schema.org',
    '@type': 'Article',
    headline: t.h1,
    description: t.description,
    url: abs(path),
    mainEntityOfPage: abs(path),
    inLanguage: locale === 'hi' ? 'hi-IN' : 'en-IN',
    image: rkCardOg(locale),
    datePublished: UPDATED,
    dateModified: UPDATED,
    author: AUTHOR_LD,
    publisher: PUBLISHER_LD,
    about: {
      '@type': 'CreativeWork',
      name: 'Rudrashtakam',
      alternateName: ['रुद्राष्टकम्', 'Shri Rudrashtakam', 'Namamisham Ishana Nirvana Rupam'],
      author: { '@type': 'Person', name: 'Goswami Tulsidas', alternateName: 'गोस्वामी तुलसीदास' },
      inLanguage: 'sa',
      isPartOf: { '@type': 'Book', name: 'Ramcharitmanas' },
      about: { '@type': 'Thing', name: 'Shiva' },
    },
  }

  return (
    <main lang={locale}>
      <PageTracker pageName={locale === 'hi' ? 'Rudrashtakam HI' : 'Rudrashtakam'} />
      <WordsTracker />
      <JsonLd data={workLd} />

      <PageHero
        locale={locale}
        lang={locale}
        crumbs={[{ label: t.crumb, href: path }]}
        eyebrow={t.eyebrow}
        title={t.h1}
        sub={<span id="quick-answer">{t.quick}</span>}
        facts={t.facts}
        actions={[
          { href: '#text', label: t.read, location: 'rudrashtakam_hero_read' },
          {
            href: locale === 'hi' ? RK_PATH : RK_PATH_HI,
            label: <span lang={locale === 'hi' ? 'en' : 'hi'}>{t.other}</span>,
            location: 'rudrashtakam_hero_language',
            hrefLang: locale === 'hi' ? 'en' : 'hi',
          },
        ]}
        verse={{ original: first.deva, iast: first.iast, label: label(1, locale) }}
      />

      <Section id="text" tone="band" width="narrow" title={t.textTitle} intro={t.textIntro} track="rudrashtakam_text">
        <div className="rk-controls">
          <ScriptToggle locale={locale} />
        </div>
        <VerseList>
          {verses.map((v, k) => {
            const i = k + 1
            return (
              <VerseCard
                key={v.id}
                as="li"
                id={v.id}
                className="rk-verse"
                align="left"
                locale={locale}
                label={label(i, locale)}
                original={v.deva}
                iast={v.iast}
                meaning={v.meaning[locale]}
                actions={<VerseShare id={v.id} text={shareText(v, i, locale)} locale={locale} position={i} />}
              >
                <details className="rk-words" data-rk-verse={v.id}>
                  <summary lang={locale}>{t.words}</summary>
                  <dl className="rk-gloss">
                    {v.gloss.map((g) => (
                      <div key={g.w}>
                        <dt lang="sa">
                          {g.w}
                          <span lang="sa-Latn">{g.r}</span>
                        </dt>
                        <dd lang={locale}>{g[locale]}</dd>
                      </div>
                    ))}
                  </dl>
                  {v.note && <p className="rk-note">{v.note[locale]}</p>}
                </details>
              </VerseCard>
            )
          })}
        </VerseList>
      </Section>

      <Section id="story" width="narrow" title={t.storyTitle} track="rudrashtakam_story">
        <div className="sx-prose">
          {t.story.map((p) => (
            <p key={p.slice(0, 24)}>{p}</p>
          ))}
        </div>
      </Section>

      <Section id="how" tone="band" width="narrow" title={t.howTitle}>
        <div className="sx-prose">
          {t.how.map((p) => (
            <p key={p.slice(0, 24)}>{p}</p>
          ))}
        </div>
        <GitaBridge {...t.bridge} location="rudrashtakam_bridge" from="rk-8" locale={locale} className="rv rk-gap" />
      </Section>

      <Section id="faq" width="narrow" title={t.faqTitle}>
        <Faq items={t.faq} locale={locale} />
      </Section>

      <Section id="next" tone="band">
        <NextStep locale={locale} pageKey={`rudrashtakam-${locale}`} placement="rudrashtakam_end" />
        <div className="rk-gap">
          <LinkCards items={t.related} />
        </div>
        <div className="sx-prose rk-gap">
          <p className="rk-note">{t.sources}</p>
        </div>
      </Section>
    </main>
  )
}
