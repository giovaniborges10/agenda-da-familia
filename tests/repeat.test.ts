import { expect, test } from 'vitest'
import { visits } from '../src/Agenda'
import { googleCalendarUrl, icsFile } from '../src/calendar'
import {
  changeFollowing, changeOne, expand, nextDay, removeFollowing, removeOne, rrule, upcoming,
} from '../src/repeat'
import type { Entry } from '../src/types'

const entry = (over: Partial<Entry> = {}): Entry => ({
  id: 's', kind: 'consulta', title: 'Terapia', date: '2026-12-01', end_date: null, start_time: '10:00',
  end_time: null, location: '', notes: '', person_ids: [], doctor_id: 'd', repeat: 'semana',
  repeat_until: null, skip: [], ...over,
})
const days = (e: Entry | Entry[], from: string, to: string) => expand([e].flat(), from, to).map((o) => o.date)
const on = (e: Entry | Entry[], day: string) => expand([e].flat(), day, day)[0]

test('semana, quinzena, mês e ano', () => {
  expect(days(entry(), '2026-12-20', '2027-01-06')).toEqual(['2026-12-22', '2026-12-29', '2027-01-05'])
  expect(days(entry({ repeat: 'quinzena' }), '2026-12-02', '2026-12-31')).toEqual(['2026-12-15', '2026-12-29'])
  expect(days(entry({ repeat: 'ano', date: '2024-02-29' }), '2025-01-01', '2028-12-31'))
    .toEqual(['2025-02-28', '2026-02-28', '2027-02-28', '2028-02-29'])
})
test('dia 31 cai no último dia dos meses curtos e volta a 31', () => {
  expect(days(entry({ repeat: 'mes', date: '2026-12-31' }), '2027-01-01', '2027-04-30'))
    .toEqual(['2027-01-31', '2027-02-28', '2027-03-31', '2027-04-30'])
})
test('respeita o fim, os dias excluídos e registros antigos sem os campos novos', () => {
  expect(days(entry({ repeat_until: '2026-12-15', skip: ['2026-12-08'] }), '2026-01-01', '2027-12-31'))
    .toEqual(['2026-12-01', '2026-12-15'])
  const { repeat, repeat_until, skip, ...old } = entry()
  expect(days(old, '2026-01-01', '2027-12-31')).toEqual(['2026-12-01'])
})
test('repetição de vários dias aparece quando já começou', () => {
  const o = on(entry({ end_date: '2026-12-03' }), '2026-12-10')
  expect([o.date, o.end_date]).toEqual(['2026-12-08', '2026-12-10'])
})
test('a Agenda mostra 30 dias, ou só a próxima se ela estiver mais longe', () => {
  const list = upcoming([entry(), entry({ id: 'a', repeat: 'ano' }), entry({ id: 'u', repeat: null, date: '2028-01-01' })], '2026-12-29')
  expect(list.filter((o) => o.id === 's').map((o) => o.date)).toEqual(['2027-01-05', '2027-01-12', '2027-01-19', '2027-01-26'])
  expect(list.filter((o) => o.id === 'a').map((o) => o.date)).toEqual(['2027-12-01'])
  expect(list.some((o) => o.id === 'u')).toBe(true)
  expect(nextDay(entry({ repeat_until: '2026-12-10' }), '2026-12-29')).toBeUndefined()
})
test('mudar só um dia não mexe nos outros', () => {
  const o = on(entry(), '2026-12-15')
  const after = changeOne(o, { ...entry(), date: '2026-12-16', start_time: '15:00' }, 'novo')
  expect(days(after, '2026-12-01', '2026-12-31')).toEqual(['2026-12-01', '2026-12-08', '2026-12-16', '2026-12-22', '2026-12-29'])
  expect(after[0]).toMatchObject({ id: 'novo', repeat: null })
  expect(after[1]).not.toHaveProperty('series')
})
test('mudar daqui em diante preserva o passado', () => {
  const series = entry({ skip: ['2026-12-22'] })
  const after = changeFollowing(on(series, '2026-12-15'), { ...series, date: '2026-12-16', start_time: '15:00' }, 'novo')
  expect(expand(after, '2026-12-01', '2027-01-06').map((o) => `${o.date} ${o.start_time}`))
    .toEqual(['2026-12-01 10:00', '2026-12-08 10:00', '2026-12-16 15:00', '2026-12-30 15:00', '2027-01-06 15:00'])
  expect(changeFollowing(on(series, '2026-12-01'), series, 'novo').map((e) => e.id)).toEqual(['s'])
})
test('excluir um dia, ou dele em diante', () => {
  const o = on(entry(), '2026-12-15')
  expect(days(removeOne(o), '2026-12-01', '2026-12-31')).not.toContain('2026-12-15')
  expect(days(removeFollowing(o)!, '2026-12-01', '2027-12-31')).toEqual(['2026-12-01', '2026-12-08'])
  expect(removeFollowing(on(entry(), '2026-12-01'))).toBeNull()
})
test('médico mostra a última e a próxima repetição', () => {
  const { last, next } = visits([entry()], 'd', '2026-12-30')
  expect([last?.date, next?.date]).toEqual(['2026-12-29', '2027-01-05'])
})
test('alarme leva a repetição para o calendário', () => {
  const o = on(entry({ skip: ['2026-12-08', '2026-12-22'], repeat_until: '2027-01-31' }), '2026-12-15')
  const ics = icsFile(o)
  expect(ics).toContain('DTSTART:20261215T100000\r\n')
  expect(ics).toContain('RRULE:FREQ=WEEKLY;UNTIL=20270131T235959\r\n')
  expect(ics).toContain('EXDATE:20261222T100000\r\n')
  expect(new URL(googleCalendarUrl(o)).searchParams.get('recur')).toBe('RRULE:FREQ=WEEKLY;UNTIL=20270131T235959')
  expect(rrule(on(entry({ repeat: 'mes', date: '2026-12-31' }), '2027-02-28')))
    .toBe('FREQ=MONTHLY;BYMONTHDAY=28,29,30,31;BYSETPOS=-1')
  expect(rrule(entry({ repeat: null }))).toBeNull()
})
