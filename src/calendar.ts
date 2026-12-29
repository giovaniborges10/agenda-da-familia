import { addDays, lastDay } from './dates'
import { rrule, type Occurrence } from './repeat'
import type { Entry, Medicine } from './types'

const compact = (s: string) => s.replace(/[-:]/g, '')

/** Início e fim no formato de calendário, em horário local. Sem término, dura uma hora. */
function span(e: Entry): { allDay: boolean; start: string; end: string } {
  if (!e.start_time)
    return { allDay: true, start: compact(e.date), end: compact(addDays(lastDay(e), 1)) }
  let endDate = lastDay(e)
  let endTime = e.end_time
  if (!endTime) {
    const [h, m] = e.start_time.split(':')
    if (e.end_date) endTime = '23:59'
    else if (h === '23') { endDate = addDays(e.date, 1); endTime = `00:${m}` }
    else endTime = `${String(Number(h) + 1).padStart(2, '0')}:${m}`
  }
  return {
    allDay: false,
    start: `${compact(e.date)}T${compact(e.start_time)}00`,
    end: `${compact(endDate)}T${compact(endTime)}00`,
  }
}

interface CalendarEvent {
  uid: string; title: string; location: string
  allDay: boolean; start: string; end: string
  rule: string | null; skipped: string[]; alarms: string[]
}

function entryEvent(e: Occurrence): CalendarEvent {
  const when = span(e)
  const rule = rrule(e)
  const time = when.allDay ? '' : when.start.slice(8)
  const skip = (rule && (e.series ?? e).skip) || []
  return {
    ...when, uid: e.id, title: e.title, location: e.location, rule,
    skipped: skip.filter((d) => d > e.date).map((d) => compact(d) + time),
    alarms: when.allDay ? ['-PT12H'] : ['-P1D', '-PT2H'],
  }
}

/** Um horário do remédio, todo dia a partir de hoje, com aviso na hora. */
export function medicineEvent(m: Medicine, time: string, today: string): CalendarEvent {
  const [h, min] = time.split(':').map(Number)
  const end = h * 60 + min + 10
  const pad = (n: number) => String(n).padStart(2, '0')
  const endDate = end >= 1440 ? addDays(today, 1) : today
  return {
    uid: `${m.id}-${compact(time)}`,
    title: `Tomar ${m.name}${m.dose && ` (${m.dose})`}`,
    location: '', allDay: false, skipped: [], alarms: ['PT0S'],
    start: `${compact(today)}T${compact(time)}00`,
    end: `${compact(endDate)}T${pad(Math.floor(end / 60) % 24)}${pad(end % 60)}00`,
    rule: `FREQ=DAILY${m.until ? `;UNTIL=${compact(m.until)}T235959` : ''}`,
  }
}

function googleUrl({ title, start, end, location, rule }: CalendarEvent) {
  const query = new URLSearchParams({ action: 'TEMPLATE', text: title, dates: `${start}/${end}`, location })
  if (rule) query.set('recur', `RRULE:${rule}`)
  return `https://calendar.google.com/calendar/render?${query}`
}
export const googleCalendarUrl = (e: Occurrence) => googleUrl(entryEvent(e))
export const googleMedicineUrl = (m: Medicine, time: string, today: string) =>
  googleUrl(medicineEvent(m, time, today))

const escape = (s: string) => s.replace(/[\\;,]/g, '\\$&').replace(/\r?\n/g, '\\n')
/** O formato limita cada linha a 75 bytes; a continuação começa com espaço. */
function fold(line: string) {
  const size = (s: string) => new TextEncoder().encode(s).length
  const lines = ['']
  for (const char of line) {
    if (size(lines.at(-1)! + char) > 74) lines.push(' ')
    lines[lines.length - 1] += char
  }
  return lines.join('\r\n')
}

function ics(events: CalendarEvent[], now: Date) {
  const lines = events.flatMap((e) => {
    const type = e.allDay ? ';VALUE=DATE' : ''
    return [
      'BEGIN:VEVENT', `UID:${e.uid}@agenda-da-familia`,
      `DTSTAMP:${compact(now.toISOString().slice(0, 19))}Z`,
      `DTSTART${type}:${e.start}`, `DTEND${type}:${e.end}`,
      ...(e.rule ? [`RRULE:${e.rule}`] : []),
      ...(e.skipped.length ? [`EXDATE${type}:${e.skipped.join(',')}`] : []),
      `SUMMARY:${escape(e.title)}`,
      ...(e.location ? [`LOCATION:${escape(e.location)}`] : []),
      ...e.alarms.flatMap((trigger) => [
        'BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${escape(e.title)}`, `TRIGGER:${trigger}`, 'END:VALARM',
      ]),
      'END:VEVENT',
    ]
  })
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Agenda da familia//PT-BR', ...lines, 'END:VCALENDAR', '']
    .map(fold).join('\r\n')
}
/** Arquivo de calendário com avisos na véspera e, se houver horário, 2 horas antes. */
export const icsFile = (e: Occurrence, now = new Date()) => ics([entryEvent(e)], now)
export const medicineIcs = (m: Medicine, today: string, now = new Date()) =>
  ics(m.times.map((t) => medicineEvent(m, t, today)), now)

export function downloadIcs(content: string) {
  const url = URL.createObjectURL(new Blob([content], { type: 'text/calendar;charset=utf-8' }))
  const link = document.createElement('a')
  link.href = url
  link.download = 'lembrete.ics'
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 60_000)
}
