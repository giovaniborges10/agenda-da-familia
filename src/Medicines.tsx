import { useEffect, useState } from 'react'
import { downloadIcs, googleMedicineUrl, medicineIcs } from './calendar'
import { fmt } from './dates'
import { me, WhoAreYou } from './me'
import type { Data, Medicine, Store } from './types'
import { Area, DangerButton, Dialog, Field, Form, People, text, useAction } from './ui'

const clock = () => new Date().toTimeString().slice(0, 5)
export const doseId = (m: Medicine, date: string, time: string) => `${m.id}_${date}_${time}`

function MedicineForm({ medicine, data, store, today, onClose }: {
  medicine: Medicine | null; data: Data; store: Store; today: string; onClose: () => void
}) {
  // A chave mantém cada campo no lugar quando um horário do meio é tirado.
  const [times, setTimes] = useState(() => (medicine?.times ?? ['']).map((value, key) => ({ key, value })))
  return (
    <Dialog title={medicine ? 'Editar remédio' : 'Cadastrar remédio'} onClose={onClose}>
      <Form submit="Salvar" action={async (f) => {
        await store.save('medicines', {
          id: medicine?.id ?? crypto.randomUUID(),
          name: text(f, 'name'), dose: text(f, 'dose'), notes: text(f, 'notes'),
          person_id: text(f, 'person') || null, until: text(f, 'until') || null,
          times: [...new Set(times.map((t) => t.value))].sort(),
        })
        onClose()
      }} extra={medicine && (
        <DangerButton label="Excluir" question={`Excluir ${medicine.name}?`}
          action={async () => { await store.remove('medicines', medicine.id); onClose() }} />
      )}>
        <Field label="Remédio" name="name" required maxLength={120} pattern=".*\S.*" defaultValue={medicine?.name} />
        <Field label="Dose" name="dose" maxLength={120} placeholder="1 comprimido, 10 gotas…" defaultValue={medicine?.dose} />
        <fieldset className="choices">
          <legend>Para quem</legend>
          {data.people.map((p) => (
            <label key={p.id}>
              <input type="radio" name="person" value={p.id} required defaultChecked={medicine?.person_id === p.id} />
              <span><i style={{ background: p.color }} />{p.name}</span>
            </label>
          ))}
        </fieldset>
        <fieldset className="times">
          <legend>Horários, todos os dias</legend>
          {times.map((t, i) => (
            <div key={t.key}>
              <input type="time" required aria-label={`Horário ${i + 1}`} value={t.value}
                onChange={(e) => setTimes(times.map((x) => (x === t ? { ...t, value: e.target.value } : x)))} />
              {times.length > 1 && (
                <button type="button" className="quiet" aria-label={`Tirar horário ${i + 1}`}
                  onClick={() => setTimes(times.filter((x) => x !== t))}>Tirar</button>
              )}
            </div>
          ))}
          {times.length < 12 && (
            <button type="button" className="quiet"
              onClick={() => setTimes([...times, { key: Math.max(...times.map((t) => t.key)) + 1, value: '' }])}>
              Adicionar horário
            </button>
          )}
        </fieldset>
        <Field label="Último dia (opcional)" name="until" type="date" min={medicine?.until && medicine.until < today ? undefined : today}
          defaultValue={medicine?.until ?? ''} />
        <Area label="Observações" name="notes" placeholder="Em jejum, com comida…" defaultValue={medicine?.notes} />
      </Form>
    </Dialog>
  )
}

function MedicineAlarm({ medicine, today, onClose }: { medicine: Medicine; today: string; onClose: () => void }) {
  return (
    <Dialog title="Criar alarme" onClose={onClose}>
      <div className="reminder">
        <p><strong>{medicine.name}</strong>{medicine.dose && `, ${medicine.dose}`}</p>
        <p>Salve no calendário deste celular para ser avisado todo dia, mesmo com o app fechado.</p>
        <button className="primary" onClick={() => downloadIcs(medicineIcs(medicine, today))}>Baixar para o calendário</button>
        <p className="hint">Já vem com aviso na hora de cada dose.</p>
        {medicine.times.map((t) => (
          <a key={t} className="button secondary" href={googleMedicineUrl(medicine, t, today)} target="_blank" rel="noreferrer">
            Google Agenda, {t}
          </a>
        ))}
        <p className="hint">No Google Agenda, troque a notificação para 0 minutos antes de salvar. O padrão costuma ser 30 minutos antes.</p>
        <p className="hint">Se o horário mudar aqui, mude também no calendário.</p>
      </div>
    </Dialog>
  )
}

export function Medicines({ data, store, today }: { data: Data; store: Store; today: string }) {
  const [editing, setEditing] = useState<Medicine | 'novo' | null>(null)
  const [alarm, setAlarm] = useState<Medicine | null>(null)
  const [now, setNow] = useState(clock)
  const { error, run } = useAction()
  useEffect(() => {
    const timer = setInterval(() => setNow(clock()), 30_000)
    return () => clearInterval(timer)
  }, [])

  const all = [...data.medicines].sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'))
  const active = all.filter((m) => !m.until || m.until >= today)
  const doses = active
    .flatMap((medicine) => medicine.times.map((time) => ({ medicine, time, id: doseId(medicine, today, time) })))
    .sort((a, b) => a.time.localeCompare(b.time))
  const ids = (m: Medicine) => (m.person_id ? [m.person_id] : [])

  return (
    <section className="panel medicines">
      <header className="panel-head">
        <h1>Remédios</h1>
        <button className="secondary" onClick={() => setEditing('novo')}>Cadastrar remédio</button>
      </header>
      <WhoAreYou data={data} store={store} />
      {!all.length && <p className="empty">Cadastre os remédios de uso diário para marcar cada dose tomada.</p>}
      {doses.length > 0 && <h2>Hoje, {fmt(today, { day: 'numeric', month: 'long' })}</h2>}
      <ul className="doses">
        {doses.map(({ medicine, time, id }) => {
          const taken = data.doses.find((d) => d.id === id)
          const by = data.people.find((p) => p.id === taken?.by)?.name
          const late = !taken && time < now
          return (
            <li key={id} className={taken ? 'done' : undefined}>
              <span className="time">{time}</span>
              <span className="what">
                <strong>{medicine.name}</strong>
                {medicine.dose && <span className="detail">{medicine.dose}</span>}
                <People ids={ids(medicine)} people={data.people} />
                {taken && <em>{by ? `Marcado por ${by}` : 'Tomado'}</em>}
                {late && <span className="late">Ainda não marcado</span>}
              </span>
              <label className="tick">
                <input type="checkbox" checked={!!taken} aria-label={`${medicine.name} às ${time}`}
                  onChange={() => void run(() => (taken
                    ? store.remove('doses', id)
                    : store.save('doses', {
                        id, medicine_id: medicine.id, date: today, time, by: me(data, store)?.id ?? null,
                      })))} />
              </label>
            </li>
          )
        })}
      </ul>
      {error && <p className="error" role="alert">{error}</p>}
      {all.length > 0 && <h2>Cadastrados</h2>}
      <ul className="registered">
        {all.map((m) => (
          <li key={m.id}>
            <div>
              <strong>{m.name}</strong>
              <p className="detail">
                {m.times.join(', ')}
                {m.until && (m.until < today ? '. Encerrado' : `. Até ${fmt(m.until, { day: 'numeric', month: 'short' })}`)}
              </p>
              <People ids={ids(m)} people={data.people} />
              {m.notes && <p className="notes">{m.notes}</p>}
            </div>
            <div className="actions">
              {active.includes(m) && (
                <button className="quiet" aria-label={`Criar alarme para ${m.name}`} onClick={() => setAlarm(m)}>Criar alarme</button>
              )}
              <button className="quiet" aria-label={`Editar ${m.name}`} onClick={() => setEditing(m)}>Editar</button>
            </div>
          </li>
        ))}
      </ul>
      {editing && (
        <MedicineForm medicine={editing === 'novo' ? null : editing} data={data} store={store} today={today}
          onClose={() => setEditing(null)} />
      )}
      {alarm && <MedicineAlarm medicine={alarm} today={today} onClose={() => setAlarm(null)} />}
    </section>
  )
}
