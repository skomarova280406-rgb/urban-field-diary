import type { AppData, Trip } from '../types'
import { createId } from './format'

/** Собирает выезд: используется и на главном экране, и из формы заметки. */
export function createTrip(title: string, date: string): Trip {
  return {
    id: createId(),
    title: title.trim() || 'Без названия',
    date,
    createdAt: new Date().toISOString(),
  }
}

export function updateTrip(data: AppData, tripId: string, title: string, date: string): AppData {
  if (!title.trim() || !date) throw new Error('Укажите название и дату выезда')
  if (!data.trips.some(({ id }) => id === tripId)) throw new Error('Выезд уже удалён')
  return {
    ...data,
    trips: data.trips.map((trip) => trip.id === tripId ? { ...trip, title: title.trim(), date } : trip),
  }
}

export function tripHasRecords(data: AppData, tripId: string): boolean {
  return data.notes.some((note) => note.tripId === tripId) || data.counts.some((count) => count.tripId === tripId)
}

export function deleteEmptyTrip(data: AppData, tripId: string): AppData {
  if (tripHasRecords(data, tripId)) throw new Error('Выезд содержит заметки или замеры и не может быть удалён')
  return { ...data, trips: data.trips.filter(({ id }) => id !== tripId) }
}
