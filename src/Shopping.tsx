import { useRef, useState } from 'react'
import { addDays, capital, fmt, todayISO } from './dates'
import { me, WhoAreYou } from './me'
import type { Data, Item, Store } from './types'
import { DangerButton, Dialog, Field, Form, text, useAction } from './ui'

const CATEGORIES: Record<string, { name: string; color: string }> = {
  frutas: { name: 'Frutas e verduras', color: '#2a7a34' },
  laticinios: { name: 'Laticínios e frios', color: '#1d5fa8' },
  carnes: { name: 'Carnes e peixes', color: '#b3263a' },
  padaria: { name: 'Padaria', color: '#a4500f' },
  mercearia: { name: 'Mercearia', color: '#7d6008' },
  congelados: { name: 'Congelados', color: '#0b7280' },
  bebidas: { name: 'Bebidas', color: '#7a3f9c' },
  limpeza: { name: 'Limpeza', color: '#3f51b5' },
  higiene: { name: 'Higiene', color: '#b02f73' },
  bebe: { name: 'Bebê', color: '#0b6fa4' },
  pet: { name: 'Pet', color: '#6b4a35' },
  outros: { name: 'Outros', color: '#56606e' },
}
const known = (category?: string) => (category && category in CATEGORIES ? category : 'outros')

// A ordem segue o mercado de cada um, por isso fica no aparelho.
const ORDER_KEY = 'ordem-das-categorias'
function savedOrder() {
  let saved: string[] = []
  try {
    saved = JSON.parse(localStorage.getItem(ORDER_KEY) ?? '[]')
  } catch { /* volta à ordem padrão */ }
  const order = saved.filter((c) => c in CATEGORIES)
  // Categoria criada depois que a ordem foi salva entra antes de "Outros".
  const added = Object.keys(CATEGORIES).filter((c) => !order.includes(c))
  const at = order.indexOf('outros')
  order.splice(at < 0 ? order.length : at, 0, ...added)
  return order
}

const Icon = ({ d }: { d: string }) => (
  <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="none"
    stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
    <path d={d} />
  </svg>
)

function ItemFields({ item, order, category, onCategory }: {
  item?: Item; order: string[]; category: string; onCategory: (c: string) => void
}) {
  return (
    <>
      <Field label="Item" name="item" required maxLength={120} pattern=".*\S.*" autoComplete="off"
        defaultValue={item?.name} />
      <div className="row">
        <Field label="Quantidade" name="quantity" maxLength={30} placeholder="2, 1 kg…" autoComplete="off"
          defaultValue={item?.quantity} />
        <label className="field">
          <span>Categoria</span>
          <select value={category} onChange={(e) => onCategory(e.target.value)}>
            {order.map((c) => <option key={c} value={c}>{CATEGORIES[c].name}</option>)}
          </select>
        </label>
      </div>
    </>
  )
}

function EditItem({ item, order, store, onClose }: {
  item: Item; order: string[]; store: Store; onClose: () => void
}) {
  const [category, setCategory] = useState(known(item.category))
  return (
    <Dialog title="Editar item" onClose={onClose}>
      <Form submit="Salvar" action={async (f) => {
        await store.save('shopping', { ...item, name: text(f, 'item'), quantity: text(f, 'quantity'), category })
        onClose()
      }} extra={
        <DangerButton label="Excluir" question={`Excluir "${item.name}" da lista?`}
          action={async () => { await store.remove('shopping', item.id); onClose() }} />
      }>
        <ItemFields item={item} order={order} category={category} onCategory={setCategory} />
      </Form>
    </Dialog>
  )
}

function OrderDialog({ order, onChange, onClose }: {
  order: string[]; onChange: (order: string[]) => void; onClose: () => void
}) {
  const move = (i: number, by: number) => {
    const next = [...order]
    next.splice(i + by, 0, ...next.splice(i, 1))
    onChange(next)
  }
  return (
    <Dialog title="Ordem das categorias" onClose={onClose}>
      <p className="hint">Siga a ordem dos corredores do seu mercado. Vale só para este aparelho.</p>
      <ol className="order">
        {order.map((c, i) => (
          <li key={c}>
            <span><i style={{ background: CATEGORIES[c].color }} />{CATEGORIES[c].name}</span>
            <button className="quiet" disabled={i === 0} aria-label={`Subir ${CATEGORIES[c].name}`} onClick={() => move(i, -1)}>Subir</button>
            <button className="quiet" disabled={i === order.length - 1} aria-label={`Descer ${CATEGORIES[c].name}`} onClick={() => move(i, 1)}>Descer</button>
          </li>
        ))}
      </ol>
    </Dialog>
  )
}

const CLOSED_KEY = 'dias-fechados'
function savedClosed(): string[] {
  try {
    return JSON.parse(localStorage.getItem(CLOSED_KEY) ?? '[]')
  } catch {
    return []
  }
}

const addedOn = (item: Item) => todayISO(new Date(item.created_at))
function dayLabel(day: string, today: string) {
  const name = day === today ? 'Hoje' : day === addDays(today, -1) ? 'Ontem' : capital(fmt(day, { weekday: 'long' }))
  const year = day.slice(0, 4) === today.slice(0, 4) ? undefined : 'numeric'
  return `${name}, ${fmt(day, { day: 'numeric', month: 'long', year })}`
}

export function Shopping({ data, store, today }: { data: Data; store: Store; today: string }) {
  const box = useRef<HTMLDivElement>(null)
  const { busy, error, run } = useAction()
  const [category, setCategory] = useState('outros')
  const [editing, setEditing] = useState<Item | null>(null)
  const [ordering, setOrdering] = useState(false)
  const [order, setOrder] = useState(savedOrder)
  const items = [...data.shopping].sort((a, b) => a.created_at - b.created_at)
  const done = items.filter((i) => i.done)
  const days = [...new Set(items.map(addedOn))].sort().reverse()
  const [closed, setClosed] = useState(savedClosed)
  const setDay = (day: string, open: boolean) => {
    const next = closed.filter((d) => d !== day && days.includes(d))
    if (!open) next.push(day)
    setClosed(next)
    localStorage.setItem(CLOSED_KEY, JSON.stringify(next))
  }
  const person = (id?: string | null) => data.people.find((p) => p.id === id)?.name
  return (
    <section className="panel shopping">
      <header className="panel-head">
        <h1>Lista de compras</h1>
      </header>
      <WhoAreYou data={data} store={store} />
      <div ref={box}>
        <Form submit="Adicionar" action={async (f) => {
          await store.save('shopping', {
            id: crypto.randomUUID(), name: text(f, 'item'), quantity: text(f, 'quantity'), category,
            done: false, created_at: Date.now(), added_by: me(data, store)?.id ?? null,
          })
          setDay(todayISO(), true)
          const inputs = box.current?.querySelectorAll('input') ?? []
          for (const input of inputs) input.value = ''
          inputs[0]?.focus()
        }}>
          <ItemFields order={order} category={category} onCategory={setCategory} />
        </Form>
      </div>
      {!items.length && <p className="empty">A lista está vazia.</p>}
      {days.map((day) => {
        const list = items.filter((i) => addedOn(i) === day)
        return (
          <details key={day} className="shopping-day" open={!closed.includes(day)}>
            <summary onClick={(e) => { e.preventDefault(); setDay(day, closed.includes(day)) }}>
              <h2>{dayLabel(day, today)}</h2>
              {closed.includes(day) && <small>{list.length === 1 ? '1 item' : `${list.length} itens`}</small>}
            </summary>
          {order.map((c) => {
            const group = list.filter((i) => known(i.category) === c)
            if (!group.length) return null
            return (
              <details key={c} open className="category" style={{ '--c': CATEGORIES[c].color } as React.CSSProperties}>
                <summary>{CATEGORIES[c].name}</summary>
                <ul>
                  {group.map((i) => (
                    <li key={i.id} className={i.done ? 'done' : undefined}>
                      <button onClick={() => setEditing(i)}>
                        <span className="item"><span>{i.name}</span>{i.quantity && <small>{i.quantity}</small>}</span>
                        {person(i.added_by) && <em>{person(i.added_by)}</em>}
                      </button>
                      <button className="icon" aria-label={`Editar ${i.name}`} onClick={() => setEditing(i)}>
                        <Icon d="M4 20l1-4L16 5l3 3L8 19zM14 7l3 3" />
                      </button>
                      <button className="icon remove" aria-label={`Excluir ${i.name}`} disabled={busy}
                        onClick={() => confirm(`Excluir "${i.name}" da lista?`)
                          && void run(() => store.remove('shopping', i.id))}>
                        <Icon d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5M14 11v5" />
                      </button>
                      <label className="tick">
                        <input type="checkbox" checked={i.done} aria-label={i.name}
                          onChange={() => void run(() => store.save('shopping', { ...i, done: !i.done }))} />
                      </label>
                    </li>
                  ))}
                </ul>
              </details>
            )
          })}
          </details>
        )
      })}
      {error && <p className="error" role="alert">{error}</p>}
      {items.length > 0 && (
        <div className="actions">
          {done.length > 0 && (
            <button className="secondary" disabled={busy}
              onClick={() => void run(() => Promise.all(done.map((i) => store.remove('shopping', i.id))))}>
              Remover itens riscados
            </button>
          )}
          <button className="quiet" onClick={() => setOrdering(true)}>Ordenar categorias</button>
        </div>
      )}
      {editing && <EditItem item={editing} order={order} store={store} onClose={() => setEditing(null)} />}
      {ordering && (
        <OrderDialog order={order} onClose={() => setOrdering(false)} onChange={(next) => {
          setOrder(next)
          localStorage.setItem(ORDER_KEY, JSON.stringify(next))
        }} />
      )}
    </section>
  )
}
