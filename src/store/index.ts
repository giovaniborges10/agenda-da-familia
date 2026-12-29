import { initializeApp } from 'firebase/app'
import { connectAuthEmulator, getAuth, signOut as authSignOut } from 'firebase/auth'
import {
  clearIndexedDbPersistence, connectFirestoreEmulator, initializeFirestore, persistentLocalCache,
  persistentMultipleTabManager, terminate, waitForPendingWrites,
} from 'firebase/firestore'
import { localStore } from './local'

export { firebaseStore } from './firebase'
export { localStore }

function connect(apiKey: string, projectId: string) {
  const app = initializeApp({ apiKey, projectId, authDomain: `${projectId}.firebaseapp.com` })
  const auth = getAuth(app)
  auth.languageCode = 'pt-BR'
  const db = initializeFirestore(app, {
    localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }),
  })
  if (import.meta.env.VITE_FIREBASE_EMULATOR) {
    connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true })
    connectFirestoreEmulator(db, '127.0.0.1', 8080)
  }
  return { auth, db }
}

const key = import.meta.env.VITE_FIREBASE_API_KEY
const project = import.meta.env.VITE_FIREBASE_PROJECT_ID
/** null quando o Firebase não está configurado: o app roda em modo local. */
export const firebase = key && project ? connect(key, project) : null

/** Sai da conta e apaga do aparelho a cópia offline da agenda. */
export async function signOut() {
  const { auth, db } = firebase!
  const sent = await Promise.race([
    waitForPendingWrites(db).then(() => true),
    new Promise<false>((done) => setTimeout(() => done(false), 3000)),
  ])
  if (!sent && !confirm('Há alterações que ainda não foram enviadas e serão perdidas. Sair mesmo assim?'))
    return
  await authSignOut(auth)
  await terminate(db)
  // Falha se o app estiver aberto em outra aba.
  await clearIndexedDbPersistence(db).catch(() => {})
  location.reload()
}

const MESSAGES: [RegExp, string][] = [
  [/invalid_code/, 'Código não encontrado. Confira com quem enviou o convite.'],
  [/already_in_family/, 'Você já faz parte de uma família. Recarregue a página.'],
  [/invalid-credential|wrong-password|user-not-found/, 'E-mail ou senha incorretos.'],
  [/email-already-in-use/, 'Este e-mail já tem conta. Use Entrar.'],
  [/invalid-email/, 'E-mail inválido.'],
  [/password/, 'Senha recusada. Use uma diferente, com pelo menos 8 caracteres.'],
  [/too-many-requests/, 'Muitas tentativas. Aguarde alguns minutos.'],
  [/popup-blocked/, 'O navegador bloqueou a janela do Google. Libere pop-ups e tente de novo.'],
  [/permission-denied/, 'Você não tem mais acesso a esta agenda. Recarregue a página.'],
  [/resource-exhausted/, 'O limite gratuito de hoje acabou. Tente de novo amanhã.'],
  [/network|unavailable|offline/i, 'Sem conexão. Verifique a internet e tente de novo.'],
]
export function errorText(e: unknown) {
  const { code = '', message = String(e) } = (e ?? {}) as { code?: string; message?: string }
  const raw = `${code} ${message}`
  return MESSAGES.find(([re]) => re.test(raw))?.[1] ?? `Não foi possível concluir (${message}).`
}
