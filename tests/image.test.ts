import { afterEach, expect, it, vi } from 'vitest'
import { compressImage, MAX_PHOTO_BYTES } from '../src/lib/image'

const png = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]
const jpeg = [0xff, 0xd8, 0xff]
const webp = [0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0, 0x57, 0x45, 0x42, 0x50]

afterEach(() => vi.restoreAllMocks())

it('отклоняет слишком большой файл до чтения заголовка или декодирования', async () => {
  const file = new File([new Uint8Array(MAX_PHOTO_BYTES + 1)], 'big.png', { type: 'image/png' })
  const read = vi.spyOn(file, 'slice')
  const decode = vi.spyOn(URL, 'createObjectURL')

  await expect(compressImage(file)).rejects.toThrow('не больше 10 МБ')
  expect(read).not.toHaveBeenCalled()
  expect(decode).not.toHaveBeenCalled()
})

it.each([
  ['GIF', 'image/gif', [0x47, 0x49, 0x46]],
  ['переименованный JPEG', 'image/png', jpeg],
  ['поддельный PNG', 'image/png', [0x3c, 0x73, 0x76, 0x67]],
] as const)('отклоняет %s до декодирования', async (_label, type, header) => {
  const decode = vi.spyOn(URL, 'createObjectURL')
  await expect(compressImage(new File([Uint8Array.from(header)], 'photo', { type }))).rejects.toThrow('JPEG, PNG или WebP')
  expect(decode).not.toHaveBeenCalled()
})

it.each([
  ['image/jpeg', jpeg],
  ['image/png', png],
  ['image/webp', webp],
] as const)('передаёт %s размером ровно 10 МБ на декодирование', async (type, header) => {
  const decode = vi.spyOn(URL, 'createObjectURL').mockImplementation(() => { throw new Error('Декодирование началось') })
  const bytes = new Uint8Array(MAX_PHOTO_BYTES)
  bytes.set(header)
  const file = new File([bytes], 'photo', { type })

  await expect(compressImage(file)).rejects.toThrow('Декодирование началось')
  expect(decode).toHaveBeenCalledExactlyOnceWith(file)
})
