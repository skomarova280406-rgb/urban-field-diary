import { expect, it } from 'vitest'
import type { AppData, FlowCount, Note } from '../src/types'
import { deleteEmptyTrip, updateTrip } from '../src/lib/trips'
import { isShortCount, peoplePerHour, updateCount } from '../src/lib/counts'
import { tripColor, TRIP_COLORS } from '../src/theme/tripColors'

const createdAt = '2026-11-18T10:00:00Z'
const trip = { id: 'trip-1', title: 'Парк', date: '2026-11-18', createdAt }
const other = { ...trip, id: 'trip-2', title: 'Переулок' }
const count: FlowCount = { id: 'count-1', tripId: trip.id, duration: 60, total: 10, createdAt }
const data: AppData = { schemaVersion: 2, trips: [trip, other], notes: [], counts: [count] }

it('редактирует замер без изменения идентификатора и пересчитывает интенсивность', () => {
  const change = { ...count, tripId: other.id, duration: 120, total: 30, createdAt: '2026-11-19T13:30:00Z' }
  const edited = updateCount(data, change)
  expect(edited.counts).toEqual([change])
  expect(peoplePerHour(edited.counts[0])).toBe(900)
  expect(data.counts).toEqual([count])
  expect(() => updateCount(data, { ...change, duration: 0 })).toThrow()
  expect(() => updateCount(data, { ...change, tripId: 'absent' })).toThrow()
})

it('удаляет только выбранный пустой выезд', () => {
  expect(deleteEmptyTrip(data, other.id)).toEqual({ ...data, trips: [trip] })
  expect(data.trips).toEqual([trip, other])
})

it('отклоняет удаление выезда с заметкой или замером', () => {
  const note: Note = {
    id: 'note-1', tripId: other.id, photoId: null, lat: 55, lng: 37, topic: 'greenery',
    topicCustom: null, source: 'personal', tags: [], description: 'Парк', createdAt, updatedAt: null,
  }
  expect(() => deleteEmptyTrip(data, trip.id)).toThrow('содержит')
  expect(() => deleteEmptyTrip({ ...data, notes: [note] }, other.id)).toThrow('содержит')
})

it('сохраняет цвет после переименования, смены даты и перезагрузки данных', () => {
  const color = tripColor(trip.id)
  const updated = updateTrip(data, trip.id, 'Сквер', '2026-12-01')
  const reloaded: AppData = JSON.parse(JSON.stringify(updated))
  const target = reloaded.trips.slice().reverse().find(({ id }) => id === trip.id)!
  expect(tripColor(target.id)).toBe(color)
  expect(target.createdAt).toBe(createdAt)
  const paletteUsed = new Set(Array.from({ length: 60 }, (_, index) => tripColor(`trip-${index}`)))
  expect(paletteUsed).toEqual(new Set(TRIP_COLORS))
})

it('экстраполирует фактическую длительность и округляет чел/час до целого', () => {
  expect(peoplePerHour({ total: 3, duration: 60 })).toBe(180)
  expect(peoplePerHour({ total: 1, duration: 29 })).toBe(124)
  expect(peoplePerHour({ total: 1, duration: 28 })).toBe(129)
  expect(peoplePerHour({ total: 0, duration: 30 })).toBe(0)
})

it('не вычисляет интенсивность при нулевой, некорректной или непредставимой длительности', () => {
  for (const duration of [0, -1, NaN, Infinity, Number.MIN_VALUE]) {
    expect(peoplePerHour({ total: 10, duration })).toBeNull()
  }
})

it('помечает только положительные замеры короче минуты и сохраняет их исходные значения', () => {
  const change = { ...count, duration: 29.5, total: 6 }
  const edited = updateCount(data, change)
  expect(isShortCount(edited.counts[0].duration)).toBe(true)
  expect(edited.counts[0]).toEqual(change)
  expect(data.counts[0]).toEqual(count)
  expect(isShortCount(60)).toBe(false)
  expect(isShortCount(0)).toBe(false)
})
