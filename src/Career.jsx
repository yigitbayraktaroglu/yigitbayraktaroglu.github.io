import Journey from './journey/Journey'
import { career } from './portfolio'

const monthFormatter = new Intl.DateTimeFormat('en', { month: 'long', year: 'numeric', timeZone: 'UTC' })

function formatDate(value) {
  return value.length === 4 ? value : monthFormatter.format(new Date(value + '-01T00:00:00Z'))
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

export default function Career() {
  return (
    <>
      <Journey />
      <CareerGroup kind="Experience" />
      <CareerGroup kind="Education" />
    </>
  )
}
