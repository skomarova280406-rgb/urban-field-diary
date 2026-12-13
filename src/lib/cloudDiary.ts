import type { User } from '@supabase/supabase-js'
import type { AppData, FlowCount, Note, Trip } from '../types'
import type { PhotoRecord } from './photos'
import { supabase } from './supabase'

const emptyData = (): AppData => ({ schemaVersion: 2, trips: [], notes: [], counts: [] })

export function createPhotoId(): string {
  if (typeof crypto.randomUUID === 'function') return crypto.randomUUID()
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (char) => {
    const random = Math.floor(Math.random() * 16)
    return (char === 'x' ? random : (random & 0x3) | 0x8).toString(16)
  })
}

function tripFromRow(row: Record<string, unknown>): Trip {
  return { id: String(row.id), title: String(row.title), date: String(row.date), createdAt: String(row.created_at) }
}
function noteFromRow(row: Record<string, unknown>): Note {
  return {
    id: String(row.id), tripId: String(row.trip_id), photoId: typeof row.photo_id === 'string' ? row.photo_id : null,
    lat: typeof row.lat === 'number' ? row.lat : null, lng: typeof row.lng === 'number' ? row.lng : null,
    topic: row.topic as Note['topic'], topicCustom: typeof row.topic_custom === 'string' ? row.topic_custom : null,
    source: row.source as Note['source'], tags: Array.isArray(row.tags) ? row.tags.filter((tag): tag is string => typeof tag === 'string') : [],
    description: String(row.description ?? ''), createdAt: String(row.created_at),
    updatedAt: typeof row.updated_at === 'string' ? row.updated_at : null,
  }
}
function countFromRow(row: Record<string, unknown>): FlowCount {
  return { id: String(row.id), tripId: String(row.trip_id), total: Number(row.total), duration: Number(row.duration), createdAt: String(row.created_at) }
}

export const CLOUD_LOAD_TIMEOUT_MS = 15_000

export async function fetchCloudData(options?: { signal?: AbortSignal; timeoutMs?: number }): Promise<AppData> {
  const controller = new AbortController()
  const pending = new Set(['trips', 'notes', 'counts'])
  let timedOut = false
  let rejectAbort: (reason: Error) => void = () => undefined
  const cancelled = new Promise<never>((_, reject) => { rejectAbort = reject })
  const onAbort = () => { controller.abort(); rejectAbort(new Error('Загрузка отменена')) }
  if (options?.signal?.aborted) onAbort()
  else options?.signal?.addEventListener('abort', onAbort, { once: true })
  const timer = setTimeout(() => {
    timedOut = true
    console.error(`[cloud] timeout: ${Array.from(pending).join(',')}`)
    controller.abort()
    rejectAbort(new Error('Истекло время загрузки дневника'))
  }, options?.timeoutMs ?? CLOUD_LOAD_TIMEOUT_MS)
  async function section<T>(name: string, request: PromiseLike<{ data: T | null; error: unknown }>): Promise<T | null> {
    console.info(`[cloud] ${name}: started`)
    try {
      const { data, error } = await request
      if (error) throw new Error('Ошибка загрузки раздела')
      pending.delete(name)
      console.info(`[cloud] ${name}: completed`)
      return data
    } catch {
      if (!timedOut && !controller.signal.aborted) console.error(`[cloud] ${name}: failed`)
      throw new Error(`Не удалось загрузить раздел ${name}`)
    }
  }
  try {
  const [tripResult, noteResult, countResult] = await Promise.race([Promise.all([
    section('trips', supabase.from('trips').select('id,title,date,created_at').order('date', { ascending: false }).abortSignal(controller.signal)),
    section('notes', supabase.from('notes').select('id,trip_id,photo_id,lat,lng,topic,topic_custom,source,tags,description,created_at,updated_at').order('created_at', { ascending: false }).abortSignal(controller.signal)),
    section('counts', supabase.from('counts').select('id,trip_id,total,duration,created_at').order('created_at', { ascending: false }).abortSignal(controller.signal)),
  ]), cancelled])
  return {
    schemaVersion: 2,
    trips: (tripResult ?? []).map((row) => tripFromRow(row as Record<string, unknown>)),
    notes: (noteResult ?? []).map((row) => noteFromRow(row as Record<string, unknown>)),
    counts: (countResult ?? []).map((row) => countFromRow(row as Record<string, unknown>)),
  }
  } finally {
    clearTimeout(timer)
    options?.signal?.removeEventListener('abort', onAbort)
    controller.abort()
  }
}

export type CloudDataAction =
  | { type: 'trip/add'; trip: Trip }
  | { type: 'trip/update'; tripId: string; title: string; date: string }
  | { type: 'trip/delete'; tripId: string }
  | { type: 'count/add'; count: FlowCount }
  | { type: 'count/update'; count: FlowCount }
  | { type: 'count/delete'; countId: string }

export async function persistCloudAction(user: User, action: CloudDataAction, current: AppData): Promise<AppData> {
  let result: { error: { message: string } | null }
  switch (action.type) {
    case 'trip/add':
      result = await supabase.from('trips').insert({ id: action.trip.id, title: action.trip.title, date: action.trip.date, created_at: action.trip.createdAt, user_id: user.id })
      break
    case 'trip/update':
      result = await supabase.from('trips').update({ title: action.title.trim(), date: action.date }).eq('id', action.tripId).eq('user_id', user.id)
      break
    case 'trip/delete':
      result = await supabase.from('trips').delete().eq('id', action.tripId).eq('user_id', user.id)
      break
    case 'count/add':
      result = await supabase.from('counts').insert({ id: action.count.id, trip_id: action.count.tripId, total: action.count.total, duration: action.count.duration, created_at: action.count.createdAt, user_id: user.id })
      break
    case 'count/update':
      result = await supabase.from('counts').update({ trip_id: action.count.tripId, total: action.count.total, duration: action.count.duration, created_at: action.count.createdAt }).eq('id', action.count.id).eq('user_id', user.id)
      break
    case 'count/delete':
      result = await supabase.from('counts').delete().eq('id', action.countId).eq('user_id', user.id)
      break
  }
  if (result.error) throw result.error
  try { return await fetchCloudData() } catch {
    switch (action.type) {
      case 'trip/add': return { ...current, trips: [...current.trips, action.trip] }
      case 'trip/update': return { ...current, trips: current.trips.map((trip) => trip.id === action.tripId ? { ...trip, title: action.title.trim(), date: action.date } : trip) }
      case 'trip/delete': return { ...current, trips: current.trips.filter((trip) => trip.id !== action.tripId) }
      case 'count/add': return { ...current, counts: [...current.counts, action.count] }
      case 'count/update': return { ...current, counts: current.counts.map((count) => count.id === action.count.id ? action.count : count) }
      case 'count/delete': return { ...current, counts: current.counts.filter((count) => count.id !== action.countId) }
    }
  }
}

function photoPath(userId: string, photoId: string): string {
  return `${userId}/${photoId}.jpg`
}

export async function persistCloudNote(user: User, note: Note, previous: Note | undefined, current: AppData, photo?: PhotoRecord): Promise<{ data: AppData; cleanupWarning?: string }> {
  if (photo) {
    const upload = await supabase.storage.from('note-photos').upload(photoPath(user.id, photo.id), photo.blob, {
      contentType: 'image/jpeg', upsert: false,
    })
    if (upload.error) throw new Error('Не удалось загрузить фото. Заметка не сохранена.', { cause: upload.error })
  }

  const fields = {
    trip_id: note.tripId, photo_id: note.photoId, lat: note.lat, lng: note.lng,
    topic: note.topic, topic_custom: note.topicCustom, source: note.source,
    tags: note.tags, description: note.description, updated_at: note.updatedAt,
  }
  const save = previous
    ? await supabase.from('notes').update(fields).eq('id', note.id).eq('user_id', user.id)
    : await supabase.from('notes').insert({
      user_id: user.id, id: note.id, ...fields, created_at: note.createdAt,
    })
  if (save.error) {
    if (photo) {
      const cleanup = await supabase.storage.from('note-photos').remove([photoPath(user.id, photo.id)])
      if (cleanup.error) {
        throw new Error('Заметка не сохранена. Загруженное фото не удалось очистить; повторите позже.', { cause: save.error })
      }
    }
    throw new Error('Не удалось сохранить заметку. Вы можете повторить попытку.', { cause: save.error })
  }

  let cleanupWarning: string | undefined
  const oldPhotoId = previous?.photoId && previous.photoId !== note.photoId ? previous.photoId : null
  if (oldPhotoId) {
    const cleanup = await supabase.storage.from('note-photos').remove([photoPath(user.id, oldPhotoId)])
    if (cleanup.error) cleanupWarning = 'Заметка сохранена, но прежнее фото не удалось очистить.'
  }
  let data: AppData = {
    ...current,
    notes: previous ? current.notes.map((item) => item.id === note.id ? note : item) : [...current.notes, note],
  }
  try { data = await fetchCloudData() } catch { cleanupWarning = cleanupWarning ?? 'Заметка сохранена, но список не удалось обновить. Обновите страницу.' }
  return { data, cleanupWarning }
}

export async function deleteCloudNote(user: User, note: Note, current: AppData): Promise<{ data: AppData; cleanupWarning?: string }> {
  const deletion = await supabase.from('notes').delete().eq('id', note.id).eq('user_id', user.id)
  if (deletion.error) throw deletion.error
  let cleanupWarning: string | undefined
  if (note.photoId) {
    const cleanup = await supabase.storage.from('note-photos').remove([photoPath(user.id, note.photoId)])
    if (cleanup.error) cleanupWarning = 'Заметка удалена, но её фото не удалось очистить.'
  }
  let data = { ...current, notes: current.notes.filter(({ id }) => id !== note.id) }
  try { data = await fetchCloudData() } catch { cleanupWarning = cleanupWarning ?? 'Заметка удалена, но список не удалось обновить. Обновите страницу.' }
  return { data, cleanupWarning }
}

export async function cloudPhotoUrl(user: User, photoId: string): Promise<string> {
  const { data, error } = await supabase.storage.from('note-photos').createSignedUrl(photoPath(user.id, photoId), 3600)
  if (error) throw error
  return data.signedUrl
}

export async function cloudPhotoBlob(user: User, photoId: string): Promise<Blob> {
  const { data, error } = await supabase.storage.from('note-photos').download(photoPath(user.id, photoId))
  if (error) throw error
  return data
}

export function emptyCloudData(): AppData { return emptyData() }
