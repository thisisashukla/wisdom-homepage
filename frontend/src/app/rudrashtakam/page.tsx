import type { Metadata } from 'next'
import RudrashtakamPage from '@/components/funnels/rudrashtakam/RudrashtakamPage'
import { COPY } from '@/components/funnels/rudrashtakam/copy'
import { RK_PATH, RK_TWIN, rkCardOg } from '@/lib/funnels/rudrashtakam'
import { pageMeta } from '@/lib/seo'

export const metadata: Metadata = pageMeta({
  title: COPY.en.title,
  description: COPY.en.description,
  path: RK_PATH,
  locale: 'en',
  twin: RK_TWIN,
  ogImage: rkCardOg('en'),
})

export default function Page() {
  return <RudrashtakamPage locale="en" />
}
