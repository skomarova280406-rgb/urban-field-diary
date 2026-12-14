import { beforeEach, expect, it, vi } from 'vitest'
import { demoAction, demoSaveNote, readDemo } from '../src/lib/demo'

const storage = new Map<string, string>()
beforeEach(() => { storage.clear(); vi.stubGlobal('localStorage', { getItem: (key: string) => storage.get(key) ?? null, setItem: (key: string, value: string) => storage.set(key, value) }) })

it('создаёт изолированные демонстрационные данные и сохраняет запись без фото и описания', async () => {
  storage.set('fieldnotes.v1', 'original')
  const data = readDemo()
  expect(data.trips[0].title).toContain('Демонстрационный выезд')
  expect(data.notes).toHaveLength(1)
  expect(data.counts).toHaveLength(1)
  const note = { ...data.notes[0], id: 'new', photoId: null, description: '' }
  await demoSaveNote(note, undefined)
  expect(readDemo().notes.find(item => item.id === 'new')?.description).toBe('')
  await demoAction({ type: 'trip/update', tripId: data.trips[0].id, title: 'Изменено', date: '2026-01-01' })
  expect(readDemo().trips[0].title).toBe('Изменено')
  expect(storage.get('fieldnotes.v1')).toBe('original')
})
