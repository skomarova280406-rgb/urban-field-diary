import { Buffer } from 'node:buffer'
import { expect, test, type Page } from '@playwright/test'
import type { AppData } from '../src/types'

const longDescription = 'д'.repeat(2001)
const longTags = ['т'.repeat(31), ...Array.from({ length: 10 }, (_, index) => `тег-${index}`)]
const legacyData: AppData = {
  schemaVersion: 2,
  trips: [{ id: 'legacy-trip', title: 'В'.repeat(101), date: '2026-11-10', createdAt: '2026-11-10T10:00:00Z' }],
  notes: [{
    id: 'legacy-note',
    tripId: 'legacy-trip',
    photoId: null,
    lat: 55.75,
    lng: 37.61,
    topic: 'greenery',
    topicCustom: null,
    source: 'personal',
    tags: longTags,
    description: longDescription,
    createdAt: '2026-11-10T10:00:00Z',
    updatedAt: null,
  }],
  counts: [],
}

async function openDiary(page: Page) {
  await page.addInitScript((data) => {
    if (!localStorage.getItem('fieldnotes.v1')) localStorage.setItem('fieldnotes.v1', JSON.stringify(data))
  }, legacyData)
  await page.route('https://tile.openstreetmap.org/**', (route) => route.abort())
  await page.goto('./', { waitUntil: 'domcontentloaded' })
  await page.getByLabel('Имя', { exact: true }).fill('Локальная проверка')
  await page.getByRole('button', { name: 'Войти', exact: true }).click()
}

test('ограничения сохраняют черновик и позволяют редактировать старую запись', async ({ page }) => {
  await openDiary(page)
  await page.getByRole('button', { name: 'Открыть заметку: Озеленение' }).click()
  await page.getByRole('button', { name: 'Редактировать' }).click()

  const description = page.getByLabel('Описание')
  const save = page.getByRole('button', { name: 'Сохранить', exact: true })
  await description.fill(longDescription + '!')
  await save.click()
  await expect(page.getByRole('alert')).toContainText('2000 символов')

  const file = page.locator('input[type=file]')
  await file.setInputFiles({ name: 'test.gif', mimeType: 'image/gif', buffer: Buffer.from('GIF89a') })
  await expect(page.getByText('Выберите фотографию в формате JPEG, PNG или WebP')).toBeVisible()
  await expect(description).toHaveValue(longDescription + '!')
  await file.setInputFiles({ name: 'big.png', mimeType: 'image/png', buffer: Buffer.alloc(10 * 1024 * 1024 + 1) })
  await expect(page.getByText('Размер фотографии должен быть не больше 10 МБ')).toBeVisible()
  await expect(description).toHaveValue(longDescription + '!')

  await page.getByRole('button', { name: 'Добавить выезд' }).click()
  const tripDialog = page.getByRole('dialog', { name: 'Новый выезд' })
  await tripDialog.getByLabel('Название').fill('Н'.repeat(101))
  await tripDialog.getByRole('button', { name: 'Создать', exact: true }).click()
  await expect(tripDialog.getByText('Название выезда — не более 100 символов')).toBeVisible()
  await tripDialog.getByRole('button', { name: 'Отмена', exact: true }).click()

  await description.fill(longDescription)
  await page.getByPlaceholder('Выберите источник').click()
  await page.getByRole('option', { name: 'Интервью', exact: true }).click()
  await save.click()
  const card = page.getByRole('article')
  await expect(card.getByText('Интервью', { exact: true })).toBeVisible()
  await page.reload({ waitUntil: 'domcontentloaded' })
  await expect(card.getByText(legacyData.trips[0].title, { exact: true })).toBeVisible()
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('fieldnotes.v1')!)) as AppData
  expect(saved.notes[0]).toMatchObject({ description: longDescription, tags: longTags, source: 'interview' })
})

test('JSON и GeoJSON создаются только после подтверждения экспорта', async ({ page }) => {
  await openDiary(page)
  await page.evaluate(() => {
    const createObjectURL = URL.createObjectURL
    const payloads: Promise<string>[] = []
    Object.assign(window, { exportPayloads: payloads })
    URL.createObjectURL = (object) => {
      if (object instanceof Blob && ['application/json', 'application/geo+json'].includes(object.type)) {
        payloads.push(object.text())
      }
      return createObjectURL(object)
    }
  })
  const downloads: string[] = []
  page.on('download', (download) => downloads.push(download.suggestedFilename()))
  const payloads = () => page.evaluate(() => (
    Promise.all((window as Window & { exportPayloads?: Promise<string>[] }).exportPayloads ?? [])
  ))
  const formats = [
    { menu: 'Скачать JSON-бэкап', dialog: 'Экспорт JSON-бэкапа', warning: 'заметки, фотографии', file: 'fieldnotes-backup.json' },
    { menu: 'Скачать GeoJSON', dialog: 'Экспорт GeoJSON', warning: 'точные координаты', file: 'fieldnotes.geojson' },
  ]

  for (const format of formats) {
    await page.getByRole('button', { name: 'Экспорт', exact: true }).click()
    await page.getByRole('menuitem', { name: format.menu }).click()
    const dialog = page.getByRole('dialog', { name: format.dialog })
    await expect(dialog).toContainText(format.warning)
    await dialog.getByRole('button', { name: 'Отмена', exact: true }).click()
    await expect(dialog).toBeHidden()
    expect(await payloads()).toEqual([])
    expect(downloads).toEqual([])
  }

  for (const format of formats) {
    await page.getByRole('button', { name: 'Экспорт', exact: true }).click()
    await page.getByRole('menuitem', { name: format.menu }).click()
    const download = page.waitForEvent('download')
    await page.getByRole('dialog', { name: format.dialog }).getByRole('button', { name: 'Экспортировать' }).click()
    expect((await download).suggestedFilename()).toBe(format.file)
  }
  const [backup, geoJson] = (await payloads()).map((value) => JSON.parse(value))
  expect(downloads).toEqual(formats.map(({ file }) => file))
  expect(backup).toMatchObject({ notes: [{ id: 'legacy-note' }], photos: [] })
  expect(geoJson).toMatchObject({
    type: 'FeatureCollection',
    features: [{ geometry: { type: 'Point', coordinates: [37.61, 55.75] } }],
  })
})
