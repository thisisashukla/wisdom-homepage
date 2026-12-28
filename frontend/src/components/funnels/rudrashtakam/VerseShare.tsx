'use client'

/** Copy, WhatsApp, Save image for one verse of the Rudrashtakam (kit ShareActions). */
import { ShareActions } from '@/components/site'
import { cardImageUrl } from '@/lib/quotes-shared'
import type { Locale } from '@/lib/locale'

export default function VerseShare({ id, text, locale, position }: { id: string; text: string; locale: Locale; position: number }) {
  return (
    <ShareActions
      item={{ id, type: 'verse' }}
      locale={locale}
      copyText={text}
      pageKey={`rudrashtakam-${locale}`}
      props={{ position }}
      image={{
        url: (format) => cardImageUrl(id, { format, lang: locale, download: true }),
        fileName: (format) => `rudrashtakam-${id.slice(3)}-${format}.png`,
      }}
    />
  )
}
