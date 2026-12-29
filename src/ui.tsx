import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { errorText } from './store'
import type { Person } from './types'

export function Dialog({ title, onClose, children }: {
  title: string; onClose: () => void; children: ReactNode
}) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const el = ref.current!
    if (!el.open) el.showModal()
    return () => el.close()
  }, [])
  return (
    <dialog ref={ref} aria-label={title} onCancel={(e) => { e.preventDefault(); onClose() }}>
      <header className="dialog-head">
        <h2>{title}</h2>
        <button type="button" className="quiet" onClick={onClose}>Fechar</button>
      </header>
      {children}
    </dialog>
  )
}

/** Formulário que trava enquanto envia e mostra o erro no lugar. */
export function Form({ submit, action, children, extra }: {
  submit: string; action: (f: FormData) => Promise<unknown>; children: ReactNode; extra?: ReactNode
}) {
  const { busy, error, run } = useAction()
  const onSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const data = new FormData(e.currentTarget)
    void run(() => action(data))
  }
  return (
    <form onSubmit={onSubmit}>
      {children}
      {error && <p className="error" role="alert">{error}</p>}
      <div className="actions">
        <button className="primary" disabled={busy}>{busy ? 'Aguarde…' : submit}</button>
        {extra}
      </div>
    </form>
  )
}

export function useAction() {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  async function run(fn: () => Promise<unknown>) {
    setBusy(true)
    setError('')
    try {
      await fn()
    } catch (e) {
      setError(errorText(e))
    } finally {
      setBusy(false)
    }
  }
  return { busy, error, run }
}

/** Botão que pede confirmação antes de apagar. */
export function DangerButton({ label, question, action }: {
  label: string; question: string; action: () => Promise<unknown>
}) {
  const { busy, error, run } = useAction()
  return (
    <>
      <button type="button" className="danger" disabled={busy}
        onClick={() => confirm(question) && void run(action)}>{label}</button>
      {error && <p className="error" role="alert">{error}</p>}
    </>
  )
}

export function Field({ label, ...props }: { label: string } & React.ComponentProps<'input'>) {
  return <label className="field"><span>{label}</span><input {...props} /></label>
}
export function Area({ label, ...props }: { label: string } & React.ComponentProps<'textarea'>) {
  return <label className="field"><span>{label}</span><textarea rows={3} {...props} /></label>
}

export function People({ ids, people }: { ids: string[]; people: Person[] }) {
  const who = people.filter((p) => ids.includes(p.id))
  if (!who.length) return null
  return (
    <span className="people">
      {who.map((p) => (
        <span key={p.id} className="person"><i style={{ background: p.color }} />{p.name}</span>
      ))}
    </span>
  )
}

export const text = (f: FormData, name: string) => String(f.get(name) ?? '').trim()
