import { afterEach, beforeEach, expect, it, vi } from 'vitest'

const record = {
  id: 'photo-1',
  blob: new Blob(['photo']),
  width: 1,
  height: 1,
  createdAt: '2026-11-10T10:00:00.000Z',
}

beforeEach(() => {
  vi.resetModules()
})

afterEach(() => {
  vi.unstubAllGlobals()
})

async function startWrite() {
  const request = { result: record.id }
  const transaction = {
    objectStore: () => ({ put: () => request }),
    oncomplete: () => {},
    onabort: () => {},
    onerror: () => {},
    error: null as DOMException | null,
  }
  const openRequest = {
    result: { transaction: () => transaction },
    onsuccess: () => {},
  }
  const open = vi.fn(() => openRequest)
  vi.stubGlobal('indexedDB', { open })

  const { putPhoto } = await import('../src/lib/photos')
  const write = putPhoto(record)
  openRequest.onsuccess()
  await Promise.resolve()
  return { transaction, write }
}

it('дожидается подтверждения транзакции после получения результата запроса', async () => {
  const { transaction, write } = await startWrite()
  const complete = vi.fn()
  void write.then(complete)
  await Promise.resolve()
  expect(complete).not.toHaveBeenCalled()

  transaction.oncomplete()
  await expect(write).resolves.toBeUndefined()
  expect(complete).toHaveBeenCalledOnce()
})

it('отклоняет запись при отмене транзакции после получения результата запроса', async () => {
  const { transaction, write } = await startWrite()
  transaction.onabort()
  await expect(write).rejects.toThrow('Операция IndexedDB отменена')
})
