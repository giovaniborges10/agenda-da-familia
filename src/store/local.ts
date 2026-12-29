import type { Data, Store } from '../types'

const KEY = 'agenda-familia'
const read = (): Data | null => {
  const data = JSON.parse(localStorage.getItem(KEY) ?? 'null')
  // Agendas antigas não têm os campos criados depois.
  return data && { shopping: [], medicines: [], doses: [], ...data }
}
const listeners = new Set<() => void>()
const changed = () => listeners.forEach((l) => l())
const write = (d: Data) => {
  localStorage.setItem(KEY, JSON.stringify(d))
  changed()
}

/** Guarda tudo neste navegador. Usado quando o Firebase não está configurado. */
export const localStore: Store = {
  shared: false,
  uid: 'local',
  save: (table, row) => localStore.saveAll(table, [row]),
  async saveAll(table, changed) {
    const data = read()!
    const rows = data[table] as { id: string }[]
    for (const row of changed) {
      const i = rows.findIndex((r) => r.id === row.id)
      if (i < 0) rows.push(row)
      else rows[i] = row
    }
    write(data)
  },
  async remove(table, id) {
    const data = read()!
    const rows = data[table] as { id: string }[]
    const i = rows.findIndex((r) => r.id === id)
    if (i >= 0) rows.splice(i, 1)
    for (const e of data.entries) {
      if (e.doctor_id === id) e.doctor_id = null
      e.person_ids = e.person_ids.filter((p) => p !== id)
    }
    write(data)
  },
  async createFamily(name, person) {
    write({
      family: { id: 'local', name, invite_code: null },
      people: [{ id: crypto.randomUUID(), name: person, color: '#1d5fa8', uid: 'local' }],
      doctors: [],
      entries: [],
      shopping: [],
      medicines: [],
      doses: [],
    })
  },
  async joinFamily() {},
  async renewCode() {},
  async leave() {
    localStorage.removeItem(KEY)
    changed()
  },
  subscribe(onData) {
    const emit = () => onData(read())
    const otherTab = (e: StorageEvent) => e.key === KEY && emit()
    listeners.add(emit)
    addEventListener('storage', otherTab)
    emit()
    return () => {
      listeners.delete(emit)
      removeEventListener('storage', otherTab)
    }
  },
}
