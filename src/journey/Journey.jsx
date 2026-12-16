import { useEffect, useRef, useState } from 'react'
import { MapPin } from 'lucide-react'

import { clamp01, easeInOut } from '@/globe/math'
import { career, journey } from '../portfolio'

const byId = Object.fromEntries(career.map((entry) => [entry.id, entry]))
const monthFormatter = new Intl.DateTimeFormat('en', { month: 'short', year: 'numeric', timeZone: 'UTC' })
const formatDate = (value) => (value.length === 4 ? value : monthFormatter.format(new Date(value + '-01T00:00:00Z')))
const formatPeriod = ({ start, end }) => `${formatDate(start)} – ${formatDate(end)}`

const stops = journey.stops.map((stop) => ({ ...stop, entry: byId[stop.id], also: (stop.alsoIds ?? []).map((id) => byId[id]) }))
const views = [journey.overview, ...stops.map((stop) => stop.view ?? stop)]
const firstYear = Number(stops[0].entry.start.slice(0, 4))
const lastYear = Number(stops.at(-1).entry.start.slice(0, 4))

// Each step holds still for part of its scroll distance so the card can be read.
const HOLD = 0.22

function OverviewCard() {
  return (
    <>
      <p className="journey-meta">{firstYear} – {lastYear} · {stops.length} stops</p>
      <h3 className="journey-organization">From {stops[0].label} to Vienna</h3>
      <p className="journey-title">School, university and two jobs around the Sea of Marmara, then a master’s at TU Wien.</p>
      <p className="journey-hint">Scroll to follow the route</p>
    </>
  )
}

function StopCard({ stop }) {
  const { entry, also, place } = stop
  return (
    <>
      <p className="journey-meta">
        {entry.kind} · {formatPeriod(entry)}{entry.expected && ' (expected)'}
      </p>
      <h3 className="journey-organization">{entry.organization}</h3>
      <p className="journey-title">{entry.title}</p>
      <p className="journey-place"><MapPin aria-hidden="true" />{place}</p>
      {entry.note && <p className="journey-note">{entry.note}</p>}
      {also.map((item) => (
        <p className="journey-also" key={item.id}>
          Also: {item.title}, {item.organization.replace('Marmara University ', '')} · {formatPeriod(item)}
        </p>
      ))}
    </>
  )
}

export default function Journey() {
  const wrapperRef = useRef(null)
  const stageRef = useRef(null)
  const canvasRef = useRef(null)
  const labelRefs = useRef([])
  const sceneRef = useRef(null)
  const progressRef = useRef(0)
  const [active, setActive] = useState(0)

  useEffect(() => {
    const wrapper = wrapperRef.current
    const stage = stageRef.current
    const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)')
    let frame = 0

    function update() {
      frame = 0
      const rect = wrapper.getBoundingClientRect()
      const stickyTop = parseFloat(getComputedStyle(stage).top) || 0
      const scrollable = wrapper.offsetHeight - stage.offsetHeight
      const raw = clamp01((stickyTop - rect.top) / Math.max(scrollable, 1)) * (views.length - 1)
      const index = Math.min(Math.floor(raw), views.length - 2)
      const travel = clamp01((raw - index - HOLD) / (1 - 2 * HOLD))
      const progress = index + (reduceMotion.matches ? Math.round(travel) : easeInOut(travel))
      progressRef.current = progress
      sceneRef.current?.setProgress(progress)
      setActive(Math.round(progress))
    }

    function schedule() {
      if (!frame) frame = requestAnimationFrame(update)
    }

    update()
    window.addEventListener('scroll', schedule, { passive: true })
    window.addEventListener('resize', schedule)
    reduceMotion.addEventListener('change', schedule)
    return () => {
      cancelAnimationFrame(frame)
      window.removeEventListener('scroll', schedule)
      window.removeEventListener('resize', schedule)
      reduceMotion.removeEventListener('change', schedule)
    }
  }, [])

  useEffect(() => {
    let cancelled = false
    // three.js loads only once the route is close to the viewport.
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return
      observer.disconnect()
      import('./journeyScene').then(({ createJourneyScene }) => {
        if (cancelled || !canvasRef.current) return
        sceneRef.current = createJourneyScene(canvasRef.current, { stops, views, labels: labelRefs.current })
        sceneRef.current?.setProgress(progressRef.current)
      })
    }, { rootMargin: '600px 0px' })
    observer.observe(wrapperRef.current)
    return () => {
      cancelled = true
      observer.disconnect()
      sceneRef.current?.dispose()
      sceneRef.current = null
    }
  }, [])

  const stop = stops[active - 1]

  return (
    <div
      className="journey"
      ref={wrapperRef}
      style={{ '--journey-steps': views.length }}
      role="img"
      aria-label={`Map of the career route: ${stops.map(({ place }) => place).join(', then ')}. Each step is described in the lists below.`}
    >
      <div className="journey-stage" ref={stageRef}>
        <div className="journey-canvas" ref={canvasRef}>
          {stops.map(({ id, label }, index) => (
            <span className="journey-label" key={id} ref={(node) => { labelRefs.current[index] = node }}>{label}</span>
          ))}
        </div>
        <div className="journey-card" key={active}>
          {stop ? <StopCard stop={stop} /> : <OverviewCard />}
        </div>
        <ol className="journey-steps">
          {stops.map(({ id, entry }, index) => (
            <li key={id} data-state={index + 1 === active ? 'active' : index + 1 < active ? 'done' : 'next'}>{entry.code}</li>
          ))}
        </ol>
      </div>
    </div>
  )
}
