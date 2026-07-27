import { Hero } from '@/components/hero'
import { Marquee } from '@/components/marquee'
import { About } from '@/components/about'
import { Work } from '@/components/work'
import { Capabilities } from '@/components/capabilities'
import { Stack } from '@/components/stack'
import { Contact } from '@/components/contact'
import { Footer } from '@/components/footer'
import { Cursor } from '@/components/cursor'

export default function Page() {
  return (
    <main>
      <Cursor />
      <Hero />
      <Marquee />
      <About />
      <Work />
      <Capabilities />
      <Stack />
      <Contact />
      <Footer />
    </main>
  )
}
