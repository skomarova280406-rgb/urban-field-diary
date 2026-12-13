import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { persistNote, removePersistedNote } from '../src/lib/notePersistence'
import { deletePhoto, putPhoto } from '../src/lib/photos'
import { emptyData, readData, STORAGE_KEY } from '../src/lib/storage'
import type { Note } from '../src/types'

vi.mock('../src/lib/photos', () => ({ deletePhoto: vi.fn(), putPhoto: vi.fn() }))

const original: Note = {
  id: 'note-1',
  tripId: 'trip-1',
  photoId: 'old-photo',
  lat: 55.75,
  lng: 37.5,
  topic: 'sidewalks',
  topicCustom: null,
  source: 'personal',
  tags: [],
  description: 'Исходная заметка',
  createdAt: '2026-11-10T10:00:00.000Z',
  updatedAt: null,
}
const replacement = {
  id: 'new-photo',
  blob: new Blob(['photo']),
  width: 1,
  height: 1,
  createdAt: original.createdAt,
}
const edited: Note = { ...original, photoId: replacement.id, description: 'Правка' }
let raw: string
const write = vi.fn((_key: string, value: string) => { raw = value })

beforeEach(() => {
  raw = JSON.stringify({ ...emptyData(), notes: [original] })
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => key === STORAGE_KEY ? raw : null,
    setItem: write,
  })
  vi.stubGlobal('navigator', { locks: { request: (_key: string, callback: () => unknown) => callback() } })
  vi.spyOn(console, 'error').mockImplementation(() => {})
})

afterEach(() => {
  vi.clearAllMocks()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

it('оставляет старую заметку и фото при отмене записи нового фото', async () => {
  vi.mocked(putPhoto).mockRejectedValueOnce(new DOMException('Abort', 'AbortError'))
  await expect(persistNote(edited, original, replacement)).rejects.toThrow('Не удалось сохранить выбранное фото')
  expect(write).not.toHaveBeenCalled()
  expect(deletePhoto).not.toHaveBeenCalled()
  expect(readData().notes).toEqual([original])
})

it('при ошибке localStorage очищает только новое фото и сохраняет старую заметку', async () => {
  write.mockImplementationOnce(() => { throw new DOMException('Quota', 'QuotaExceededError') })
  await expect(persistNote(edited, original, replacement)).rejects.toThrow('Не удалось записать данные дневника')
  expect(deletePhoto).toHaveBeenCalledExactlyOnceWith(replacement.id)
  expect(readData().notes).toEqual([original])
})

it('удаляет старое фото только после записи новой ссылки', async () => {
  vi.mocked(deletePhoto).mockImplementationOnce(async () => {
    expect(readData().notes).toEqual([edited])
  })
  await expect(persistNote(edited, original, replacement)).resolves.toMatchObject({ data: { notes: [edited] } })
  expect(putPhoto).toHaveBeenCalledExactlyOnceWith(replacement)
  expect(write.mock.invocationCallOrder[0]).toBeGreaterThan(vi.mocked(putPhoto).mock.invocationCallOrder[0])
  expect(deletePhoto).toHaveBeenCalledExactlyOnceWith(original.photoId)
})

it('сохраняет правку и возвращает предупреждение, если очистка старого фото не удалась', async () => {
  vi.mocked(deletePhoto).mockRejectedValueOnce(new Error('Ошибка IndexedDB'))
  const result = await persistNote(edited, original, replacement)
  expect(result.cleanupWarning).toContain('Не удалось очистить')
  expect(readData().notes).toEqual([edited])
  expect(deletePhoto).toHaveBeenCalledExactlyOnceWith(original.photoId)
})

it('при снятии фото сохраняет файл, пока на него ссылается другая заметка', async () => {
  const other = { ...original, id: 'note-2' }
  raw = JSON.stringify({ ...emptyData(), notes: [original, other] })
  const withoutPhoto = { ...original, photoId: null }
  await persistNote(withoutPhoto, original)
  expect(readData().notes).toEqual([withoutPhoto, other])
  expect(deletePhoto).not.toHaveBeenCalled()
})

it('при неудачном удалении заметки не трогает фото', async () => {
  write.mockImplementationOnce(() => { throw new DOMException('Quota', 'QuotaExceededError') })
  await expect(removePersistedNote(original)).rejects.toThrow('Не удалось записать данные дневника')
  expect(readData().notes).toEqual([original])
  expect(deletePhoto).not.toHaveBeenCalled()
})

it('отклоняет правку устаревшей версии из другой вкладки', async () => {
  const latest = { ...original, description: 'Уже изменена' }
  raw = JSON.stringify({ ...emptyData(), notes: [latest] })
  await expect(persistNote(edited, original, replacement)).rejects.toThrow('уже изменилась')
  expect(putPhoto).not.toHaveBeenCalled()
  expect(deletePhoto).not.toHaveBeenCalled()
  expect(readData().notes).toEqual([latest])
})
