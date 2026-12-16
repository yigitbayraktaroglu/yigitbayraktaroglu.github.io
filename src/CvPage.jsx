import { useEffect } from 'react'
import { ArrowUpRight } from 'lucide-react'

import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardFooter, CardHeader } from '@/components/ui/card'
import Career from './Career'
import Hero from './Hero'
import SiteFooter from './SiteFooter'
import SiteHeader from './SiteHeader'
import { languages, projects, sections, skills, summary, training } from './portfolio'

const links = [...sections.map(({ id, label }) => ({ id, href: `#${id}`, label })), { href: '/', label: 'Globe view' }]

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

export default function CvPage() {
  useEffect(() => {
    const id = window.location.hash.slice(1)
    if (!id) return
    const frame = requestAnimationFrame(() => document.getElementById(id)?.scrollIntoView())
    return () => cancelAnimationFrame(frame)
  }, [])

  return (
    <>
      <SiteHeader links={links} homeHref="/" />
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
      <SiteFooter />
    </>
  )
}
