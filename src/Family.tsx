import { useState } from 'react'
import type { Data, Person, Store } from './types'
import { claim } from './me'
import { DangerButton, Dialog, Field, Form, text, useAction } from './ui'

const COLORS: [string, string][] = [
  ['#1d5fa8', 'Azul'], ['#c2571a', 'Laranja'], ['#2f7d4f', 'Verde'], ['#8a3f9c', 'Roxo'],
  ['#b3306b', 'Rosa'], ['#0f7c85', 'Turquesa'], ['#8a6a12', 'Mostarda'], ['#5a4636', 'Marrom'],
]

export function Family({ data, store, signOut }: {
  data: Data; store: Store; signOut?: () => void
}) {
  const [editing, setEditing] = useState<Person | 'novo' | null>(null)
  const [copied, setCopied] = useState(false)
  const { busy, error, run } = useAction()
  const person = editing === 'novo' ? null : editing
  const close = () => setEditing(null)
  const free = COLORS.find(([c]) => !data.people.some((p) => p.color === c)) ?? COLORS[0]
  const code = data.family.invite_code?.replace(/(.{4})(?=.)/g, '$1 ')
  return (
    <section className="panel">
      <header className="panel-head">
        <h1>{data.family.name}</h1>
        <button className="secondary" onClick={() => setEditing('novo')}>Adicionar pessoa</button>
      </header>
      <ul className="family">
        {data.people.map((p) => (
          <li key={p.id}><button onClick={() => setEditing(p)}><i style={{ background: p.color }} />{p.name}{p.uid === store.uid && ' (você)'}<span>Editar</span></button></li>
        ))}
      </ul>

      {code ? (
        <div className="block">
          <h2>Convidar para a agenda</h2>
          <p>Quem tiver este código vê e edita tudo, inclusive as consultas. Envie só para a família.</p>
          <p className="code">{code}</p>
          <div className="actions">
            <button className="secondary" onClick={() => void run(async () => {
              await navigator.clipboard.writeText(code)
              setCopied(true)
            })}>{copied ? 'Código copiado' : 'Copiar código'}</button>
            <button className="quiet" disabled={busy} onClick={() => void run(async () => {
              await store.renewCode(); setCopied(false)
            })}>Gerar outro código</button>
          </div>
          {error && <p className="error" role="alert">{error}</p>}
        </div>
      ) : (
        <div className="block">
          <h2>Só neste aparelho</h2>
          <p>Os dados ficam guardados neste navegador. Login e agenda compartilhada aparecem quando o Firebase for configurado.</p>
        </div>
      )}
      <div className="block actions">
        {signOut && <button className="secondary" onClick={signOut}>Sair da conta</button>}
        <DangerButton label={store.shared ? 'Deixar a família' : 'Apagar todos os dados'}
          question={store.shared
            ? 'Deixar esta família? Se você for o último login, toda a agenda será apagada.'
            : 'Apagar toda a agenda deste aparelho? Não dá para desfazer.'}
          action={async () => { await store.leave() }} />
      </div>

      {editing && (
        <Dialog title={person ? 'Editar pessoa' : 'Adicionar pessoa'} onClose={close}>
          <Form submit="Salvar" action={async (f) => {
            const row: Person = {
              id: person?.id ?? crypto.randomUUID(), name: text(f, 'name'), color: text(f, 'color'),
              uid: person?.uid ?? null,
            }
            if (f.get('me')) await claim(data, store, row)
            else await store.save('people', row.uid === store.uid ? { ...row, uid: null } : row)
            close()
          }} extra={person && (
            <DangerButton label="Excluir" question={`Excluir ${person.name}? Os compromissos continuam na agenda.`}
              action={async () => { await store.remove('people', person.id); close() }} />
          )}>
            <Field label="Nome" name="name" required maxLength={80} pattern=".*\S.*" defaultValue={person?.name} />
            <fieldset className="choices">
              <legend>Cor</legend>
              {COLORS.map(([c, name]) => (
                <label key={c}>
                  <input type="radio" name="color" value={c} defaultChecked={c === (person?.color ?? free[0])} />
                  <span><i style={{ background: c }} />{name}</span>
                </label>
              ))}
            </fieldset>
            <label className="check">
              <input type="checkbox" name="me" defaultChecked={person?.uid === store.uid} />
              Esta pessoa sou eu
            </label>
          </Form>
        </Dialog>
      )}
    </section>
  )
}
