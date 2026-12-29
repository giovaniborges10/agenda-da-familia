import { expect, test } from 'vitest'
import { addMonths, holiday, monthGrid, occursOn, timeLabel, todayISO } from '../src/dates'
import type { Entry } from '../src/types'

const entry = (over: Partial<Entry>): Entry => ({
  id: '1', kind: 'evento', title: 'x', date: '2026-12-30', end_date: null, start_time: null,
  end_time: null, location: '', notes: '', person_ids: [], doctor_id: null, ...over,
})

test('hoje usa o dia local, não UTC', () => {
  expect(todayISO(new Date(2026, 11, 24, 23, 50))).toBe('2026-12-24')
})
test('grade do mês tem semanas completas', () => {
  const feb = monthGrid('2026-02')
  expect([feb[0], feb.at(-1), feb.length]).toEqual(['2026-02-01', '2026-02-28', 28])
  const dec = monthGrid('2026-12')
  expect([dec[0], dec.at(-1)]).toEqual(['2026-11-29', '2027-01-02'])
  expect(addMonths('2026-12', 1)).toBe('2027-01')
})
test('feriados fixos e móveis', () => {
  expect(holiday('2026-12-25')).toBe('Natal')
  expect(holiday('2026-04-03')).toBe('Sexta-feira Santa')
  expect(holiday('2027-03-26')).toBe('Sexta-feira Santa')
  expect(holiday('2026-12-24')).toBeUndefined()
})
test('evento de vários dias atravessa o ano', () => {
  const e = entry({ end_date: '2027-01-02', start_time: '08:00', end_time: '18:00' })
  expect(occursOn(e, '2027-01-01')).toBe(true)
  expect(occursOn(e, '2027-01-03')).toBe(false)
  expect(timeLabel(e, '2026-12-30')).toBe('A partir das 08:00')
  expect(timeLabel(e, '2027-01-02')).toBe('Até 18:00')
})
