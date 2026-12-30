import { onAuthStateChanged, type User } from 'firebase/auth'
import { useEffect, useMemo, useState } from 'react'
import { Agenda, Month } from './Agenda'
import { Auth, Welcome } from './Auth'
import { todayISO } from './dates'
import { DemoBanner, isDemo } from './demo'
import { Doctors } from './Doctors'
import { EntryForm, type Draft } from './EntryForm'
import { Family } from './Family'
import { Medicines } from './Medicines'
import { ReminderDialog, Reminders } from './Reminders'
import { Shopping } from './Shopping'
import { errorText, firebase, firebaseStore, localStore, signOut } from './store'
import type { Occurrence } from './repeat'
import type { Data, Store } from './types'

export function App() {
  return firebase ? <Account {...firebase} /> : <Home store={localStore} />
}

function Account({ auth, db }: NonNullable<typeof firebase>) {
  const [user, setUser] = useState<User | null | undefined>()
  useEffect(() => onAuthStateChanged(auth, setUser), [auth])
  const uid = user?.uid
  const store = useMemo(() => (uid ? firebaseStore(db, uid) : null), [db, uid])
  if (user === undefined) return <p className="loading">Abrindo a agenda…</p>
  if (!store) return <Auth auth={auth} />
  return <Home key={uid} store={store} signOut={() => void signOut()} />
}

const TABS = { agenda: 'Agenda', mes: 'Mês', medicos: 'Médicos', remedios: 'Remédios', compras: 'Lista de compras', familia: 'Família' }
type Tab = keyof typeof TABS

function Home({ store, signOut }: { store: Store; signOut?: () => void }) {
  const [data, setData] = useState<Data | null | undefined>()
  const [error, setError] = useState('')
  const [tab, setTab] = useState<Tab>('agenda')
  const [draft, setDraft] = useState<Draft | null>(null)
  const [alarm, setAlarm] = useState<Occurrence | null>(null)
  const [who, setWho] = useState<string | null>(null)
  const [today, setToday] = useState(todayISO)

  const [online, setOnline] = useState(navigator.onLine)

  useEffect(() => store.subscribe(
    (d) => { setData(d); setError('') },
    (e) => setError(errorText(e)),
  ), [store])
  useEffect(() => {
    const tick = () => setToday(todayISO())
    const network = () => setOnline(navigator.onLine)
    const timer = setInterval(tick, 60_000)
    document.addEventListener('visibilitychange', tick)
    addEventListener('online', network)
    addEventListener('offline', network)
    return () => {
      clearInterval(timer)
      document.removeEventListener('visibilitychange', tick)
      removeEventListener('online', network)
      removeEventListener('offline', network)
    }
  }, [])

  const warning = error && <p className="error banner" role="alert">{error}</p>
  if (data === undefined) return warning || <p className="loading">Abrindo a agenda…</p>
  if (data === null) return <Welcome store={store} signOut={signOut} />

  const filter = data.people.some((p) => p.id === who) ? who : null
  const entries = filter ? data.entries.filter((e) => e.person_ids.includes(filter)) : data.entries
  const add = (date: string) => setDraft({ date, person_ids: filter ? [filter] : [] })
  const shared = { data, entries, today, open: setDraft, add }
  const calendar = tab === 'agenda' || tab === 'mes'

  return (
    <div className="app">
      <nav className="tabs" aria-label="Seções">
        {(Object.keys(TABS) as Tab[]).map((t) => (
          <button key={t} aria-current={t === tab ? 'page' : undefined} onClick={() => setTab(t)}>{TABS[t]}</button>
        ))}
      </nav>
      <main>
        {isDemo && <DemoBanner />}
        {warning}
        {store.shared && !online && (
          <p className="banner" role="status">Sem internet. O que você mudar será enviado quando a conexão voltar.</p>
        )}
        {calendar && (
          <div className="toolbar">
            {data.people.length > 1 && (
              <div className="filter" role="group" aria-label="Mostrar agenda de">
                <button aria-pressed={!filter} onClick={() => setWho(null)}>Todos</button>
                {data.people.map((p) => (
                  <button key={p.id} aria-pressed={filter === p.id} onClick={() => setWho(p.id)}>
                    <i style={{ background: p.color }} />{p.name}
                  </button>
                ))}
              </div>
            )}
            <button className="primary add" onClick={() => add(today)}>Adicionar</button>
          </div>
        )}
        {tab === 'agenda' && <Reminders data={data} entries={entries} today={today} remind={setAlarm} />}
        {tab === 'agenda' && <Agenda {...shared} />}
        {tab === 'mes' && <Month {...shared} />}
        {tab === 'medicos' && <Doctors data={data} store={store} today={today} schedule={setDraft} />}
        {tab === 'remedios' && <Medicines data={data} store={store} today={today} />}
        {tab === 'compras' && <Shopping data={data} store={store} today={today} />}
        {tab === 'familia' && <Family data={data} store={store} signOut={signOut} />}
      </main>
      {draft && <EntryForm key={draft.id ?? 'novo'} draft={draft} data={data} store={store} onClose={() => setDraft(null)} remind={setAlarm} />}
      {alarm && <ReminderDialog entry={alarm} onClose={() => setAlarm(null)} />}
    </div>
  )
}
