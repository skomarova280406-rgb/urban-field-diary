import { useEffect, useState } from 'react'
import { getPhoto } from '../lib/photos'

/** Достаёт фото из IndexedDB и отдаёт object URL, который освобождается при размонтировании. */
export function usePhotoUrl(photoId: string | null | undefined): string | null {
  const [url, setUrl] = useState<string | null>(null)

  useEffect(() => {
    if (!photoId) {
      setUrl(null)
      return
    }
    let active = true
    let objectUrl: string | null = null

    getPhoto(photoId)
      .then((record) => {
        if (!active || !record) return
        objectUrl = URL.createObjectURL(record.blob)
        setUrl(objectUrl)
      })
      .catch((error) => {
        console.error('Не удалось загрузить фото', error)
      })

    return () => {
      active = false
      if (objectUrl) URL.revokeObjectURL(objectUrl)
      setUrl(null)
    }
  }, [photoId])

  return url
}
