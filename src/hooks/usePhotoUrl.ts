import { useEffect, useState } from 'react'
import { cloudPhotoUrl } from '../lib/cloudDiary'
import { useAuth } from '../auth/useAuth'
import { demoPhoto } from '../lib/demo'

/** Получает временную подписанную ссылку на фото из приватного облачного bucket. */
export function usePhotoUrl(photoId: string | null | undefined): string | null {
  const { user, demo } = useAuth()
  const [loaded, setLoaded] = useState<{ id: string; url: string } | null>(null)

  useEffect(() => {
    if (!photoId) {
      return
    }
    let active = true
    if (!demo && !user) return
    let objectUrl: string | null = null
    const request = demo ? demoPhoto(photoId).then(blob => { objectUrl = URL.createObjectURL(blob); if (!active) URL.revokeObjectURL(objectUrl); return objectUrl }) : cloudPhotoUrl(user!, photoId)
    request
      .then((signedUrl) => { if (active) setLoaded({ id: photoId, url: signedUrl }) })
      .catch((error) => {
        console.error('Не удалось загрузить фото', error)
      })

    return () => {
      active = false
      if (objectUrl) URL.revokeObjectURL(objectUrl)
    }
  }, [photoId, user, demo])

  return photoId && loaded?.id === photoId ? loaded.url : null
}
