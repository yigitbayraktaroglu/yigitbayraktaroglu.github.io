import { Card, CardContent, CardHeader } from '@/components/ui/card'
import { cn } from '@/lib/utils'
import { career } from './portfolio'

const monthFormatter = new Intl.DateTimeFormat('en', { month: 'long', year: 'numeric', timeZone: 'UTC' })

function formatDate(value) {
  return value.length === 4 ? value : monthFormatter.format(new Date(value + '-01T00:00:00Z'))
}

function monthBoundary(value, inclusiveEnd = false) {
  const [year, month] = value.split('-').map(Number)
  return year * 12 + (month ? month - Number(!inclusiveEnd) : 6)
}

function Timeline({ today }) {
  const days = new Date(today.getFullYear(), today.getMonth() + 1, 0).getDate()
  const currentMonth = today.getFullYear() * 12 + today.getMonth() + (today.getDate() - 0.5) / days
  const periods = career.map((entry) => {
    const firstMonth = monthBoundary(entry.start)
    const lastMonth = monthBoundary(entry.end, true)
    const elapsedEnd = entry.expected ? Math.min(lastMonth, Math.max(firstMonth, currentMonth)) : lastMonth
    return { ...entry, firstMonth, lastMonth, elapsedEnd }
  }).sort((a, b) => b.firstMonth - a.firstMonth)

  const firstYear = Math.floor(Math.min(...periods.map((period) => period.firstMonth)) / 12)
  const lastYear = Math.ceil(Math.max(...periods.map((period) => period.lastMonth)) / 12)
  const yearCount = lastYear - firstYear
  const tickStep = Math.ceil(yearCount / 7)
  const ticks = Array.from({ length: Math.ceil(yearCount / tickStep) }, (_, index) => firstYear + index * tickStep)
  const position = (month) => `${(month - firstYear * 12) / (yearCount * 12) * 100}%`

  return (
    <Card className="chart-card" role="group" aria-labelledby="career-chart-heading">
      <CardHeader className="chart-header">
        <h3 id="career-chart-heading">Career timeline</h3>
        <ul className="chart-legend" aria-label="Legend">
          <li><span className="chart-swatch" />Experience</li>
          <li><span className="chart-swatch education" />Education</li>
          {periods.some(({ lastMonth, elapsedEnd }) => lastMonth > elapsedEnd) && (
            <li><span className="chart-swatch education projected" />Expected period</li>
          )}
        </ul>
      </CardHeader>
      <CardContent>
        <div className="chart-axis" aria-hidden="true">
          {ticks.map((year) => <span key={year} style={{ insetInlineStart: position(year * 12) }}>{year}</span>)}
        </div>
        <ul className="chart-rows" role="list">
          {periods.map(({ id, label, code, kind, start, end, expected, firstMonth, lastMonth, elapsedEnd }) => {
            const description = `${label}, ${kind}, ${formatDate(start)} to ${formatDate(end)}${expected ? ' (expected graduation)' : ''}`
            const segments = [
              { from: firstMonth, to: elapsedEnd, projected: false },
              { from: elapsedEnd, to: lastMonth, projected: true },
            ]
            return (
              <li key={id}>
                <a className="chart-row" href={`#${id}`} aria-label={description} title={description}>
                  <span className="chart-label">{label}</span>
                  <span className="chart-code" aria-hidden="true">{code}</span>
                  <span className="chart-track" aria-hidden="true" style={{ '--tick-width': `${tickStep / yearCount * 100}%` }}>
                    {segments.filter(({ from, to }) => from < to).map(({ from, to, projected }) => (
                      <span
                        key={from}
                        className={cn('chart-bar', kind === 'Education' && 'education', projected && 'projected')}
                        style={{ insetInlineStart: position(from), width: `${(to - from) / (yearCount * 12) * 100}%` }}
                      />
                    ))}
                  </span>
                </a>
              </li>
            )
          })}
        </ul>
        <dl className="chart-key" aria-hidden="true">
          {periods.map(({ id, label, code }) => <div key={id}><dt>{code}</dt><dd>{label}</dd></div>)}
        </dl>
        <p className="chart-note">Year-only dates align with the center of the labeled year.</p>
      </CardContent>
    </Card>
  )
}

function CareerGroup({ kind }) {
  const id = kind.toLowerCase()
  return (
    <section className="career-group" id={kind === 'Education' ? id : undefined} aria-labelledby={`${id}-heading`} tabIndex={kind === 'Education' ? -1 : undefined}>
      <h3 className="group-heading" id={`${id}-heading`}>{kind}</h3>
      <div>
        {career.filter((entry) => entry.kind === kind).map((entry) => (
          <article className="career-entry" key={entry.id} id={entry.id} tabIndex={-1}>
            <p className="entry-date">
              <time dateTime={entry.start}>{formatDate(entry.start)}</time>
              {' – '}
              <time dateTime={entry.end}>{formatDate(entry.end)}</time>
              {entry.expected && <span> (expected graduation)</span>}
            </p>
            <div>
              <p className="entry-organization">{entry.organization}</p>
              <h4>{entry.title}</h4>
              {entry.note && <p className="entry-note">{entry.note}</p>}
              {entry.details && (
                <ul className="entry-details" role="list">
                  {entry.details.map((detail) => <li key={detail}>{detail}</li>)}
                </ul>
              )}
            </div>
          </article>
        ))}
      </div>
    </section>
  )
}

export default function Career({ today }) {
  return (
    <>
      <Timeline today={today} />
      <CareerGroup kind="Experience" />
      <CareerGroup kind="Education" />
    </>
  )
}
