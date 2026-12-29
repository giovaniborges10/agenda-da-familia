import { useState } from 'react'
import {
  addDays, addMonths, capital, dayNumber, fmt, holiday, lastDay, monthGrid, occursOn, timeLabel, weekday,
} from './dates'
import { expand, REPEATS, upcoming, type Occurrence } from './repeat'
import { KINDS, type Data, type Entry } from './types'
import { People } from './ui'

const isRed = (iso: string) => weekday(iso) === 0 || !!holiday(iso)

function EntryList({ entries, day, data, open }: {
  entries: Occurrence[]; day: string; data: Data; open: (e: Occurrence) => void
}) {
  return (
    <ul className="entries">
      {entries.map((e) => {
        const doctor = data.doctors.find((d) => d.id === e.doctor_id)
        return (
          <li key={e.id + e.date}>
            <button onClick={() => open(e)}>
              <span className="time">{timeLabel(e, day)}</span>
              <span className="what">
                <strong>{e.title}</strong>
                <span className="detail">
                  {KINDS[e.kind]}
                  {doctor && !e.title.includes(doctor.name) && ` com ${doctor.name}`}
                  {e.location && `, ${e.location}`}
                  {e.repeat && `, ${REPEATS[e.repeat].toLowerCase()}`}
                </span>
                <People ids={e.person_ids} people={data.people} />
              </span>
            </button>
          </li>
        )
      })}
    </ul>
  )
}

interface Props { data: Data; entries: Entry[]; today: string; open: (e: Occurrence) => void; add: (date: string) => void }

export function Agenda({ data, entries, today, open, add }: Props) {
  const now = expand(entries, today, today)
  const next = upcoming(entries, today)
  const days = [...new Set(next.map((e) => e.date))]
  return (
    <div className="agenda">
      <section className={isRed(today) ? 'sheet red' : 'sheet'}>
        <header>
          <span>{capital(fmt(today, { month: 'long' }))}</span>
          <span>{today.slice(0, 4)}</span>
        </header>
        <h1>
          <span className="numeral">{dayNumber(today)}</span>
          <span className="weekday">{capital(fmt(today, { weekday: 'long' }))}</span>
        </h1>
        {holiday(today) && <p className="holiday">{holiday(today)}</p>}
        {now.length ? <EntryList entries={now} day={today} data={data} open={open} /> : (
          <p className="empty">Nada marcado para hoje. <button className="link" onClick={() => add(today)}>Adicionar</button></p>
        )}
      </section>
      <section className="next">
        <h2>Próximos dias</h2>
        {!days.length && <p className="empty">Nada marcado daqui para a frente.</p>}
        {days.map((d) => (
          <article key={d} className={isRed(d) ? 'day red' : 'day'}>
            <h3>
              <span className="numeral">{dayNumber(d)}</span>
              <span>{capital(fmt(d, { weekday: 'short' }))}<br />
                {fmt(d, d.slice(0, 4) === today.slice(0, 4) ? { month: 'short' } : { month: 'short', year: '2-digit' })}
              </span>
            </h3>
            <div>
              {holiday(d) && <p className="holiday">{holiday(d)}</p>}
              <EntryList entries={next.filter((e) => e.date === d)} day={d} data={data} open={open} />
            </div>
          </article>
        ))}
      </section>
    </div>
  )
}

export function Month({ data, entries, today, open, add }: Props) {
  const [month, setMonth] = useState(today.slice(0, 7))
  const [day, setDay] = useState(today)
  const go = (n: number) => {
    const m = addMonths(month, n)
    setMonth(m)
    setDay(m === today.slice(0, 7) ? today : `${m}-01`)
  }
  const grid = monthGrid(month)
  const visible = expand(entries, grid[0], grid.at(-1)!)
  const on = (d: string) => visible.filter((e) => occursOn(e, d))
  const color = (e: Entry) => data.people.find((p) => e.person_ids.includes(p.id))?.color ?? '#5b6472'
  const chosen = on(day)
  return (
    <div className="month">
      <section className="sheet">
        <header>
          <button className="quiet" onClick={() => go(-1)}>Anterior</button>
          <h1>{capital(fmt(`${month}-01`, { month: 'long', year: 'numeric' }))}</h1>
          <button className="quiet" onClick={() => go(1)}>Próximo</button>
        </header>
        <div className="weekdays" aria-hidden="true">
          {['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'].map((d) => <span key={d}>{d}</span>)}
        </div>
        <div className="grid">
          {grid.map((d) => {
            const list = on(d)
            const cls = [d.slice(0, 7) !== month && 'out', isRed(d) && 'red', d === today && 'today']
            return (
              <button key={d} className={cls.filter(Boolean).join(' ')} aria-pressed={d === day}
                aria-label={`${fmt(d, { day: 'numeric', month: 'long' })}, ${list.length} na agenda`}
                onClick={() => { setDay(d); setMonth(d.slice(0, 7)) }}>
                <span className="numeral">{dayNumber(d)}</span>
                <span className="marks">
                  {list.slice(0, 3).map((e) => (
                    <span key={e.id + e.date} style={{ '--c': color(e) } as React.CSSProperties}><b>{e.title}</b></span>
                  ))}
                </span>
              </button>
            )
          })}
        </div>
      </section>
      <section className="chosen">
        <h2>{capital(fmt(day, { weekday: 'long', day: 'numeric', month: 'long' }))}</h2>
        {holiday(day) && <p className="holiday">{holiday(day)}</p>}
        {chosen.length > 0 && <EntryList entries={chosen} day={day} data={data} open={open} />}
        {!chosen.length && <p className="empty">Nada marcado neste dia.</p>}
        <button className="secondary" onClick={() => add(day)}>Adicionar neste dia</button>
      </section>
    </div>
  )
}

/** Última e próxima consulta ou exame com o médico. */
export function visits(entries: Entry[], doctorId: string, today: string) {
  const mine = expand(entries.filter((e) => e.doctor_id === doctorId), '', addDays(today, 800))
  // Algo único marcado para muito longe.
  const later = entries.find((e) => e.doctor_id === doctorId && e.date > addDays(today, 800))
  return { last: mine.findLast((e) => lastDay(e) < today), next: mine.find((e) => lastDay(e) >= today) ?? later }
}
