import type { AppData, FlowCount, Note, SourceId, TopicId, Trip } from '../types'
import { SOURCES, TOPICS } from '../constants'
import { wrapLongitude } from './format'

export const STORAGE_KEY = 'fieldnotes.v1'

const EMPTY_DATA: AppData = {
  schemaVersion: 2,
  trips: [],
  notes: [],
  counts: [],
}

const topicIds = new Set<string>(TOPICS.map((item) => item.value))
const sourceIds = new Set<string>(SOURCES.map((item) => item.value))

function asString(value: unknown, fallback = ''): string {
  return typeof value === 'string' ? value : fallback
}

function coordinate(value: unknown, limit: number): number | null {
  return typeof value === 'number' && Number.isFinite(value) && Math.abs(value) <= limit ? value : null
}

function normalizeTrip(raw: unknown): Trip | null {
  if (typeof raw !== 'object' || raw === null) return null
  const item = raw as Record<string, unknown>
  const id = asString(item.id)
  if (!id) return null
  return {
    id,
    title: asString(item.title, 'Без названия'),
    date: asString(item.date, new Date().toISOString().slice(0, 10)),
    createdAt: asString(item.createdAt, new Date().toISOString()),
  }
}

function normalizeNote(raw: unknown): Note | null {
  if (typeof raw !== 'object' || raw === null) return null
  const item = raw as Record<string, unknown>
  const id = asString(item.id)
  if (!id) return null
  const topic = asString(item.topic)
  const source = asString(item.source)
  const rawCustom = typeof item.topicCustom === 'string' ? item.topicCustom.trim() : ''
  return {
    id,
    tripId: asString(item.tripId),
    photoId: typeof item.photoId === 'string' && item.photoId ? item.photoId : null,
    lat: coordinate(item.lat, 90),
    lng: typeof item.lng === 'number' && Number.isFinite(item.lng) ? wrapLongitude(item.lng) : null,
    topic: (topicIds.has(topic) ? topic : 'other') as TopicId,
    topicCustom: rawCustom ? rawCustom : null,
    source: (sourceIds.has(source) ? source : 'personal') as SourceId,
    tags: Array.isArray(item.tags) ? item.tags.filter((tag): tag is string => typeof tag === 'string') : [],
    description: asString(item.description),
    createdAt: asString(item.createdAt, new Date().toISOString()),
    updatedAt: typeof item.updatedAt === 'string' ? item.updatedAt : null,
  }
}

function normalizeCount(raw: unknown): FlowCount | null {
  if (typeof raw !== 'object' || raw === null) return null
  const { id, tripId, total, duration, createdAt } = raw as Record<string, unknown>
  if (typeof id !== 'string' || !id || typeof tripId !== 'string' || !tripId) return null
  if (typeof total !== 'number' || !Number.isSafeInteger(total) || total < 0) return null
  if (typeof duration !== 'number' || !Number.isFinite(duration) || duration <= 0) return null
  if (typeof createdAt !== 'string' || !Number.isFinite(Date.parse(createdAt))) return null
  return { id, tripId, total, duration, createdAt }
}

export function readData(): AppData {
  const raw = localStorage.getItem(STORAGE_KEY)
  if (raw === null) return emptyData()
  const parsed: unknown = JSON.parse(raw)
  if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
    throw new Error('Не удалось прочитать данные дневника в браузере.')
  }
  const data = parsed as Record<string, unknown>
  return {
    schemaVersion: 2,
    trips: Array.isArray(data.trips)
      ? data.trips.map(normalizeTrip).filter((item): item is Trip => item !== null)
      : [],
    notes: Array.isArray(data.notes)
      ? data.notes.map(normalizeNote).filter((item): item is Note => item !== null)
      : [],
    // В v1 массив был зарезервирован. При миграции начинаем с пустого списка замеров.
    counts: data.schemaVersion === 2 && Array.isArray(data.counts)
      ? data.counts.map(normalizeCount).filter((item): item is FlowCount => item !== null)
      : [],
  }
}

export function loadData(): AppData {
  try {
    return readData()
  } catch (error) {
    console.error('Не удалось прочитать данные из localStorage', error)
    return EMPTY_DATA
  }
}

let pendingWrite: Promise<unknown> = Promise.resolve()

export function withDataLock<T>(operation: (canCleanPhotos: boolean) => T | Promise<T>): Promise<T> {
  if (globalThis.navigator?.locks) {
    return navigator.locks.request(STORAGE_KEY, () => operation(true))
  }
  // Без межвкладочной блокировки изменяем записи, но оставляем старые фотографии.
  const next = pendingWrite.then(() => operation(false))
  pendingWrite = next.catch(() => undefined)
  return next
}

export function writeData(data: AppData): void {
  if (!saveData(data)) throw new Error('Не удалось записать данные дневника в браузере. Попробуйте ещё раз.')
}

export function saveData(data: AppData): boolean {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data))
    return true
  } catch (error) {
    // Основная причина — переполнение квоты; фото живут в IndexedDB, поэтому это редкость.
    console.error('Не удалось сохранить данные в localStorage', error)
    return false
  }
}

export function emptyData(): AppData {
  return { ...EMPTY_DATA, trips: [], notes: [], counts: [] }
}
