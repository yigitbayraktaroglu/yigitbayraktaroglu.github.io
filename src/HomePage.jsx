import Brand from './Brand'
import Hero from './Hero'
import ScrollCue from './ScrollCue'
import SiteFooter from './SiteFooter'
import { ThemeButton } from './SiteHeader'
import World from './world/World'

export default function HomePage() {
  return (
    <>
      <Brand />
      <div className="floating-theme"><ThemeButton /></div>
      <main className="page-width home" id="main-content" tabIndex={-1}>
        <Hero globeSlot />
        <ScrollCue />
        <World />
      </main>
      <SiteFooter>
        <p><a href="/cv/">Read the full CV</a></p>
      </SiteFooter>
    </>
  )
}
