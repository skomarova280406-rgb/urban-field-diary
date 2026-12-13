import { useCallback } from 'react'
import type { Note } from '../types'
import { useApp } from '../state/AppContext'
import { deletePhoto } from '../lib/photos'

/**
 * Удаляет заметку вместе с её фото. Ошибки IndexedDB не мешают удалить запись.
 * Закрытие экрана/модалки остаётся на вызывающем компоненте.
 */
export function useDeleteNote(): (note: Note) => Promise<void> {
  const { dispatch } = useApp()

  return useCallback(
    async (note: Note) => {
      if (note.photoId) await deletePhoto(note.photoId).catch(() => undefined)
      dispatch({ type: 'note/delete', noteId: note.id })
    },
    [dispatch],
  )
}
