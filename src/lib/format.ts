/** Идентификаторы: crypto.randomUUID с запасным вариантом для старых браузеров. */
export function createId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID()
  }
  return `id-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`
}

const dateFormatter = new Intl.DateTimeFormat('ru-RU', { day: 'numeric', month: 'long', year: 'numeric' })

export function formatDate(iso: string): string {
  const date = new Date(`${iso.slice(0, 10)}T00:00:00`)
  if (Number.isNaN(date.getTime())) return iso
  return dateFormatter.format(date)
}

export function todayIso(): string {
  const now = new Date()
  const offsetMs = now.getTimezoneOffset() * 60_000
  return new Date(now.getTime() - offsetMs).toISOString().slice(0, 10)
}

export function formatCoords(lat: number | null, lng: number | null): string {
  if (lat === null || lng === null) return 'Координаты не указаны'
  return `${lat.toFixed(5)}, ${lng.toFixed(5)}`
}

export function wrapLongitude(lng: number): number {
  if (lng >= -180 && lng <= 180) return lng
  return ((lng % 360 + 540) % 360) - 180
}
