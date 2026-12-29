import { addDays, addMonths, byTime, lastDay } from './dates'
import type { Entry, Repeat } from './types'

/** Um dia concreto na agenda. "series" aponta para o registro que se repete. */
export type Occurrence = Entry & { series?: Entry }

export const REPEATS: Record<Repeat, string> = {
  semana: 'Toda semana',
  quinzena: 'A cada 2 semanas',
  mes: 'Todo mês',
  ano: 'Todo ano',
}
/** Quanto do futuro a Agenda mostra de algo que se repete. */
const AHEAD = 30

const daysBetween = (a: string, b: string) => Math.round((Date.parse(b) - Date.parse(a)) / 86_400_000)

/** Mesmo dia, n meses depois; dia 31 vira o último dia nos meses mais curtos. */
function sameDay(iso: string, n: number) {
  const month = addMonths(iso.slice(0, 7), n)
  const last = addDays(`${addMonths(month, 1)}-01`, -1)
  const day = `${month}-${iso.slice(8)}`
  return day < last ? day : last
}
const STEP: Record<Repeat, (iso: string, n: number) => string> = {
  semana: (iso, n) => addDays(iso, 7 * n),
  quinzena: (iso, n) => addDays(iso, 14 * n),
  mes: sameDay,
  ano: (iso, n) => sameDay(iso, 12 * n),
}

/** Os dias de um registro que tocam o período, em ordem. */
function daysOf(e: Entry, from: string, to: string): Occurrence[] {
  if (!e.repeat) return e.date <= to && lastDay(e) >= from ? [e] : []
  const length = daysBetween(e.date, lastDay(e))
  const end = e.repeat_until && e.repeat_until < to ? e.repeat_until : to
  const found: Occurrence[] = []
  for (let n = 0; ; n++) {
    const date = STEP[e.repeat](e.date, n)
    if (date > end) return found
    if (addDays(date, length) < from || e.skip?.includes(date)) continue
    found.push({ ...e, date, end_date: length ? addDays(date, length) : null, series: e })
  }
}

export const expand = (entries: Entry[], from: string, to: string) =>
  entries.flatMap((e) => daysOf(e, from, to)).sort(byTime)

/** Primeiro dia que ainda não terminou. */
export function nextDay(e: Entry, today: string): Occurrence | undefined {
  // Um ano e pouco basta para achar a próxima repetição, mesmo anual e com um dia excluído.
  const start = e.date > today ? e.date : today
  return daysOf(e, today, addDays(start, 800))[0]
}

/** O que vem depois de hoje: tudo o que é único e o próximo mês do que se repete. */
export function upcoming(entries: Entry[], today: string) {
  const tomorrow = addDays(today, 1)
  return entries
    .flatMap((e) => {
      if (!e.repeat) return e.date > today ? [e] : []
      const soon = daysOf(e, tomorrow, addDays(today, AHEAD)).filter((o) => o.date > today)
      if (soon.length) return soon
      const next = nextDay(e, tomorrow)
      return next && next.date > today ? [next] : []
    })
    .sort(byTime)
}

const startsHere = (o: Occurrence) => !daysOf(o.series!, o.series!.date, addDays(o.date, -1)).some((d) => d.date < o.date)
const without = (o: Occurrence): Entry => ({ ...o.series!, skip: [...(o.series!.skip ?? []), o.date] })
const endedBefore = (o: Occurrence): Entry => ({ ...o.series!, repeat_until: addDays(o.date, -1) })

/** Registros a gravar quando a mudança vale só para um dia: ele vira um registro próprio. */
export const changeOne = (o: Occurrence, changed: Entry, id: string): Entry[] => [
  { ...changed, id, repeat: null, repeat_until: null, skip: [] },
  without(o),
]
/** Registros a gravar quando a mudança vale daqui em diante; o passado fica como estava. */
export function changeFollowing(o: Occurrence, changed: Entry, id: string): Entry[] {
  const shift = daysBetween(o.date, changed.date)
  const skip = (o.series!.skip ?? []).filter((d) => d > o.date).map((d) => addDays(d, shift))
  if (startsHere(o)) return [{ ...changed, id: o.id, skip }]
  return [{ ...changed, id, skip }, endedBefore(o)]
}
export const removeOne = without
/** null: não sobra nenhum dia, o registro inteiro pode ser excluído. */
export const removeFollowing = (o: Occurrence): Entry | null => (startsHere(o) ? null : endedBefore(o))

/** Regra de repetição no padrão dos calendários, a partir deste dia. */
export function rrule(o: Occurrence): string | null {
  const series = o.series ?? o
  if (!series.repeat) return null
  const day = Number(series.date.slice(8))
  // Sem isto, os calendários pulam os meses que não têm dia 29, 30 ou 31.
  const short = day > 28
    ? `;BYMONTHDAY=${[28, 29, 30, 31].filter((d) => d <= day).join(',')};BYSETPOS=-1` : ''
  const rule = {
    semana: 'FREQ=WEEKLY',
    quinzena: 'FREQ=WEEKLY;INTERVAL=2',
    mes: `FREQ=MONTHLY${short}`,
    ano: short ? `FREQ=YEARLY;BYMONTH=${Number(series.date.slice(5, 7))}${short}` : 'FREQ=YEARLY',
  }[series.repeat]
  if (!series.repeat_until) return rule
  return `${rule};UNTIL=${series.repeat_until.replace(/-/g, '')}${series.start_time ? 'T235959' : ''}`
}
