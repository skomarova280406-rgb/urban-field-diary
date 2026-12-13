import { Buffer } from 'node:buffer'
import { expect, test, type Page } from '@playwright/test'

async function photoIds(page: Page): Promise<IDBValidKey[]> {
  return page.evaluate(() => new Promise((resolve, reject) => {
    const open = indexedDB.open('fieldnotes-media')
    open.onerror = () => reject(open.error)
    open.onsuccess = () => {
      const db = open.result
      const transaction = db.transaction('photos', 'readonly')
      const request = transaction.objectStore('photos').getAllKeys()
      transaction.oncomplete = () => { db.close(); resolve(request.result) }
      transaction.onabort = () => { db.close(); reject(transaction.error) }
    }
  }))
}

async function attachPhoto(page: Page, color: string) {
  const png = await page.evaluate((fill) => {
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = 8
    const context = canvas.getContext('2d')!
    context.fillStyle = fill
    context.fillRect(0, 0, 8, 8)
    return canvas.toDataURL('image/png').split(',')[1]
  }, color)
  const image = page.getByRole('dialog').getByRole('img', { name: 'Фото наблюдения' })
  const originalSrc = await image.count() ? await image.getAttribute('src') : null
  await page.locator('input[type=file]').setInputFiles({
    name: 'test-photo.png',
    mimeType: 'image/png',
    buffer: Buffer.from(png, 'base64'),
  })
  await expect(image).toBeVisible()
  if (originalSrc) await expect(image).not.toHaveAttribute('src', originalSrc)
}

test.use({
  geolocation: { latitude: 55.752, longitude: 37.615 },
  permissions: ['geolocation'],
})

test('локальные операции с заметкой и фото выдерживают ошибки записи', async ({ page }) => {
  await page.addInitScript(() => {
    const storageWrite = Storage.prototype.setItem
    const storePut = IDBObjectStore.prototype.put
    const storeDelete = IDBObjectStore.prototype.delete
    Storage.prototype.setItem = function (key, value) {
      if (key === 'fieldnotes.v1' && sessionStorage.getItem('fail-note')) {
        sessionStorage.removeItem('fail-note')
        throw new DOMException('Test quota error', 'QuotaExceededError')
      }
      storageWrite.call(this, key, value)
    }
    IDBObjectStore.prototype.put = function (value, key) {
      const request = storePut.call(this, value, key)
      if (this.name === 'photos' && sessionStorage.getItem('abort-put')) {
        sessionStorage.removeItem('abort-put')
        request.addEventListener('success', () => this.transaction.abort(), { once: true })
      }
      return request
    }
    IDBObjectStore.prototype.delete = function (key) {
      const request = storeDelete.call(this, key)
      if (this.name === 'photos' && sessionStorage.getItem('abort-delete')) {
        sessionStorage.removeItem('abort-delete')
        request.addEventListener('success', () => this.transaction.abort(), { once: true })
      }
      return request
    }
  })
  await page.route('https://tile.openstreetmap.org/**', (route) => route.abort())
  await page.goto('./', { waitUntil: 'domcontentloaded' })
  const button = (name: string) => page.getByRole('button', { name, exact: true })
  const failNext = (key: string) => page.evaluate((flag) => sessionStorage.setItem(flag, 'yes'), key)
  const description = page.getByLabel('Описание')
  const edit = async () => {
    await button('Открыть заметку: Озеленение').click()
    await button('Редактировать').click()
  }

  await page.getByLabel('Имя', { exact: true }).fill('Проверка фото')
  await button('Войти').click()
  await button('Создать выезд').click()
  await page.getByLabel('Название').fill('Тестовый выезд')
  await button('Создать').click()
  await button('Новая заметка').click()
  await expect(page.getByText('Координаты: 55.75200, 37.61500')).toBeVisible()
  await page.getByPlaceholder('Выберите тематику').click()
  await page.getByRole('option', { name: 'Озеленение' }).click()
  await page.getByPlaceholder('Выберите источник').click()
  await page.getByRole('option', { name: 'Личное наблюдение' }).click()
  await description.fill('Исходное описание')
  await attachPhoto(page, 'red')
  await button('Сохранить').click()
  const card = page.getByRole('article').filter({ has: page.getByRole('heading', { name: 'Озеленение' }) })
  await expect(card.getByRole('img', { name: 'Фото наблюдения' })).toBeVisible()
  const [originalId] = await photoIds(page)
  expect(typeof originalId).toBe('string')

  await button('Новая заметка').click()
  await page.getByPlaceholder('Выберите тематику').click()
  await page.getByRole('option', { name: 'Тротуары и покрытие' }).click()
  await page.getByPlaceholder('Выберите источник').click()
  await page.getByRole('option', { name: 'Личное наблюдение' }).click()
  await description.fill('Компактная заметка без фото')
  await button('Сохранить').click()
  const compact = page.getByRole('article').filter({ hasText: 'Компактная заметка без фото' })
  await expect(compact).toBeVisible()
  expect((await compact.boundingBox())!.width).toBeGreaterThanOrEqual(370)
  expect((await compact.boundingBox())!.height).toBeCloseTo((await card.boundingBox())!.height, 0)
  const emptyMedia = compact.getByTestId('note-media')
  await expect(emptyMedia).toBeEmpty()
  await expect(compact.getByRole('img')).toHaveCount(0)
  expect((await emptyMedia.boundingBox())!.height).toBeCloseTo((await card.getByTestId('note-media').boundingBox())!.height, 0)
  const media = (await card.getByRole('img', { name: 'Фото наблюдения' }).boundingBox())!
  expect(media.width / media.height).toBeCloseTo(4 / 3, 1)

  await edit()
  await description.fill('Описание после редактирования')
  await attachPhoto(page, 'green')
  const preview = page.getByRole('dialog').getByRole('img', { name: 'Фото наблюдения' })
  const draftSrc = await preview.getAttribute('src')
  const fullPhoto = page.getByRole('link', { name: 'Открыть полное фото' })
  await expect(fullPhoto).toHaveAttribute('href', draftSrc!)
  await expect(fullPhoto).toHaveAttribute('target', '_blank')
  await failNext('abort-put')
  await button('Сохранить').click()
  await expect(page.getByRole('alert')).toContainText('Не удалось сохранить выбранное фото')
  await expect(description).toHaveValue('Описание после редактирования')
  await expect(preview).toHaveAttribute('src', draftSrc!)
  expect(await photoIds(page)).toEqual([originalId])

  await failNext('fail-note')
  await button('Сохранить').click()
  await expect(page.getByRole('alert')).toContainText('Не удалось записать данные дневника')
  await expect(description).toHaveValue('Описание после редактирования')
  await expect(preview).toHaveAttribute('src', draftSrc!)
  expect(await photoIds(page)).toEqual([originalId])

  await failNext('abort-delete')
  await button('Сохранить').click()
  await expect(card.getByText('Описание после редактирования')).toBeVisible()
  await expect(page.getByRole('alert')).toContainText('Не удалось очистить неиспользуемое фото')
  await page.reload({ waitUntil: 'domcontentloaded' })
  await expect(card.getByRole('img', { name: 'Фото наблюдения' })).toBeVisible()
  const retained = await photoIds(page)
  expect(retained).toHaveLength(2)
  const replacementId = retained.find((id) => id !== originalId)

  // Проверяем содержимое Blob независимо от того, может ли браузер записать файл на диск.
  await page.evaluate(() => {
    const createObjectURL = URL.createObjectURL
    URL.createObjectURL = (object) => {
      if (object instanceof Blob && object.type === 'application/json') {
        Object.assign(window, { backupContent: object.text() })
      }
      return createObjectURL(object)
    }
  })
  await button('Экспорт').click()
  const downloaded = page.waitForEvent('download')
  await page.getByRole('menuitem', { name: 'Скачать JSON-бэкап' }).click()
  await page.getByRole('dialog', { name: 'Экспорт JSON-бэкапа' }).getByRole('button', { name: 'Экспортировать' }).click()
  expect((await downloaded).suggestedFilename()).toBe('fieldnotes-backup.json')
  const contents = await page.evaluate(() => (window as Window & { backupContent?: Promise<string> }).backupContent)
  expect(contents).toBeDefined()
  const backup = JSON.parse(contents ?? '')
  expect(backup.notes).toHaveLength(2)
  expect(backup.notes).toContainEqual(expect.objectContaining({ photoId: replacementId, description: 'Описание после редактирования' }))
  expect(backup.photos).toMatchObject([{ id: replacementId, dataUrl: expect.stringMatching(/^data:image\/jpeg/) }])

  await edit()
  await button('Убрать фото').click()
  await button('Сохранить').click()
  await expect(card.getByRole('img', { name: 'Фото наблюдения' })).toHaveCount(0)
  expect(await photoIds(page)).toEqual([originalId])
  await page.reload({ waitUntil: 'domcontentloaded' })
  await expect(card.getByText('Описание после редактирования')).toBeVisible()
  await expect(card.getByRole('img', { name: 'Фото наблюдения' })).toHaveCount(0)

  await edit()
  await attachPhoto(page, 'blue')
  await button('Сохранить').click()
  await expect(card.getByRole('img', { name: 'Фото наблюдения' })).toBeVisible()
  await button('Открыть заметку: Озеленение').click()
  await button('Удалить').click()
  await page.getByRole('dialog', { name: 'Удалить заметку?' }).getByRole('button', { name: 'Удалить' }).click()
  await expect(card).toHaveCount(0)
  expect(await photoIds(page)).toEqual([originalId])
})
