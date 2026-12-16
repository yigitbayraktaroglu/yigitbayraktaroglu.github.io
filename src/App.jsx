import { lazy, Suspense, useEffect } from 'react'
import { ArrowUpRight, Braces, Mail, MapPin, Workflow } from 'lucide-react'

import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardFooter, CardHeader } from '@/components/ui/card'
import Career from './Career'
import SiteHeader from './SiteHeader'
import { email, languages, profile, projects, skills, summary, training } from './portfolio'

const Globe = lazy(() => import('./globe/Globe'))

const profileIcons = [MapPin, Workflow, Braces]

function DefinitionList({ items }) {
  return (
    <dl className="definition-list">
      {items.map(({ label, value }) => (
        <div key={value}>
          <dt>{label}</dt>
          <dd>{value}</dd>
        </div>
      ))}
    </dl>
  )
}

function Section({ id, title, children }) {
  return (
    <section className="portfolio-section" id={id} tabIndex={-1} aria-labelledby={`${id}-title`}>
      <h2 className="section-title" id={`${id}-title`}>{title}</h2>
      <div className="section-body">{children}</div>
    </section>
  )
}

function Hero() {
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
      </div>
      <aside className="profile-panel" aria-label="Profile details">
        <Suspense fallback={<div className="profile-globe" aria-hidden="true" />}>
          <Globe />
        </Suspense>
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

export default function App() {
  useEffect(() => {
    const id = window.location.hash.slice(1)
    if (!id) return
    const frame = requestAnimationFrame(() => document.getElementById(id)?.scrollIntoView())
    return () => cancelAnimationFrame(frame)
  }, [])

  return (
    <>
      <SiteHeader />
      <main className="page-width" id="main-content" tabIndex={-1}>
        <Hero />
        <Section id="summary" title="Summary">
          <p className="summary-copy">{summary}</p>
        </Section>
        <Section id="experience" title="Experience & Education">
          <Career />
        </Section>
        <Section id="skills" title="Skills">
          <div className="skill-grid">
            {skills.map(({ title, items }) => (
              <Card key={title}>
                <CardHeader><h3 className="card-heading">{title}</h3></CardHeader>
                <CardContent>
                  <ul className="skill-list" role="list">
                    {items.map((item) => <li key={item}><Badge variant="secondary">{item}</Badge></li>)}
                  </ul>
                </CardContent>
              </Card>
            ))}
          </div>
        </Section>
        <Section id="languages-certificates" title="Languages & Certificates">
          <div className="credentials">
            <div>
              <h3 className="group-heading">Languages</h3>
              <DefinitionList items={languages} />
            </div>
            <div>
              <h3 className="group-heading">Training & Awards</h3>
              <DefinitionList items={training} />
            </div>
          </div>
        </Section>
        <Section id="projects" title="Projects">
          <div className="project-grid">
            {projects.map(({ title, description, url }) => (
              <article key={title}>
                <Card className="project-card">
                  <CardHeader><h3 className="card-heading">{title}</h3></CardHeader>
                  <CardContent><p>{description}</p></CardContent>
                  {url && (
                    <CardFooter>
                      <Button asChild variant="outline">
                        <a href={url} target="_blank" rel="noreferrer">View thesis on GitHub<ArrowUpRight data-icon="inline-end" /></a>
                      </Button>
                    </CardFooter>
                  )}
                </Card>
              </article>
            ))}
          </div>
        </Section>
      </main>
      <footer className="site-footer">
        <div className="page-width footer-inner">
          <p>© {new Date().getFullYear()} Yigit Bayraktaroglu</p>
          <p>Vienna, Austria <span aria-hidden="true">·</span> <a href={`mailto:${email}`}>{email}</a></p>
        </div>
      </footer>
    </>
  )
}
