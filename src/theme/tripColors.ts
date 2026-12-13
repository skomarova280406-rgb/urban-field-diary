/**
 * Пастельные акценты выездов из DESIGN.md.
 * Цвет стабильно выводится из id выезда, чтобы одна и та же полоска
 * оставалась на карточке при перезагрузке и смене порядка.
 */
export const TRIP_COLORS = ['#D6EAD4', '#D0F0ED', '#DCE6F7', '#FFD6A5', '#F7E1E6'] as const

export function tripColor(tripId: string): string {
  let hash = 0
  for (let index = 0; index < tripId.length; index += 1) {
    hash = (hash * 31 + tripId.charCodeAt(index)) >>> 0
  }
  return TRIP_COLORS[hash % TRIP_COLORS.length]
}
