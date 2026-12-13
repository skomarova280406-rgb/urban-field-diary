import type { AppData, Filters, Note } from '../types'

export const EMPTY_FILTERS: Filters = { tripId: 'all', topic: 'all', source: 'all' }

function matches(note: Note, filters: Filters, ignore: keyof Filters | null = null): boolean {
  if (ignore !== 'tripId' && filters.tripId !== 'all' && note.tripId !== filters.tripId) return false
  if (ignore !== 'topic' && filters.topic !== 'all' && note.topic !== filters.topic) return false
  if (ignore !== 'source' && filters.source !== 'all' && note.source !== filters.source) return false
  return true
}

export function visibleNotes(data: AppData, filters: Filters): Note[] {
  return data.notes
    .filter((note) => matches(note, filters))
    .slice()
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
}

export function tripTitle(data: AppData, tripId: string): string {
  return data.trips.find((trip) => trip.id === tripId)?.title ?? 'Без выезда'
}

export function noteById(data: AppData, noteId: string): Note | undefined {
  return data.notes.find((note) => note.id === noteId)
}

export function sortedTrips(data: AppData) {
  return data.trips.slice().sort((a, b) => b.date.localeCompare(a.date))
}

export function tripSelectOptions(trips: AppData['trips']) {
  return trips.map((trip) => ({ value: trip.id, label: trip.title }))
}
