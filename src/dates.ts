import type { Entry } from './types'

const pad = (n: number) => String(n).padStart(2, '0')
const utc = (iso: string) => new Date(iso + 'T00:00:00Z')

export const todayISO = (d = new Date()) =>
  `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
export const addDays = (iso: string, n: number) => {
  const d = utc(iso)
  d.setUTCDate(d.getUTCDate() + n)
  return d.toISOString().slice(0, 10)
}
export const weekday = (iso: string) => utc(iso).getUTCDay()
export const dayNumber = (iso: string) => Number(iso.slice(8))

export const fmt = (iso: string, options: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat('pt-BR', { ...options, timeZone: 'UTC' }).format(utc(iso))
export const capital = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)

export const addMonths = (month: string, n: number) => {
  const [y, m] = month.split('-').map(Number)
  return new Date(Date.UTC(y, m - 1 + n, 1)).toISOString().slice(0, 7)
}
/** Semanas completas (domingo a sábado) que cobrem o mês "AAAA-MM". */
export const monthGrid = (month: string) => {
  const first = `${month}-01`
  const start = addDays(first, -weekday(first))
  const last = addDays(`${addMonths(month, 1)}-01`, -1)
  const days: string[] = []
  for (let d = start; d <= last || days.length % 7 !== 0; d = addDays(d, 1)) days.push(d)
  return days
}

function easter(year: number) {
  const a = year % 19, b = Math.floor(year / 100), c = year % 100
  const d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25)
  const g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30
  const i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7
  const m = Math.floor((a + 11 * h + 22 * l) / 451), n = h + l - 7 * m + 114
  return `${year}-${pad(Math.floor(n / 31))}-${pad((n % 31) + 1)}`
}
const FIXED: Record<string, string> = {
  '01-01': 'Confraternização Universal', '04-21': 'Tiradentes', '05-01': 'Dia do Trabalho',
  '09-07': 'Independência do Brasil', '10-12': 'Nossa Senhora Aparecida', '11-02': 'Finados',
  '11-15': 'Proclamação da República', '11-20': 'Consciência Negra', '12-25': 'Natal',
}
/** Feriados nacionais. */
export const holiday = (iso: string): string | undefined =>
  FIXED[iso.slice(5)] ??
  (iso === addDays(easter(Number(iso.slice(0, 4))), -2) ? 'Sexta-feira Santa' : undefined)

export const occursOn = (e: Entry, iso: string) => e.date <= iso && iso <= (e.end_date ?? e.date)
export const lastDay = (e: Entry) => e.end_date ?? e.date
export const byTime = (a: Entry, b: Entry) =>
  a.date.localeCompare(b.date) ||
  (a.start_time ?? '').localeCompare(b.start_time ?? '') ||
  a.title.localeCompare(b.title)

export function timeLabel(e: Entry, iso: string) {
  if (e.end_date) {
    if (iso === e.date && e.start_time) return `A partir das ${e.start_time}`
    if (iso === e.end_date && e.end_time) return `Até ${e.end_time}`
    return `Até ${fmt(e.end_date, { day: 'numeric', month: 'short' })}`
  }
  if (!e.start_time) return 'Dia todo'
  return e.end_time ? `${e.start_time} às ${e.end_time}` : e.start_time
}
