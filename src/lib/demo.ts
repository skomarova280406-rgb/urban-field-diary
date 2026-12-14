import type { AppData, Note } from '../types'
import type { CloudDataAction } from './cloudDiary'
import type { PhotoRecord } from './photos'
import { deleteEmptyTrip, updateTrip } from './trips'
import { updateCount } from './counts'

const KEY = 'fieldnotes.demo.v1'
const DB = 'fieldnotes-demo-media'
const now = '2026-01-01T12:00:00.000Z'
function initial(): AppData { return { schemaVersion: 2, trips: [{ id: 'demo-trip', title: 'Демонстрационный выезд — городские наблюдения', date: '2026-01-01', createdAt: now }], notes: [{ id: 'demo-note', tripId: 'demo-trip', photoId: null, lat: 55.7558, lng: 37.6173, topic: 'greenery', topicCustom: null, source: 'personal', tags: [], description: 'Вымышленное наблюдение: вдоль улицы растут деревья.', createdAt: now, updatedAt: null }], counts: [{ id: 'demo-count', tripId: 'demo-trip', total: 15, duration: 300, createdAt: now }] } }
export function readDemo(): AppData { const raw = localStorage.getItem(KEY); return raw ? JSON.parse(raw) as AppData : initial() }
function save(data: AppData) { localStorage.setItem(KEY, JSON.stringify(data)); return data }
function photoDb(): Promise<IDBDatabase> { return new Promise((resolve, reject) => { const r = indexedDB.open(DB, 1); r.onupgradeneeded = () => r.result.createObjectStore('photos', { keyPath: 'id' }); r.onsuccess = () => resolve(r.result); r.onerror = () => reject(r.error) }) }
async function photoRequest<T>(mode: IDBTransactionMode, action: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> { const db = await photoDb(); try { return await new Promise((resolve, reject) => { const tx = db.transaction('photos', mode); const req = action(tx.objectStore('photos')); tx.oncomplete = () => resolve(req.result); tx.onabort = () => reject(tx.error ?? new Error('Ошибка сохранения фото')); tx.onerror = () => reject(tx.error) }) } finally { db.close() } }
export async function demoPhoto(id: string): Promise<Blob> { const record = await photoRequest<PhotoRecord | undefined>('readonly', (s) => s.get(id)); if (!record) throw new Error('Фото не найдено'); return record.blob }
export async function demoAction(action: CloudDataAction): Promise<AppData> { let data = readDemo(); switch (action.type) { case 'trip/add': data.trips.push(action.trip); break; case 'trip/update': data = updateTrip(data, action.tripId, action.title, action.date); break; case 'trip/delete': data = deleteEmptyTrip(data, action.tripId); break; case 'count/add': if (!data.trips.some(t => t.id === action.count.tripId)) throw new Error('Выезд не найден'); data.counts.push(action.count); break; case 'count/update': data = updateCount(data, action.count); break; case 'count/delete': data.counts = data.counts.filter(c => c.id !== action.countId); break } return save(data) }
export async function demoSaveNote(note: Note, previous: Note | undefined, photo?: PhotoRecord) { const data = readDemo(); if (!data.trips.some(t => t.id === note.tripId)) throw new Error('Выезд не найден'); if (photo) await photoRequest('readwrite', s => s.put(photo)); data.notes = previous ? data.notes.map(n => n.id === note.id ? note : n) : [...data.notes, note]; return { data: save(data) } }
export async function demoDeleteNote(note: Note) { const data = readDemo(); data.notes = data.notes.filter(n => n.id !== note.id); return { data: save(data) } }
