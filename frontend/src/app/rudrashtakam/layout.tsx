import Nav from '@/components/Nav'
import SiteFooter from '@/components/SiteFooter'

export default function RudrashtakamLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <Nav />
      {children}
      <SiteFooter />
    </>
  )
}
