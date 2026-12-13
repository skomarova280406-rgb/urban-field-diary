import { SOURCES, TOPICS } from '../constants'
import { tripTitle } from '../state/selectors'
import type { AppData, Note } from '../types'
import { wrapLongitude } from './format'
import { getPhoto } from './photos'
import { readData, withDataLock } from './storage'

function downloadJson(value: unknown, filename: string, mimeType: string) {
  const blob = new Blob([JSON.stringify(value, null, 2)], { type: mimeType })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.append(link)
  link.click()
  link.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export function buildGeoJson(data: AppData, notes: Note[]) {
  return {
    type: 'FeatureCollection',
    features: notes.flatMap((note) => {
      if (note.lat === null || !Number.isFinite(note.lat) || Math.abs(note.lat) > 90) return []
      if (note.lng === null || !Number.isFinite(note.lng)) return []
      return [{
        type: 'Feature',
        id: note.id,
        geometry: { type: 'Point', coordinates: [wrapLongitude(note.lng), note.lat] },
        properties: {
          trip: tripTitle(data, note.tripId),
          topic: note.topicCustom || TOPICS.find(({ value }) => value === note.topic)?.label,
          source: SOURCES.find(({ value }) => value === note.source)?.label,
          tags: note.tags,
          description: note.description,
          photoId: note.photoId,
          createdAt: note.createdAt,
        },
      }]
    }),
  }
}

export function downloadGeoJson(data: AppData, notes: Note[]) {
  downloadJson(buildGeoJson(data, notes), 'fieldnotes.geojson', 'application/geo+json')
}

function readDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result))
    reader.onerror = () => reject(reader.error)
    reader.readAsDataURL(blob)
  })
}

export async function downloadBackup(
  username: string | null,
  cloudData?: AppData,
  cloudPhoto?: (photoId: string) => Promise<Blob>,
) {
  const { data, records } = cloudData
    ? {
      data: cloudData,
      records: await Promise.all(Array.from(new Set(cloudData.notes.flatMap(({ photoId }) => photoId ? [photoId] : [])), async (id) => {
        const blob = cloudPhoto ? await cloudPhoto(id) : undefined
        return blob ? { id, blob, width: 0, height: 0, createdAt: '' } : undefined
      })),
    }
    : await withDataLock(async () => {
    const data = readData()
    const ids = new Set(data.notes.flatMap(({ photoId }) => photoId ? [photoId] : []))
    const records = await Promise.all(Array.from(ids, getPhoto))
    return { data, records }
  })
  const photos = await Promise.all(records.flatMap((record) => {
    if (!record) return []
    const { blob, ...metadata } = record
    return [readDataUrl(blob).then((dataUrl) => ({ ...metadata, dataUrl }))]
  }))
  downloadJson({ ...data, username, photos }, 'fieldnotes-backup.json', 'application/json')
}
