import { useCallback } from 'react'
import type { Note } from '../types'
import { useApp } from '../state/AppContext'
import { deleteCloudNote } from '../lib/cloudDiary'
import { useAuth } from '../auth/useAuth'
import { demoDeleteNote } from '../lib/demo'

/**
 * Подтверждает удаление заметки до очистки связанного фото.
 * Закрытие экрана/модалки остаётся на вызывающем компоненте.
 */
export function useDeleteNote(): (note: Note) => Promise<void> {
  const { state, dispatch } = useApp()
  const { user, demo } = useAuth()

  return useCallback(
    async (note: Note) => {
      if (!demo && !user) throw new Error('Сессия завершена. Войдите снова.')
      const { data, cleanupWarning } = demo ? { ...(await demoDeleteNote(note)), cleanupWarning: undefined } : await deleteCloudNote(user!, note, state.data)
      dispatch({ type: 'data/set', data })
      dispatch({ type: 'storage/notice', message: cleanupWarning ?? null })
    },
    [dispatch, user, state.data, demo],
  )
}
