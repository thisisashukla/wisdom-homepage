import type { Metadata } from 'next'
import RudrashtakamPage from '@/components/funnels/rudrashtakam/RudrashtakamPage'
import { COPY } from '@/components/funnels/rudrashtakam/copy'
import { RK_PATH_HI, RK_TWIN, rkCardOg } from '@/lib/funnels/rudrashtakam'
import { pageMeta } from '@/lib/seo'

export const metadata: Metadata = pageMeta({
  title: COPY.hi.title,
  description: COPY.hi.description,
  path: RK_PATH_HI,
  locale: 'hi',
  twin: RK_TWIN,
  ogImage: rkCardOg('hi'),
})

export default function Page() {
  return <RudrashtakamPage locale="hi" />
}
