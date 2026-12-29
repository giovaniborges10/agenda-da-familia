import { useState } from 'react'
import { todayISO } from './dates'
import {
  changeFollowing, changeOne, nextDay, removeFollowing, removeOne, REPEATS, type Occurrence,
} from './repeat'
import { KINDS, isMedical, type Data, type Entry, type Kind, type Repeat, type Store } from './types'
import { Area, DangerButton, Dialog, Field, Form, text } from './ui'

export type Draft = Partial<Occurrence> & { date: string }

export function EntryForm({ draft, data, store, onClose, remind }: {
  draft: Draft; data: Data; store: Store; onClose: () => void; remind: (e: Occurrence) => void
}) {
  const [kind, setKind] = useState<Kind>(draft.kind ?? 'compromisso')
  const [allDay, setAllDay] = useState(draft.id ? !draft.start_time : false)
  const [date, setDate] = useState(draft.date)
  const [repeat, setRepeat] = useState<Repeat | ''>(draft.repeat ?? '')
  // Ao abrir um dia de algo que se repete, a mudança vale só para ele, salvo escolha.
  const day = draft.series ? (draft as Occurrence) : null
  const [onlyThis, setOnlyThis] = useState(!!day)

  async function save(f: FormData) {
    const doctor_id = isMedical(kind) ? text(f, 'doctor') || null : null
    const doctor = data.doctors.find((d) => d.id === doctor_id)
    const end_date = text(f, 'end_date')
    const start_time = allDay ? null : text(f, 'start_time') || null
    const end_time = allDay ? null : text(f, 'end_time') || null
    const multi = end_date > date
    if (end_time && start_time && !multi && end_time < start_time)
      throw new Error('o horário de término é antes do início')
    const entry: Entry = {
      id: draft.id ?? crypto.randomUUID(),
      kind, date, start_time, end_time, doctor_id,
      title: text(f, 'title') || (doctor ? `${KINDS[kind]} com ${doctor.name}` : KINDS[kind]),
      end_date: multi ? end_date : null,
      location: text(f, 'location') || doctor?.address || '',
      notes: text(f, 'notes'),
      person_ids: f.getAll('person').map(String),
      repeat: repeat || null,
      repeat_until: (repeat && text(f, 'repeat_until')) || null,
      skip: draft.skip ?? [],
    }
    if (!day) await store.save('entries', entry)
    else {
      const change = onlyThis ? changeOne : changeFollowing
      await store.saveAll('entries', change(day, entry, crypto.randomUUID()))
    }
    onClose()
    const next = nextDay(entry, todayISO())
    if (!draft.id && isMedical(kind) && next) remind(next)
  }

  return (
    <Dialog title={draft.id ? 'Editar' : 'Novo na agenda'} onClose={onClose}>
      <Form submit="Salvar" action={save} extra={draft.id && (<>
        <button type="button" className="quiet" onClick={() => { onClose(); remind(draft as Occurrence) }}>Criar alarme</button>
        {day ? (<>
          <DangerButton label="Excluir só este dia" question={`Excluir "${day.title}" só deste dia?`}
            action={async () => { await store.save('entries', removeOne(day)); onClose() }} />
          <DangerButton label="Excluir este e os próximos"
            question={`Excluir "${day.title}" deste dia em diante? Os dias anteriores continuam na agenda.`}
            action={async () => {
              const rest = removeFollowing(day)
              await (rest ? store.save('entries', rest) : store.remove('entries', day.id))
              onClose()
            }} />
        </>) : (
          <DangerButton label="Excluir" question={`Excluir "${draft.title}" da agenda?`}
            action={async () => { await store.remove('entries', draft.id!); onClose() }} />
        )}
      </>)}>
        {day && (
          <fieldset className="choices">
            <legend>Mudar</legend>
            <label>
              <input type="radio" name="scope" checked={onlyThis} onChange={() => setOnlyThis(true)} />
              <span>Só este dia</span>
            </label>
            <label>
              <input type="radio" name="scope" checked={!onlyThis} onChange={() => setOnlyThis(false)} />
              <span>Este e os próximos</span>
            </label>
          </fieldset>
        )}
        <fieldset className="choices">
          <legend>Tipo</legend>
          {(Object.keys(KINDS) as Kind[]).map((k) => (
            <label key={k}>
              <input type="radio" name="kind" checked={kind === k} onChange={() => setKind(k)} />
              <span>{KINDS[k]}</span>
            </label>
          ))}
        </fieldset>
        {isMedical(kind) && (
          <label className="field">
            <span>Médico</span>
            <select name="doctor" defaultValue={draft.doctor_id ?? ''}>
              <option value="">Nenhum</option>
              {data.doctors.map((d) => (
                <option key={d.id} value={d.id}>{d.name}{d.specialty && ` (${d.specialty})`}</option>
              ))}
            </select>
          </label>
        )}
        <Field label={isMedical(kind) ? 'Título (opcional)' : 'Título'} name="title" maxLength={160}
          defaultValue={draft.title} required={!isMedical(kind)} />
        <div className="row">
          <Field label="Data" name="date" type="date" required value={date}
            onChange={(e) => setDate(e.target.value)} />
          <Field label="Termina em (opcional)" name="end_date" type="date" min={date}
            defaultValue={draft.end_date ?? ''} />
        </div>
        <label className="check">
          <input type="checkbox" checked={allDay} onChange={(e) => setAllDay(e.target.checked)} />
          Dia todo
        </label>
        {!allDay && (
          <div className="row">
            <Field label="Início" name="start_time" type="time" required
              defaultValue={draft.start_time ?? ''} />
            <Field label="Término (opcional)" name="end_time" type="time"
              defaultValue={draft.end_time ?? ''} />
          </div>
        )}
        {!onlyThis && (
          <div className="row">
            <label className="field">
              <span>Repetir</span>
              <select value={repeat} onChange={(e) => setRepeat(e.target.value as Repeat | '')}>
                <option value="">Não repete</option>
                {(Object.keys(REPEATS) as Repeat[]).map((r) => <option key={r} value={r}>{REPEATS[r]}</option>)}
              </select>
            </label>
            {repeat && (
              <Field label="Repetir até (opcional)" name="repeat_until" type="date" min={date}
                defaultValue={draft.repeat_until ?? ''} />
            )}
          </div>
        )}
        <fieldset className="choices">
          <legend>Quem vai</legend>
          {data.people.map((p) => (
            <label key={p.id}>
              <input type="checkbox" name="person" value={p.id}
                defaultChecked={draft.person_ids?.includes(p.id)} />
              <span><i style={{ background: p.color }} />{p.name}</span>
            </label>
          ))}
        </fieldset>
        <Field label="Local" name="location" defaultValue={draft.location} />
        <Area label="Observações" name="notes" defaultValue={draft.notes} />
      </Form>
    </Dialog>
  )
}
