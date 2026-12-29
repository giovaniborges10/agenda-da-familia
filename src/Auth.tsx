import {
  createUserWithEmailAndPassword, GoogleAuthProvider, sendPasswordResetEmail,
  signInWithEmailAndPassword, signInWithPopup, type Auth as FirebaseAuth,
} from 'firebase/auth'
import { useState } from 'react'
import type { Store } from './types'
import { Field, Form, text, useAction } from './ui'

type Mode = 'entrar' | 'criar' | 'recuperar'
const TITLES: Record<Mode, string> = {
  entrar: 'Entrar', criar: 'Criar conta', recuperar: 'Enviar link',
}

export function Auth({ auth }: { auth: FirebaseAuth }) {
  const [mode, setMode] = useState<Mode>('entrar')
  const [sent, setSent] = useState('')
  const google = useAction()

  async function submit(f: FormData) {
    const email = text(f, 'email')
    const password = String(f.get('password') ?? '')
    if (mode === 'entrar') await signInWithEmailAndPassword(auth, email, password)
    else if (mode === 'criar') await createUserWithEmailAndPassword(auth, email, password)
    else {
      await sendPasswordResetEmail(auth, email)
      setSent(`Se ${email} tiver conta, o link para trocar a senha chega em instantes.`)
    }
  }
  const withGoogle = () => google.run(async () => {
    try {
      await signInWithPopup(auth, new GoogleAuthProvider())
    } catch (e) {
      // Fechar a janela é desistir, não um erro.
      if (!/popup-closed|cancelled-popup/.test((e as { code?: string }).code ?? '')) throw e
    }
  })
  const go = (m: Mode) => () => { setMode(m); setSent('') }

  return (
    <main className="gate">
      <h1>Agenda da família</h1>
      {sent ? <p role="status">{sent}</p> : (
        <Form key={mode} submit={TITLES[mode]} action={submit}>
          <Field label="E-mail" name="email" type="email" autoComplete="email" required />
          {mode !== 'recuperar' && (
            <Field label="Senha" name="password" type="password" required minLength={8}
              autoComplete={mode === 'criar' ? 'new-password' : 'current-password'} />
          )}
        </Form>
      )}
      {mode !== 'recuperar' && (
        <button className="secondary google" disabled={google.busy} onClick={() => void withGoogle()}>
          Continuar com o Google
        </button>
      )}
      {google.error && <p className="error" role="alert">{google.error}</p>}
      <nav className="gate-links">
        {mode !== 'entrar' && <button className="quiet" onClick={go('entrar')}>Já tenho conta</button>}
        {mode !== 'criar' && <button className="quiet" onClick={go('criar')}>Criar conta</button>}
        {mode === 'entrar' && <button className="quiet" onClick={go('recuperar')}>Esqueci a senha</button>}
      </nav>
    </main>
  )
}

export function Welcome({ store, signOut }: { store: Store; signOut?: () => void }) {
  const [joining, setJoining] = useState(false)
  return (
    <main className="gate">
      <h1>{joining ? 'Entrar numa família' : 'Comece sua agenda'}</h1>
      {joining ? (
        <Form key="join" submit="Entrar na família" action={(f) => store.joinFamily(text(f, 'code'))}>
          <Field label="Código do convite" name="code" required autoComplete="off" />
        </Form>
      ) : (
        <Form key="create" submit="Criar agenda" action={(f) => store.createFamily(text(f, 'family'), text(f, 'person'))}>
          <Field label="Nome da família" name="family" placeholder="Família Silva" required maxLength={80} pattern=".*\S.*" />
          <Field label="Seu nome" name="person" required maxLength={80} pattern=".*\S.*" autoComplete="given-name" />
        </Form>
      )}
      <nav className="gate-links">
        {store.shared && (
          <button className="quiet" onClick={() => setJoining(!joining)}>
            {joining ? 'Criar uma família nova' : 'Tenho um código de convite'}
          </button>
        )}
        {signOut && <button className="quiet" onClick={signOut}>Sair da conta</button>}
      </nav>
    </main>
  )
}
