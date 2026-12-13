import { useCallback } from 'react'
import type { Note } from '../types'
import { useApp } from '../state/AppContext'
import { removePersistedNote } from '../lib/notePersistence'

/**
 * Подтверждает удаление заметки до очистки связанного фото.
 * Закрытие экрана/модалки остаётся на вызывающем компоненте.
 */
export function useDeleteNote(): (note: Note) => Promise<void> {
  const { dispatch } = useApp()

  return useCallback(
    async (note: Note) => {
      const { data, cleanupWarning } = await removePersistedNote(note)
      dispatch({ type: 'data/set', data })
      dispatch({ type: 'storage/notice', message: cleanupWarning ?? null })
    },
    [dispatch],
  )
}
