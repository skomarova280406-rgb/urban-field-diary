import type { AppData, FlowCount } from '../types'

export function peoplePerHour({ total, duration }: Pick<FlowCount, 'total' | 'duration'>): number | null {
  if (!Number.isSafeInteger(total) || total < 0 || !Number.isFinite(duration) || duration <= 0) return null
  const estimate = Math.round(total * 3600 / duration)
  return Number.isFinite(estimate) ? estimate : null
}

export function isShortCount(duration: number): boolean {
  return duration > 0 && duration < 60
}

export function updateCount(data: AppData, count: FlowCount): AppData {
  if (!data.trips.some(({ id }) => id === count.tripId)) throw new Error('Выберите существующий выезд')
  if (!data.counts.some(({ id }) => id === count.id)) throw new Error('Замер уже удалён')
  if (!Number.isSafeInteger(count.total) || count.total < 0 ||
      !Number.isFinite(count.duration) || count.duration <= 0 ||
      !Number.isFinite(Date.parse(count.createdAt))) {
    throw new Error('Проверьте количество, длительность и дату замера')
  }
  return { ...data, counts: data.counts.map((item) => item.id === count.id ? count : item) }
}
