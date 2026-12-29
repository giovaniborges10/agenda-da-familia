export type Kind = 'evento' | 'compromisso' | 'consulta' | 'exame'
export const KINDS: Record<Kind, string> = {
  evento: 'Evento',
  compromisso: 'Compromisso',
  consulta: 'Consulta',
  exame: 'Exame',
}
export const isMedical = (k: Kind) => k === 'consulta' || k === 'exame'

export type Repeat = 'semana' | 'quinzena' | 'mes' | 'ano'

/** "uid" liga a pessoa ao login dela, quando tem um. */
export interface Person { id: string; name: string; color: string; uid?: string | null }
export interface Doctor {
  id: string; name: string; specialty: string; phone: string; address: string; notes: string
}
/** Datas "AAAA-MM-DD" e horas "HH:MM", sempre no horário local. */
export interface Entry {
  id: string; kind: Kind; title: string
  date: string; end_date: string | null
  start_time: string | null; end_time: string | null
  location: string; notes: string
  person_ids: string[]; doctor_id: string | null
  /** Ausentes em registros antigos. "skip" são os dias tirados da repetição. */
  repeat?: Repeat | null; repeat_until?: string | null; skip?: string[]
}
export interface Item {
  id: string; name: string; done: boolean; created_at: number
  /** Ausentes em itens antigos. "added_by" é o id da pessoa. */
  quantity?: string; category?: string; added_by?: string | null
}
export interface Medicine {
  id: string; name: string; dose: string; notes: string
  person_id: string | null; times: string[]; until: string | null
}
/** Uma dose tomada. O id vem do remédio, do dia e da hora, então nunca duplica. */
export interface Dose { id: string; medicine_id: string; date: string; time: string; by: string | null }
export interface Tables {
  people: Person; doctors: Doctor; entries: Entry; shopping: Item; medicines: Medicine; doses: Dose
}
export interface Data {
  family: { id: string; name: string; invite_code: string | null }
  people: Person[]; doctors: Doctor[]; entries: Entry[]; shopping: Item[]
  medicines: Medicine[]
  /** Só as de ontem em diante. */
  doses: Dose[]
}

export interface Store {
  /** false: dados só neste aparelho, sem login. */
  shared: boolean
  /** Identifica o login (ver Person.uid). */
  uid: string
  /**
   * Entrega a agenda agora e a cada mudança, deste ou de outro aparelho.
   * null quando o usuário ainda não tem família. Retorna a função que cancela.
   */
  subscribe(onData: (data: Data | null) => void, onError: (e: unknown) => void): () => void
  save<T extends keyof Tables>(table: T, row: Tables[T]): Promise<void>
  /** Grava vários registros de uma vez: ou todos, ou nenhum. */
  saveAll<T extends keyof Tables>(table: T, rows: Tables[T][]): Promise<void>
  remove(table: keyof Tables, id: string): Promise<void>
  createFamily(name: string, person: string): Promise<void>
  joinFamily(code: string): Promise<void>
  renewCode(): Promise<void>
  leave(): Promise<void>
}
