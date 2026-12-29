// Usa o código real do app e as regras reais contra o emulador do Firestore.
import { initializeApp } from 'firebase/app'
import {
  arrayUnion, collection, connectFirestoreEmulator, deleteDoc, doc, getDoc, getDocs, getFirestore,
  setDoc, updateDoc, writeBatch, type Firestore,
} from 'firebase/firestore'
import { beforeAll, expect, test, vi } from 'vitest'
import { firebaseStore } from '../src/store/firebase'
import type { Data, Entry, Store } from '../src/types'

interface Login { db: Firestore; store: Store; data: Data | null | undefined }
const run = Date.now().toString(36)

function login(name: string): Login {
  const uid = `${name}-${run}`
  const db = getFirestore(initializeApp({ projectId: 'demo-agenda', apiKey: 'x' }, uid))
  connectFirestoreEmulator(db, '127.0.0.1', 8080, { mockUserToken: { sub: uid } })
  const me: Login = { db, store: firebaseStore(db, uid), data: undefined }
  me.store.subscribe((d) => { me.data = d }, () => {})
  return me
}
const until = (check: () => unknown) =>
  vi.waitFor(() => { if (!check()) throw new Error('ainda não') }, 5000)
const denied = (p: Promise<unknown>) => expect(p).rejects.toMatchObject({ code: 'permission-denied' })
const family = (l: Login) => l.data!.family
const entry: Entry = {
  id: 'e1', kind: 'consulta', title: 'Retorno', date: '2027-01-01', end_date: null,
  start_time: '09:00', end_time: null, location: '', notes: '', person_ids: [], doctor_id: 'd1',
}
const doctor = { id: 'd1', name: 'Dra. Lia', specialty: '', phone: '', address: '', notes: '' }

let ana: Login, bia: Login, caio: Login
beforeAll(async () => {
  ana = login('ana'); bia = login('bia'); caio = login('caio')
  await until(() => ana.data === null && bia.data === null && caio.data === null)
  await ana.store.createFamily('Família A', 'Ana')
  await bia.store.createFamily('Família B', 'Bia')
  await until(() => ana.data && bia.data)
  await ana.store.save('doctors', doctor)
  await ana.store.save('entries', entry)
  await until(() => ana.data!.entries.length && ana.data!.doctors.length)
}, 20_000)

test('outra família não lê nem altera nada', async () => {
  const path = `families/${family(ana).id}`
  await denied(getDoc(doc(bia.db, path)))
  await denied(getDocs(collection(bia.db, path, 'entries')))
  await denied(setDoc(doc(bia.db, path, 'doctors/x'), { name: 'x' }))
  await denied(getDocs(collection(bia.db, path, 'shopping')))
  await denied(setDoc(doc(bia.db, path, 'shopping/x'), { name: 'x', done: false, created_at: 1 }))
  await denied(deleteDoc(doc(bia.db, path, 'entries/e1')))
  await denied(deleteDoc(doc(bia.db, path)))
  await denied(getDocs(collection(bia.db, 'invites')))
  await denied(getDocs(collection(bia.db, 'families')))
  await denied(getDoc(doc(bia.db, `users/ana-${run}`)))
  expect(bia.data!.entries).toEqual([])
})
test('sem login não há acesso', async () => {
  const db = getFirestore(initializeApp({ projectId: 'demo-agenda', apiKey: 'x' }, 'anon' + run))
  connectFirestoreEmulator(db, '127.0.0.1', 8080)
  await denied(getDoc(doc(db, `families/${family(ana).id}`)))
  await denied(getDoc(doc(db, `invites/${family(ana).invite_code}`)))
})
test('ninguém se adiciona sem o código certo', async () => {
  const uid = `caio-${run}`, id = family(ana).id
  await denied(updateDoc(doc(caio.db, `families/${id}`), { members: arrayUnion(uid) }))
  await denied(setDoc(doc(caio.db, `users/${uid}`), { familyId: id, code: 'x' }))
  for (const code of ['ERRADOERRADO', family(bia).invite_code]) {
    const batch = writeBatch(caio.db)
    batch.update(doc(caio.db, `families/${id}`), { members: arrayUnion(uid) })
    batch.set(doc(caio.db, `users/${uid}`), { familyId: id, code })
    await denied(batch.commit())
  }
  await expect(caio.store.joinFamily('errado')).rejects.toThrow('invalid_code')
})
test('regras recusam campos inválidos, e quem é da família não mexe nos membros', async () => {
  const path = `families/${family(ana).id}`
  await denied(setDoc(doc(ana.db, path, 'entries/ruim'), { ...entry, kind: 'outro' }))
  await denied(setDoc(doc(ana.db, path, 'entries/ruim'), { ...entry, repeat: 'hora' }))
  await denied(setDoc(doc(ana.db, path, 'people/x'), { name: 'X', color: '#000000', uid: `bia-${run}` }))
  await denied(setDoc(doc(ana.db, path, 'doses/x'), { medicine_id: 'm', date: '2027-01-01', time: '08:00', by: null }))
  await denied(getDocs(collection(bia.db, path, 'medicines')))
  await denied(getDocs(collection(bia.db, path, 'doses')))
  await denied(updateDoc(doc(ana.db, path), { members: arrayUnion(`bia-${run}`) }))
  await denied(updateDoc(doc(ana.db, path), { inviteCode: 'ABCDEFGHJKLM' }))
})
test('código renovado invalida o antigo, e o novo dá acesso ao vivo', async () => {
  const old = family(ana).invite_code!
  await ana.store.renewCode()
  await until(() => family(ana).invite_code !== old)
  await expect(caio.store.joinFamily(old)).rejects.toThrow('invalid_code')
  await caio.store.joinFamily(family(ana).invite_code!.toLowerCase().replace(/(.{4})/g, '$1 '))
  await until(() => caio.data?.entries[0]?.title === 'Retorno')
  await caio.store.save('entries', { ...entry, title: 'Mudou' })
  await until(() => ana.data!.entries[0].title === 'Mudou')
  await ana.store.saveAll('entries', [
    { ...entry, repeat: 'semana', repeat_until: null, skip: ['2027-01-08'] },
    { ...entry, id: 'e2', title: 'Outro', repeat: null, repeat_until: null, skip: [] },
  ])
  await until(() => caio.data!.entries.length === 2 && caio.data!.entries[0].repeat === 'semana')
  await ana.store.remove('entries', 'e2')
  await until(() => caio.data!.entries.length === 1)
  const item = { id: 'i1', name: 'Leite', done: false, created_at: 1 }
  await caio.store.save('shopping', item)
  await until(() => ana.data!.shopping[0]?.name === 'Leite')
  await ana.store.save('shopping', { ...item, done: true })
  await until(() => caio.data!.shopping[0].done)
  await denied(setDoc(doc(ana.db, `families/${family(ana).id}/shopping/ruim`), { ...item, done: 'sim' }))

  // Quem cria já fica ligado ao próprio nome, e outro login pode editar sem desfazer isso.
  const person = ana.data!.people[0]
  expect(person.uid).toBe(`ana-${run}`)
  await caio.store.save('people', { ...person, name: 'Ana Maria' })
  await caio.store.save('people', { id: 'p2', name: 'Caio', color: '#c2571a', uid: `caio-${run}` })
  await until(() => ana.data!.people.length === 2)

  const today = new Date().toLocaleDateString('sv')
  const dose = (date: string) => ({ id: `m1_${date}_08:00`, medicine_id: 'm1', date, time: '08:00', by: 'p2' })
  await caio.store.save('medicines', {
    id: 'm1', name: 'Losartana', dose: '', notes: '', person_id: 'p2', times: ['08:00'], until: null,
  })
  await caio.store.saveAll('doses', [dose(today), dose('2020-01-01')])
  await until(() => ana.data!.medicines.length === 1 && ana.data!.doses.length === 1)
  expect(ana.data!.doses[0].date).toBe(today)
  await expect(caio.store.createFamily('C', 'Caio')).rejects.toThrow('already_in_family')
})
test('sair tira o acesso; o último a sair apaga tudo', async () => {
  const id = family(ana).id, code = family(ana).invite_code
  await ana.store.leave()
  await until(() => ana.data === null)
  await denied(getDoc(doc(ana.db, `families/${id}/entries/e1`)))
  expect(caio.data!.entries).toHaveLength(1)

  // Mais que um lote, para exercitar a exclusão em partes.
  for (let part = 0; part < 2; part++) {
    const batch = writeBatch(caio.db)
    const { id: _, ...fields } = entry
    for (let i = 0; i < 250; i++) batch.set(doc(caio.db, `families/${id}/entries/n${part}-${i}`), fields)
    await batch.commit()
  }
  await caio.store.leave()
  await until(() => caio.data === null)
  expect((await getDoc(doc(bia.db, `invites/${code}`))).exists()).toBe(false)
  const admin = { headers: { Authorization: 'Bearer owner' } }
  const base = 'http://127.0.0.1:8080/v1/projects/demo-agenda/databases/(default)/documents'
  expect(await (await fetch(`${base}/families/${id}/entries`, admin)).json()).toEqual({})
  for (const table of ['shopping', 'medicines', 'doses', 'people'])
    expect(await (await fetch(`${base}/families/${id}/${table}`, admin)).json()).toEqual({})
  expect((await fetch(`${base}/families/${id}`, admin)).status).toBe(404)
  expect(bia.data!.family.name).toBe('Família B')
}, 30_000)
