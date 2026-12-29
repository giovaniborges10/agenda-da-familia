import {
  arrayRemove, arrayUnion, collection, deleteDoc, doc, getDocsFromServer, onSnapshot,
  query, runTransaction, where, writeBatch, type Firestore,
} from 'firebase/firestore'
import { addDays, todayISO } from '../dates'
import type { Data, Store, Tables } from '../types'

const TABLES = ['people', 'doctors', 'entries', 'shopping', 'medicines', 'doses'] as const
const BATCH = 400
// Sem I, O, 0 e 1, que se confundem ao digitar.
const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
const newCode = () =>
  Array.from(crypto.getRandomValues(new Uint8Array(12)), (b) => ALPHABET[b & 31]).join('')

export function firebaseStore(db: Firestore, uid: string): Store {
  const userRef = doc(db, 'users', uid)
  const familyRef = (id: string) => doc(db, 'families', id)
  const inviteRef = (code: string) => doc(db, 'invites', code)
  let familyId = ''
  let report: (e: unknown) => void = () => {}
  let follow: (id: string) => void = () => {}
  let stopFamily = () => {}

  // As doses se acumulam todo dia; só as recentes interessam à tela.
  const source = (id: string, table: keyof Tables) => {
    const rows = collection(db, 'families', id, table)
    return table === 'doses' ? query(rows, where('date', '>=', addDays(todayISO(), -1))) : rows
  }

  /**
   * O Firestore grava primeiro no aparelho e só confirma quando chega ao servidor.
   * Sem internet a confirmação não vem, então não prendemos a tela esperando por ela.
   */
  function settle(write: Promise<void>) {
    let waiting = true
    const patience = new Promise<void>((done) =>
      setTimeout(() => { waiting = false; done() }, navigator.onLine === false ? 0 : 4000))
    write.catch((e) => { if (!waiting) report(e) })
    return Promise.race([write, patience])
  }

  return {
    shared: true,
    uid,

    subscribe(onData, onError) {
      report = onError

      follow = (id) => {
        const part: Partial<Data> = {}
        const emit = () => {
          if (part.family && TABLES.every((t) => part[t])) onData({ ...part } as Data)
        }
        const stops = [
          onSnapshot(familyRef(id), (s) => {
            if (!s.exists()) return
            part.family = { id, name: s.get('name'), invite_code: s.get('inviteCode') }
            emit()
          }, onError),
          ...TABLES.map((table) =>
            onSnapshot(source(id, table), (s) => {
              Object.assign(part, { [table]: s.docs.map((d) => ({ ...d.data(), id: d.id })) })
              emit()
            }, onError)),
        ]
        stopFamily = () => {
          stops.forEach((stop) => stop())
          stopFamily = () => {}
        }
      }

      const stopUser = onSnapshot(userRef, { includeMetadataChanges: true }, (s) => {
        // "Não existe" vindo do cache só quer dizer que ainda não falamos com o servidor.
        if (!s.exists() && s.metadata.fromCache) {
          if (navigator.onLine === false) onError(new Error('network'))
          return
        }
        const next: string = s.get('familyId') ?? ''
        if (next && next === familyId) return
        stopFamily()
        familyId = next
        if (next) follow(next)
        else onData(null)
      }, onError)

      return () => {
        stopUser()
        stopFamily()
        familyId = ''
      }
    },

    save<T extends keyof Tables>(table: T, row: Tables[T]) {
      return this.saveAll(table, [row])
    },
    saveAll(table, rows) {
      const batch = writeBatch(db)
      for (const { id, ...fields } of rows) batch.set(doc(db, 'families', familyId, table, id), fields)
      return settle(batch.commit())
    },
    // Referências a pessoas e médicos excluídos são ignoradas pela interface.
    remove: (table, id) => settle(deleteDoc(doc(db, 'families', familyId, table, id))),

    // Daqui em diante, transações: exigem internet e valem por inteiro ou não valem.
    createFamily: (name, person) =>
      runTransaction(db, async (tx) => {
        if ((await tx.get(userRef)).exists()) throw new Error('already_in_family')
        const family = doc(collection(db, 'families'))
        const code = newCode()
        tx.set(family, { name, inviteCode: code, members: [uid] })
        tx.set(inviteRef(code), { familyId: family.id })
        tx.set(userRef, { familyId: family.id, code })
        tx.set(doc(collection(family, 'people')), { name: person, color: '#1d5fa8', uid })
      }),

    joinFamily(typed) {
      const code = typed.toUpperCase().replace(/[^A-Z0-9]/g, '')
      return runTransaction(db, async (tx) => {
        if (!code) throw new Error('invalid_code')
        if ((await tx.get(userRef)).exists()) throw new Error('already_in_family')
        const invite = await tx.get(inviteRef(code))
        if (!invite.exists()) throw new Error('invalid_code')
        const id: string = invite.get('familyId')
        tx.update(familyRef(id), { members: arrayUnion(uid) })
        tx.set(userRef, { familyId: id, code })
      })
    },

    renewCode: () =>
      runTransaction(db, async (tx) => {
        const family = await tx.get(familyRef(familyId))
        const code = newCode()
        tx.update(family.ref, { inviteCode: code })
        tx.set(inviteRef(code), { familyId })
        tx.delete(inviteRef(family.get('inviteCode')))
      }),

    // Quando o último login sai, a família e os dados dela são apagados.
    async leave() {
      const id = familyId
      const exit = (purged: boolean) =>
        runTransaction(db, async (tx) => {
          const family = await tx.get(familyRef(id))
          const last = family.get('members').length === 1
          if (last && !purged) return false
          tx.delete(userRef)
          if (last) {
            tx.delete(family.ref)
            tx.delete(inviteRef(family.get('inviteCode')))
          } else tx.update(family.ref, { members: arrayRemove(uid) })
          return true
        })
      // Perder o acesso com as escutas abertas as derruba e atrapalha o aviso da saída.
      stopFamily()
      try {
        if (await exit(false)) return
        for (const table of TABLES) {
          const { docs } = await getDocsFromServer(collection(db, 'families', id, table))
          for (let i = 0; i < docs.length; i += BATCH) {
            const batch = writeBatch(db)
            docs.slice(i, i + BATCH).forEach((d) => batch.delete(d.ref))
            await batch.commit()
          }
        }
        await exit(true)
      } catch (e) {
        follow(id)
        throw e
      }
    },
  }
}
