export interface PhotoRecord {
  id: string
  blob: Blob
  width: number
  height: number
  createdAt: string
}

const DB_NAME = 'fieldnotes-media'
const STORE_NAME = 'photos'
const DB_VERSION = 1

let dbPromise: Promise<IDBDatabase> | null = null

function openDb(): Promise<IDBDatabase> {
  if (dbPromise) return dbPromise
  dbPromise = new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION)
    request.onupgradeneeded = () => {
      const db = request.result
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'id' })
      }
    }
    request.onsuccess = () => {
      const db = request.result
      db.onversionchange = () => {
        db.close()
        dbPromise = null
      }
      resolve(db)
    }
    request.onerror = () => reject(request.error ?? new Error('Не удалось открыть IndexedDB'))
  }).catch((error: unknown) => {
    dbPromise = null
    throw error
  })
  return dbPromise
}

function runTransaction<T>(
  mode: IDBTransactionMode,
  action: (store: IDBObjectStore) => IDBRequest<T>,
): Promise<T> {
  return openDb().then(
    (db) =>
      new Promise<T>((resolve, reject) => {
        const transaction = db.transaction(STORE_NAME, mode)
        const request = action(transaction.objectStore(STORE_NAME))
        let failure: DOMException | null = null
        transaction.oncomplete = () => resolve(request.result)
        request.onerror = () => { failure = request.error }
        transaction.onabort = () => reject(failure ?? transaction.error ?? new Error('Операция IndexedDB отменена'))
      }),
  )
}

export function putPhoto(record: PhotoRecord): Promise<void> {
  return runTransaction('readwrite', (store) => store.put(record)).then(() => undefined)
}

export function getPhoto(id: string): Promise<PhotoRecord | undefined> {
  return runTransaction<PhotoRecord | undefined>('readonly', (store) => store.get(id))
}

export function deletePhoto(id: string): Promise<void> {
  return runTransaction('readwrite', (store) => store.delete(id)).then(() => undefined)
}
