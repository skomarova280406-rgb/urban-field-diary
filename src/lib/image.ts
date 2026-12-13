import { PHOTO_MAX_SIZE, PHOTO_QUALITY } from '../constants'

export const MAX_PHOTO_BYTES = 10 * 1024 * 1024
const PHOTO_TYPES = ['image/jpeg', 'image/png', 'image/webp']
export const PHOTO_ACCEPT = PHOTO_TYPES.join(',')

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
  if (file.size > MAX_PHOTO_BYTES) {
    throw new Error('Размер фотографии должен быть не больше 10 МБ')
  }
  const formatError = 'Выберите фотографию в формате JPEG, PNG или WebP'
  if (!PHOTO_TYPES.includes(file.type)) throw new Error(formatError)

  const bytes = new Uint8Array(await file.slice(0, 12).arrayBuffer())
  const matches = (signature: number[], offset = 0) =>
    signature.every((byte, index) => bytes[offset + index] === byte)
  let actualType: string | undefined
  if (matches([0xff, 0xd8, 0xff])) actualType = 'image/jpeg'
  if (matches([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) actualType = 'image/png'
  if (matches([0x52, 0x49, 0x46, 0x46]) && matches([0x57, 0x45, 0x42, 0x50], 8)) {
    actualType = 'image/webp'
  }
  if (actualType !== file.type) throw new Error(formatError)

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
