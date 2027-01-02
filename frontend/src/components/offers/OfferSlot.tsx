/**
 * An empty place in a list or page where an offer may appear (components/offers/Offers). Takes no space until then.
 * `at` says what the reader is next to: the verse number on a chapter page.
 *
 *   <OfferSlot as="li" at={12} />
 */
import './offers.css'

export default function OfferSlot({ as: As = 'div', at }: { as?: 'div' | 'li'; at?: number }) {
  return <As className="of-slot" data-offer-slot={at ?? ''} />
}

/** True after every `every`-th item, but never after the last one. */
export const slotAfter = (index: number, total: number, every = 3): boolean => (index + 1) % every === 0 && index + 1 < total
