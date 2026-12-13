import type { AppData, Note } from '../types'
import { deletePhoto, putPhoto, type PhotoRecord } from './photos'
import { readData, withDataLock, writeData } from './storage'

interface NoteChange {
  data: AppData
  cleanupWarning?: string
}

async function removeUnusedPhoto(photoId: string | null, canCleanPhotos: boolean): Promise<string | undefined> {
  if (!photoId) return
  try {
    if (readData().notes.some((note) => note.photoId === photoId)) return
    if (!canCleanPhotos) return 'Браузер не поддерживает безопасную очистку фото между вкладками. Фото оставлено в хранилище.'
    await deletePhoto(photoId)
  } catch (error) {
    console.error('Не удалось очистить фотографию', error)
    return 'Не удалось очистить неиспользуемое фото. Изменение заметки уже сохранено.'
  }
}

function assertUnchanged(current: Note | undefined, previous: Note | undefined) {
  // Дата создания неизменна. В старых записях загрузчик может подставлять её заново.
  const version = (note: Note | undefined) => note && { ...note, createdAt: '' }
  if (JSON.stringify(version(current)) !== JSON.stringify(version(previous))) {
    throw new Error('Заметка уже изменилась в другой вкладке. Скопируйте черновик и откройте заметку заново.')
  }
}

export function persistNote(note: Note, previous: Note | undefined, photo?: PhotoRecord): Promise<NoteChange> {
  return withDataLock(async (canCleanPhotos) => {
    const data = readData()
    assertUnchanged(data.notes.find(({ id }) => id === note.id), previous)
    if (note.tripId !== previous?.tripId && !data.trips.some(({ id }) => id === note.tripId)) {
      throw new Error('Этот выезд уже удалён. Выберите другой выезд.')
    }
    if (photo) {
      try {
        await putPhoto(photo)
      } catch (error) {
        console.error('Не удалось записать фотографию', error)
        throw new Error('Не удалось сохранить выбранное фото. Попробуйте ещё раз.', { cause: error })
      }
    }

    const next = {
      ...data,
      notes: previous ? data.notes.map((item) => item.id === note.id ? note : item) : [...data.notes, note],
    }
    try {
      writeData(next)
    } catch (error) {
      if (photo && await removeUnusedPhoto(photo.id, canCleanPhotos)) {
        throw new Error('Не удалось сохранить заметку и удалить временную копию фото. Можно повторить сохранение.', { cause: error })
      }
      throw error
    }

    const obsoleteId = previous?.photoId === note.photoId ? null : previous?.photoId ?? null
    return { data: next, cleanupWarning: await removeUnusedPhoto(obsoleteId, canCleanPhotos) }
  })
}

export function removePersistedNote(note: Note): Promise<NoteChange> {
  return withDataLock(async (canCleanPhotos) => {
    const data = readData()
    assertUnchanged(data.notes.find(({ id }) => id === note.id), note)
    const next = { ...data, notes: data.notes.filter(({ id }) => id !== note.id) }
    writeData(next)
    return { data: next, cleanupWarning: await removeUnusedPhoto(note.photoId, canCleanPhotos) }
  })
}
