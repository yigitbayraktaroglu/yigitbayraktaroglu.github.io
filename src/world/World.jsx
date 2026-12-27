import { useEffect, useRef, useState } from 'react'
import { ArrowUpRight, FileText, Mail, MapPin } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { clamp01 } from '@/globe/math'
import { cn } from '@/lib/utils'
import { email } from '../portfolio'
import { certificates, chapters, chapterStart, constellations, hero, journeyStops, steps } from './chapters'

const STEP_SCROLL = 0.8 // of the viewport height per step
const FOLLOW_MS = 110 // time constant of the ease with which the globe follows the scroll
const LAST = steps.length - 1

const monthFormatter = new Intl.DateTimeFormat('en', { month: 'short', year: 'numeric', timeZone: 'UTC' })
const formatDate = (value) => (value.length === 4 ? value : monthFormatter.format(new Date(value + '-01T00:00:00Z')))
const formatPeriod = ({ start, end }) => `${formatDate(start)} – ${formatDate(end)}`

function countWithin(chapter, index) {
  const first = chapterStart[chapter]
  const total = steps.filter((step) => step.chapter === chapter).length
  return total > 1 ? ` · ${index - first + 1}/${total}` : ''
}

function CvLink() {
  return (
    <Button asChild variant="outline" size="sm" className="world-cv-link">
      <a href="/cv/"><FileText data-icon="inline-start" />Read the full CV</a>
    </Button>
  )
}

function CardBody({ card, index }) {
  const meta = (label) => <p className="world-meta">{label}{countWithin(steps[index].chapter, index)}</p>

  switch (card.type) {
    case 'summary':
      return (
        <>
          {meta('Summary')}
          <h2 className="world-title">Software developer in Vienna</h2>
          <p className="world-text">{card.summary}</p>
        </>
      )
    case 'stop': {
      const { entry, also, place } = card.stop
      return (
        <>
          {meta(`${entry.kind} · ${formatPeriod(entry)}${entry.expected ? ' (expected)' : ''}`)}
          <h2 className="world-title">{entry.organization}</h2>
          <p className="world-subtitle">{entry.title}</p>
          <p className="world-place"><MapPin aria-hidden="true" />{place}</p>
          {entry.note && <p className="world-text">{entry.note}</p>}
          {also.map((item) => (
            <p className="world-aside" key={item.id}>
              Also: {item.title}, {item.organization.replace('Marmara University ', '')} · {formatPeriod(item)}
            </p>
          ))}
        </>
      )
    }
    case 'skills':
      return (
        <>
          {meta('Skills')}
          <h2 className="world-title">{card.group.title}</h2>
          <ul className="world-tags" role="list">
            {card.group.items.map((item) => <li key={item}>{item}</li>)}
          </ul>
        </>
      )
    case 'certificates':
      return (
        <>
          {meta('Languages & Certificates')}
          <dl className="world-facts">
            {card.languages.map(({ label, value }) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}
          </dl>
          <ul className="world-list" role="list">
            {card.training.map(({ label, value }) => <li key={value}><strong>{label}</strong> {value}</li>)}
          </ul>
        </>
      )
    case 'project':
      return (
        <>
          {meta('Project')}
          <h2 className="world-title">{card.project.title}</h2>
          <p className="world-text">{card.project.description}</p>
          {card.project.url && (
            <Button asChild variant="outline" size="sm" className="world-cv-link">
              <a href={card.project.url} target="_blank" rel="noreferrer">View on GitHub<ArrowUpRight data-icon="inline-end" /></a>
            </Button>
          )}
        </>
      )
    case 'contact':
      return (
        <>
          {meta('Contact')}
          <h2 className="world-title">Get in touch</h2>
          <p className="world-text">The full CV has every detail of this route as plain text.</p>
          <div className="world-actions">
            <Button asChild size="sm"><a href={`mailto:${email}`}><Mail data-icon="inline-start" />Email me</a></Button>
            <Button asChild variant="outline" size="sm"><a href="https://github.com/yigitbayraktaroglu" target="_blank" rel="noreferrer">GitHub<ArrowUpRight data-icon="inline-end" /></a></Button>
            <Button asChild variant="outline" size="sm"><a href="https://www.linkedin.com/in/yigit-bayraktaroglu/" target="_blank" rel="noreferrer">LinkedIn<ArrowUpRight data-icon="inline-end" /></a></Button>
          </div>
          <CvLink />
        </>
      )
    default:
      return null
  }
}

export default function World() {
  const spacerRef = useRef(null)
  const layerRef = useRef(null)
  const canvasRef = useRef(null)
  const sceneRef = useRef(null)
  const labels = useRef({ hero: [], stops: [], stars: [], satellites: [] })
  const metrics = useRef({ stepScroll: 1, end: 1 })
  const [active, setActive] = useState(0)
  const [shown, setShown] = useState(false)
  const chaptersRef = useRef(null)

  useEffect(() => {
    const spacer = spacerRef.current
    const layer = layerRef.current
    const slot = document.querySelector('[data-globe-slot]')
    const panel = slot?.closest('.profile-panel')
    const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)')
    let frame = 0
    // The globe follows the scroll position with a short ease, so wheel notches and
    // uneven touch scrolling turn into a steady flight instead of jumps.
    let followed = null
    let lastTime = 0

    function measure() {
      const height = window.innerHeight
      const stepScroll = height * STEP_SCROLL
      const end = LAST * stepScroll
      const heroBottom = spacer.getBoundingClientRect().top + window.scrollY
      // Leave room to scroll the pinned layer away after the last step.
      spacer.style.height = `${Math.max(0, end + height - heroBottom)}px`
      metrics.current = { stepScroll, end }
    }

    function update(now = performance.now()) {
      cancelAnimationFrame(frame)
      frame = 0
      const { end } = metrics.current
      const width = window.innerWidth
      const height = window.innerHeight
      const target = Math.min(window.scrollY, end)
      const dt = Math.min(now - lastTime, 100)
      lastTime = now
      if (followed === null || reduceMotion.matches || document.hidden) followed = target
      else followed += (target - followed) * (1 - Math.exp(-dt / FOLLOW_MS))
      if (Math.abs(target - followed) < 0.5) followed = target
      else frame = requestAnimationFrame(update)
      const raw = clamp01(followed / end) * LAST
      // The flight keeps pace with the scroll throughout; it only starts gently out of the
      // hero, reaching full speed by the first step.
      const flight = raw < 1 ? raw * raw * (2 - raw) : raw
      const progress = reduceMotion.matches ? Math.round(raw) : flight

      // Grow from the hero card's globe slot to the whole viewport.
      const grow = clamp01(progress)
      const from = slot?.getBoundingClientRect() ?? { left: 0, top: 0, right: width, bottom: height }
      const radius = panel ? parseFloat(getComputedStyle(panel).borderTopLeftRadius) || 0 : 0
      const rect = {
        x: from.left * (1 - grow),
        y: from.top * (1 - grow),
        width: from.right + (width - from.right) * grow - from.left * (1 - grow),
        height: from.bottom + (height - from.bottom) * grow - from.top * (1 - grow),
      }
      const r = radius * (1 - grow)
      layer.style.clipPath = `inset(${rect.y}px ${width - rect.x - rect.width}px ${height - rect.y - rect.height}px ${rect.x}px round ${r}px ${r}px 0 0)`
      // In the card, the globe fades out towards the profile details below it.
      const bottom = rect.y + rect.height
      layer.style.maskImage = grow < 1 ? `linear-gradient(#000 ${bottom - (1 - grow) * 0.3 * rect.height}px, #0000 ${bottom}px)` : ''

      const overshoot = Math.max(0, window.scrollY - end)
      layer.style.transform = overshoot ? `translateY(${-overshoot}px)` : ''
      sceneRef.current?.update(progress, rect)
      sceneRef.current?.setRunning(overshoot < height && !document.hidden)

      setActive(Math.round(progress))
      setShown(grow > 0.85)
      // Lets fixed controls outside the layer switch to colours that read on the globe.
      document.documentElement.toggleAttribute('data-world', grow > 0.5)
    }

    function schedule() {
      if (!frame) frame = requestAnimationFrame(update)
    }

    function onResize() {
      followed = null
      measure()
      schedule()
    }

    // Chapter links (#summary, #journey, …) scroll to their step.
    function scrollToChapter(id, smooth) {
      if (!(id in chapterStart)) return false
      if (!smooth) followed = null
      window.scrollTo({ top: chapterStart[id] * metrics.current.stepScroll, behavior: smooth && !reduceMotion.matches ? 'smooth' : 'instant' })
      return true
    }

    function onClick(event) {
      const link = event.target.closest?.('a[href^="#"]')
      if (!link) return
      const id = link.getAttribute('href').slice(1)
      if (scrollToChapter(id, true)) {
        event.preventDefault()
        history.replaceState(null, '', `#${id}`)
      }
    }

    measure()
    update()
    scrollToChapter(window.location.hash.slice(1), false)

    const resizeObserver = new ResizeObserver(onResize)
    resizeObserver.observe(document.querySelector('.hero') ?? document.body)
    window.addEventListener('scroll', schedule, { passive: true })
    window.addEventListener('resize', onResize)
    document.addEventListener('click', onClick)
    document.addEventListener('visibilitychange', schedule)
    reduceMotion.addEventListener('change', schedule)

    let cancelled = false
    const idle = window.requestIdleCallback ?? ((callback) => setTimeout(callback, 200))
    idle(() => {
      import('./worldScene').then(({ createWorldScene }) => {
        if (cancelled) return
        sceneRef.current = createWorldScene(canvasRef.current, labels.current)
        if (!sceneRef.current) layer.dataset.fallback = ''
        update()
      })
    })

    return () => {
      cancelled = true
      cancelAnimationFrame(frame)
      resizeObserver.disconnect()
      window.removeEventListener('scroll', schedule)
      window.removeEventListener('resize', onResize)
      document.removeEventListener('click', onClick)
      document.removeEventListener('visibilitychange', schedule)
      reduceMotion.removeEventListener('change', schedule)
      sceneRef.current?.dispose()
      sceneRef.current = null
      document.documentElement.removeAttribute('data-world')
    }
  }, [])

  const step = steps[active]
  const activeChapter = step?.chapter

  // On phones the chapters are a sideways-scrolling row: keep the current one in view.
  useEffect(() => {
    const list = chaptersRef.current
    const current = list?.querySelector('[aria-current]')
    if (!list || !current || list.scrollWidth <= list.clientWidth) return
    list.scrollTo({ left: current.offsetLeft - (list.clientWidth - current.offsetWidth) / 2, behavior: 'smooth' })
  }, [activeChapter])
  const ref = (group, index) => (node) => { labels.current[group][index] = node }
  let star = 0

  return (
    <>
      <p className="sr-only">
        The rest of this page tells the portfolio on an animated globe. <a href="/cv/">Read the full CV as text</a>.
      </p>
      <div className="world-spacer" ref={spacerRef} aria-hidden="true" />
      <div className="world-layer" ref={layerRef}>
        <div className="world-canvas" ref={canvasRef} aria-hidden="true">
          {hero.cities.map(({ label }, index) => <span className="world-label" data-kind="hero" data-side={index === 0 ? 'left' : undefined} key={label} ref={ref('hero', index)}>{label}</span>)}
          {journeyStops.map(({ id, label }, index) => <span className="world-label" key={id} ref={ref('stops', index)}>{label}</span>)}
          {constellations.map((group) => group.stars.map(({ name }) => {
            const index = star++
            return <span className="world-label" data-kind="star" key={`${group.title}-${name}`} ref={ref('stars', index)}>{name}</span>
          }))}
          {certificates.satellites.map((name, index) => <span className="world-label" data-kind="satellite" key={`${name}-${index}`} ref={ref('satellites', index)}>{name}</span>)}
        </div>
        {step?.card && (
          <section className={cn('world-card', shown && 'is-shown')} key={active} inert={!shown} aria-label={chapters.find(({ id }) => id === activeChapter)?.label}>
            <CardBody card={step.card} index={active} />
          </section>
        )}
        <nav className={cn('world-chapters', shown && 'is-shown')} inert={!shown} aria-label="Globe chapters">
          <ol ref={chaptersRef}>
            {chapters.map(({ id, label }) => (
              <li key={id}>
                <a href={`#${id}`} aria-current={id === activeChapter ? 'step' : undefined}>{label}</a>
              </li>
            ))}
            <li><a href="/cv/">Full CV</a></li>
          </ol>
        </nav>
      </div>
    </>
  )
}
