import type { Data, Person, Store } from './types'
import { useAction } from './ui'

/** A pessoa da família ligada a este login. */
export const me = (data: Data, store: Store) => data.people.find((p) => p.uid === store.uid)

export const claim = (data: Data, store: Store, person: Person) =>
  store.saveAll('people', [
    ...data.people.filter((p) => p.uid === store.uid && p.id !== person.id).map((p) => ({ ...p, uid: null })),
    { ...person, uid: store.uid },
  ])

/** Pergunta uma única vez qual pessoa está usando este login. */
export function WhoAreYou({ data, store }: { data: Data; store: Store }) {
  const { busy, error, run } = useAction()
  if (me(data, store)) return null
  const free = data.people.filter((p) => !p.uid)
  return (
    <div className="who">
      <p><strong>Quem é você?</strong> Seu nome aparece no que você adicionar ou marcar.</p>
      <div className="actions">
        {free.map((p) => (
          <button key={p.id} className="secondary" disabled={busy} onClick={() => void run(() => claim(data, store, p))}>
            {p.name}
          </button>
        ))}
      </div>
      <p className="hint">Se seu nome não estiver aqui, adicione-o na aba Família.</p>
      {error && <p className="error" role="alert">{error}</p>}
    </div>
  )
}
