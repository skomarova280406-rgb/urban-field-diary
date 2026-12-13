import type { Trip } from '../types'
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
