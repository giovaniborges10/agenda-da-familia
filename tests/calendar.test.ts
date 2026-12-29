import { expect, test } from 'vitest'
import { googleCalendarUrl, icsFile, medicineEvent, medicineIcs } from '../src/calendar'
import type { Entry } from '../src/types'

const entry = (over: Partial<Entry> = {}): Entry => ({
  id: 'e1', kind: 'consulta', title: 'Consulta com Dra. Lia', date: '2026-12-31', end_date: null,
  start_time: '14:30', end_time: null, location: 'Rua A, 10; sala 2', notes: 'sigiloso',
  person_ids: [], doctor_id: null, ...over,
})
const dates = (e: Entry) => new URL(googleCalendarUrl(e)).searchParams.get('dates')

test('horários para o Google Agenda', () => {
  expect(dates(entry())).toBe('20261231T143000/20261231T153000')
  expect(dates(entry({ end_time: '15:00' }))).toBe('20261231T143000/20261231T150000')
  expect(dates(entry({ start_time: '23:20' }))).toBe('20261231T232000/20270101T002000')
  expect(dates(entry({ start_time: null }))).toBe('20261231/20270101')
  expect(dates(entry({ start_time: null, end_date: '2027-01-03' }))).toBe('20261231/20270104')
})
test('arquivo tem avisos, escapa o texto e não leva as observações', () => {
  const ics = icsFile(entry())
  expect(ics).toContain('DTSTART:20261231T143000\r\n')
  expect(ics).toContain('LOCATION:Rua A\\, 10\\; sala 2\r\n')
  expect(ics.match(/TRIGGER:.*/g)).toEqual(['TRIGGER:-P1D', 'TRIGGER:-PT2H'])
  expect(ics + googleCalendarUrl(entry())).not.toContain('sigiloso')
  expect(icsFile(entry({ start_time: null }))).toContain('DTSTART;VALUE=DATE:20261231')
})
test('linhas longas são quebradas em até 75 bytes sem perder texto', () => {
  const title = 'Avaliação cardiológica com ecocardiograma '.repeat(4).trim()
  const ics = icsFile(entry({ title }))
  for (const line of ics.split('\r\n')) expect(new TextEncoder().encode(line).length).toBeLessThanOrEqual(75)
  expect(ics.replace(/\r\n /g, '')).toContain(`SUMMARY:${title}`)
})

test('remédio vira um aviso diário por horário, na hora', () => {
  const m = {
    id: 'm', name: 'Losartana', dose: '1 comprimido', notes: 'sigiloso', person_id: null,
    times: ['08:00', '23:55'], until: '2027-01-10',
  }
  const ics = medicineIcs(m, '2026-12-31')
  expect(ics.match(/BEGIN:VEVENT/g)).toHaveLength(2)
  expect(ics.match(/TRIGGER:PT0S/g)).toHaveLength(2)
  expect(ics).toContain('RRULE:FREQ=DAILY;UNTIL=20270110T235959\r\n')
  expect(ics).not.toContain('sigiloso')
  expect(medicineEvent(m, '23:55', '2026-12-31')).toMatchObject({ start: '20261231T235500', end: '20270101T000500' })
})
