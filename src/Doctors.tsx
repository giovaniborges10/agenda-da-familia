import { useState } from 'react'
import { visits } from './Agenda'
import { fmt } from './dates'
import type { Draft } from './EntryForm'
import type { Data, Doctor, Store } from './types'
import { Area, DangerButton, Dialog, Field, Form, text } from './ui'

const short = (iso: string) => fmt(iso, { day: 'numeric', month: 'short', year: 'numeric' })

export function Doctors({ data, store, today, schedule }: {
  data: Data; store: Store; today: string; schedule: (d: Draft) => void
}) {
  const [editing, setEditing] = useState<Doctor | 'novo' | null>(null)
  const doctor = editing === 'novo' ? null : editing
  const close = () => setEditing(null)
  const list = [...data.doctors].sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'))
  return (
    <section className="panel">
      <header className="panel-head">
        <h1>Médicos</h1>
        <button className="secondary" onClick={() => setEditing('novo')}>Cadastrar médico</button>
      </header>
      {!list.length && <p className="empty">Cadastre os médicos da família para ter telefone, endereço e o histórico de consultas à mão.</p>}
      <ul className="doctors">
        {list.map((d) => {
          const { last, next } = visits(data.entries, d.id, today)
          return (
            <li key={d.id}>
              <div>
                <h2>{d.name}</h2>
                {d.specialty && <p>{d.specialty}</p>}
                {d.phone && <p><a href={`tel:${d.phone.replace(/[^\d+]/g, '')}`}>{d.phone}</a></p>}
                {d.address && <p><a target="_blank" rel="noreferrer"
                  href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(d.address)}`}>{d.address}</a></p>}
                {d.notes && <p className="notes">{d.notes}</p>}
              </div>
              <dl>
                <div><dt>Próxima</dt><dd>{next ? short(next.date) : 'Não marcada'}</dd></div>
                <div><dt>Última</dt><dd>{last ? short(last.date) : 'Sem registro'}</dd></div>
              </dl>
              <div className="actions">
                <button className="secondary" onClick={() => schedule({ date: today, kind: 'consulta', doctor_id: d.id })}>Marcar consulta</button>
                <button className="quiet" onClick={() => setEditing(d)} aria-label={`Editar ${d.name}`}>Editar</button>
              </div>
            </li>
          )
        })}
      </ul>
      {editing && (
        <Dialog title={doctor ? 'Editar médico' : 'Cadastrar médico'} onClose={close}>
          <Form submit="Salvar" action={async (f) => {
            await store.save('doctors', {
              id: doctor?.id ?? crypto.randomUUID(),
              name: text(f, 'name'), specialty: text(f, 'specialty'), phone: text(f, 'phone'),
              address: text(f, 'address'), notes: text(f, 'notes'),
            })
            close()
          }} extra={doctor && (
            <DangerButton label="Excluir" question={`Excluir ${doctor.name}? As consultas continuam na agenda, sem o médico.`}
              action={async () => { await store.remove('doctors', doctor.id); close() }} />
          )}>
            <Field label="Nome" name="name" required maxLength={120} pattern=".*\S.*" defaultValue={doctor?.name} />
            <Field label="Especialidade" name="specialty" defaultValue={doctor?.specialty} />
            <Field label="Telefone" name="phone" type="tel" defaultValue={doctor?.phone} />
            <Field label="Endereço" name="address" defaultValue={doctor?.address} />
            <Area label="Observações" name="notes" placeholder="Convênio, preparo, secretária…" defaultValue={doctor?.notes} />
          </Form>
        </Dialog>
      )}
    </section>
  )
}
