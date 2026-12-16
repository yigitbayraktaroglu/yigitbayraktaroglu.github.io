import { ArrowRight, ArrowUpRight, Braces, FileText, Mail, MapPin, Workflow } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { email, profile } from './portfolio'

const profileIcons = [MapPin, Workflow, Braces]

// globeSlot reserves the space in the profile card where the home page's globe starts out.
export default function Hero({ globeSlot = false }) {
  return (
    <section className="hero" aria-labelledby="portfolio-title">
      <div className="hero-main">
        <h1 id="portfolio-title">Yigit <span>Bayraktaroglu</span></h1>
        <p className="hero-role">Software Developer and MSc student at TU Wien</p>
        <div className="hero-actions">
          <Button asChild size="lg">
            <a href={`mailto:${email}`}><Mail data-icon="inline-start" />Email me</a>
          </Button>
          <Button asChild variant="outline" size="lg">
            <a href="https://github.com/yigitbayraktaroglu" target="_blank" rel="noreferrer">GitHub<ArrowUpRight data-icon="inline-end" /></a>
          </Button>
          <Button asChild variant="outline" size="lg">
            <a href="https://www.linkedin.com/in/yigit-bayraktaroglu/" target="_blank" rel="noreferrer">LinkedIn<ArrowUpRight data-icon="inline-end" /></a>
          </Button>
        </div>
        {globeSlot && (
          <a className="hero-cv-link" href="/cv/">
            <FileText aria-hidden="true" />Read the full CV<ArrowRight aria-hidden="true" />
          </a>
        )}
      </div>
      <aside className="profile-panel" aria-label="Profile details">
        {globeSlot && <div className="profile-globe" data-globe-slot aria-hidden="true" />}
        <dl className="profile-list">
          {profile.map(({ label, value }, index) => {
            const Icon = profileIcons[index]
            return (
              <div key={label}>
                <dt><Icon aria-hidden="true" />{label}</dt>
                <dd>{value}</dd>
              </div>
            )
          })}
        </dl>
      </aside>
    </section>
  )
}
