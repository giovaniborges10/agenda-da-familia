import { downloadIcs, googleCalendarUrl, icsFile } from './calendar'
import { addDays, fmt } from './dates'
import { expand, type Occurrence } from './repeat'
import { isMedical, type Data, type Entry } from './types'
import { Dialog, People } from './ui'

/** Consultas e exames de amanhã e depois de amanhã. */
export const upcomingVisits = (entries: Entry[], today: string) =>
  expand(entries.filter((e) => isMedical(e.kind)), addDays(today, 1), addDays(today, 2))
    .filter((e) => e.date > today)

export function Reminders({ data, entries, today, remind }: {
  data: Data; entries: Entry[]; today: string; remind: (e: Occurrence) => void
}) {
  const visits = upcomingVisits(entries, today)
  if (!visits.length) return null
  return (
    <section className="reminders" aria-label="Lembretes">
      <h2>Não esqueça</h2>
      <ul>
        {visits.map((e) => (
          <li key={e.id + e.date}>
            <div>
              <strong>
                {e.date === addDays(today, 1) ? 'Amanhã' : 'Depois de amanhã'}
                {e.start_time && ` às ${e.start_time}`}
              </strong>
              <p>{e.title}</p>
              <People ids={e.person_ids} people={data.people} />
            </div>
            <button className="quiet" onClick={() => remind(e)} aria-label={`Criar alarme para ${e.title}`}>Criar alarme</button>
          </li>
        ))}
      </ul>
    </section>
  )
}

export function ReminderDialog({ entry, onClose }: { entry: Occurrence; onClose: () => void }) {
  const day = fmt(entry.date, { weekday: 'long', day: 'numeric', month: 'long' })
  return (
    <Dialog title="Criar alarme" onClose={onClose}>
      <div className="reminder">
        <p><strong>{entry.title}</strong><br />{day}{entry.start_time && ` às ${entry.start_time}`}</p>
        <p>Salve no calendário deste celular para ser avisado mesmo com o app fechado.</p>
        <a className="button primary" href={googleCalendarUrl(entry)} target="_blank" rel="noreferrer">
          Abrir no Google Agenda
        </a>
        <p className="hint">Avisa no horário padrão da sua conta. Dá para mudar antes de salvar.</p>
        <button className="secondary" onClick={() => downloadIcs(icsFile(entry))}>Baixar para outro calendário</button>
        <p className="hint">
          {entry.start_time ? 'Já vem com avisos na véspera e 2 horas antes.' : 'Já vem com aviso ao meio-dia da véspera.'}
        </p>
        {entry.repeat && <p className="hint">O alarme vale para este dia e para as próximas repetições.</p>}
        <p className="hint">Cada pessoa cria o alarme no próprio celular. Se a data mudar aqui, mude também no calendário.</p>
      </div>
    </Dialog>
  )
}
