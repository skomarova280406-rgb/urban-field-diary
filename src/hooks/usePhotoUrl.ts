import { useEffect, useState } from 'react'
import { cloudPhotoUrl } from '../lib/cloudDiary'
import { useAuth } from '../auth/useAuth'

/** Получает временную подписанную ссылку на фото из приватного облачного bucket. */
export function usePhotoUrl(photoId: string | null | undefined): string | null {
  const { user } = useAuth()
  const [loaded, setLoaded] = useState<{ id: string; url: string } | null>(null)

  useEffect(() => {
    if (!photoId) {
      return
    }
    let active = true
    if (!user) return
    cloudPhotoUrl(user, photoId)
      .then((signedUrl) => { if (active) setLoaded({ id: photoId, url: signedUrl }) })
      .catch((error) => {
        console.error('Не удалось загрузить фото', error)
      })

    return () => {
      active = false
    }
  }, [photoId, user])

  return photoId && loaded?.id === photoId ? loaded.url : null
}
