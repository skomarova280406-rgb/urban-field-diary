import { PHOTO_MAX_SIZE, PHOTO_QUALITY } from '../constants'

export interface CompressedPhoto {
  blob: Blob
  width: number
  height: number
}

function loadImageElement(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file)
    const image = new Image()
    image.onload = () => {
      URL.revokeObjectURL(url)
      resolve(image)
    }
    image.onerror = () => {
      URL.revokeObjectURL(url)
      reject(new Error('Формат изображения не поддерживается браузером'))
    }
    image.src = url
  })
}

/**
 * Сжимает фото до PHOTO_MAX_SIZE по длинной стороне и перекодирует в JPEG.
 * HEIC и прочие форматы, которые браузер не умеет декодировать, дают понятную ошибку.
 */
export async function compressImage(file: File): Promise<CompressedPhoto> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Выберите файл изображения')
  }

  const source = await loadImageElement(file)
  const naturalWidth = source.naturalWidth || source.width
  const naturalHeight = source.naturalHeight || source.height
  if (!naturalWidth || !naturalHeight) {
    throw new Error('Не удалось прочитать размеры изображения')
  }

  const scale = Math.min(1, PHOTO_MAX_SIZE / Math.max(naturalWidth, naturalHeight))
  const width = Math.max(1, Math.round(naturalWidth * scale))
  const height = Math.max(1, Math.round(naturalHeight * scale))

  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const context = canvas.getContext('2d')
  if (!context) throw new Error('Canvas недоступен в этом браузере')
  context.drawImage(source, 0, 0, width, height)

  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', PHOTO_QUALITY))
  if (!blob) throw new Error('Не удалось сжать изображение')

  return { blob, width, height }
}
