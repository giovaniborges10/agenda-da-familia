import './demo.css'
import { addDays, todayISO } from './dates'
import type { Data, Entry, Item } from './types'

// Só na demonstração pública (npm run build:demo): sem login, com uma família fictícia.
export const isDemo = import.meta.env.MODE === 'demo'
const KEY = 'agenda-familia'

function sample(today: string): Data {
  const day = (n: number) => addDays(today, n)
  const entry = (row: Pick<Entry, 'id' | 'kind' | 'title' | 'date' | 'person_ids'> & Partial<Entry>): Entry => ({
    end_date: null, start_time: null, end_time: null, location: '', notes: '', doctor_id: null, ...row,
  })
  const item = (n: number, date: string, name: string, quantity: string, category: string, added_by: string, done = false): Item =>
    ({ id: `item-${n}`, name, quantity, category, added_by, done, created_at: new Date(`${date}T09:00`).getTime() + n })
  return {
    family: { id: 'local', name: 'Família de exemplo', invite_code: null },
    people: [
      { id: 'ana', name: 'Ana', color: '#1d5fa8', uid: 'local' },
      { id: 'pedro', name: 'Pedro', color: '#c2571a' },
      { id: 'lurdes', name: 'Vó Lurdes', color: '#2f7d4f' },
    ],
    doctors: [
      { id: 'lia', name: 'Dra. Lia', specialty: 'Cardiologia', phone: '', address: 'Sala 12', notes: '' },
      { id: 'rui', name: 'Dr. Rui', specialty: 'Pediatria', phone: '', address: '', notes: '' },
    ],
    entries: [
      entry({ id: 'e1', kind: 'compromisso', title: 'Reunião da escola', date: today, start_time: '10:00', end_time: '11:00', person_ids: ['ana'] }),
      entry({ id: 'e2', kind: 'consulta', title: 'Retorno', date: day(1), start_time: '14:30', person_ids: ['lurdes'], doctor_id: 'lia', notes: 'Levar os exames' }),
      entry({ id: 'e3', kind: 'compromisso', title: 'Natação', date: day(-5), start_time: '17:00', end_time: '18:00', person_ids: ['pedro'], repeat: 'semana', repeat_until: null, skip: [] }),
      entry({ id: 'e4', kind: 'evento', title: 'Aniversário do Pedro', date: day(6), person_ids: ['ana', 'pedro', 'lurdes'] }),
      entry({ id: 'e5', kind: 'consulta', title: 'Consulta de rotina', date: day(-20), start_time: '09:00', person_ids: ['pedro'], doctor_id: 'rui' }),
    ],
    shopping: [
      item(1, today, 'Bananas', '1 kg', 'frutas', 'ana'), item(2, day(-1), 'Alface', '', 'frutas', 'pedro', true),
      item(3, today, 'Leite', '3 l', 'laticinios', 'lurdes'), item(4, day(-1), 'Queijo', '200 g', 'laticinios', 'ana'),
      item(5, day(-1), 'Ração', '10 kg', 'pet', 'pedro'),
    ],
    medicines: [{ id: 'vitamina', name: 'Vitamina D', dose: '1 cápsula', notes: '', person_id: 'lurdes', times: ['08:00', '20:00'], until: null }],
    doses: [{ id: `vitamina_${today}_08:00`, medicine_id: 'vitamina', date: today, time: '08:00', by: 'ana' }],
  }
}

/** Preenche a agenda na primeira visita. As mudanças de quem visita ficam só no navegador dele. */
export function startDemo() {
  if (!localStorage.getItem(KEY)) localStorage.setItem(KEY, JSON.stringify(sample(todayISO())))
}

export function DemoBanner() {
  return (
    <div className="banner demo" role="note">
      <p><strong>Demonstração.</strong> Os dados são fictícios, e o que você mudar fica só neste navegador.</p>
      <button className="quiet" onClick={() => { localStorage.removeItem(KEY); location.reload() }}>Recomeçar</button>
      <a href="https://github.com/giovaniborges10/agenda-da-familia" target="_blank" rel="noreferrer">Ver o código</a>
    </div>
  )
}
