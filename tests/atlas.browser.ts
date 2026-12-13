import { expect, test } from '@playwright/test'
import type { AppData } from '../src/types'

const createdAt = '2026-11-18T10:00:00Z'
const data: AppData = {
  schemaVersion: 2,
  trips: ['Западный район', 'Восточный район', 'Пустой выезд'].map((title, index) => ({
    id: String(index), title, date: '2026-11-18', createdAt,
  })),
  notes: [{
    id: 'note-atlas', tripId: '0', photoId: null, lat: 55.752, lng: 37.615, topic: 'greenery',
    topicCustom: null, source: 'personal', tags: ['двор'], description: 'Заметка до редизайна',
    createdAt, updatedAt: null,
  }],
  counts: [{ id: 'count-atlas', tripId: '0', total: 7, duration: 60, createdAt }],
}

test.use({ viewport: { width: 375, height: 812 } })

test('на телефоне сохраняет старую заметку, редактирует замер и удаляет только пустой выезд', async ({ page }) => {
  test.slow()
  await page.addInitScript((initial) => {
    if (!localStorage.getItem('fieldnotes.v1')) localStorage.setItem('fieldnotes.v1', JSON.stringify(initial))
  }, data)
  await page.route('https://tile.openstreetmap.org/**', (route) => route.abort())
  const button = (name: string) => page.getByRole('button', { name, exact: true })
  const noHorizontalScroll = async () => {
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(375)
  }

  await page.goto('./', { waitUntil: 'domcontentloaded' })
  await page.getByLabel('Имя', { exact: true }).fill('Тест атласа')
  await button('Войти').click()
  await expect(page.getByText('Архив городских наблюдений')).toBeVisible()
  expect(await page.evaluate(async () => (await document.fonts.load('32px Cakra', 'Полевой дневник')).length)).toBeGreaterThan(0)
  await noHorizontalScroll()

  await button('Открыть заметку: Озеленение').click()
  await button('Редактировать').click()
  await expect(page.getByRole('dialog', { name: 'Редактирование заметки' })).toBeVisible()
  await expect(page.getByRole('link', { name: 'OpenStreetMap' })).toHaveAttribute('href', 'https://www.openstreetmap.org/copyright')
  await page.getByLabel('Описание').fill('Сохранено в осеннем атласе')
  await noHorizontalScroll()
  await button('Сохранить').click()
  await expect(page.getByText('Сохранено в осеннем атласе')).toBeVisible()

  await page.getByRole('tab', { name: 'Замеры' }).click()
  await button('Новый замер').click()
  await page.getByText('5 минут', { exact: true }).click()
  await expect(page.getByRole('timer')).toHaveText('5:00')
  await page.getByText('Другое', { exact: true }).click()
  await page.getByLabel('Длительность в минутах').fill('7')
  await expect(page.getByRole('timer')).toHaveText('7:00')
  await noHorizontalScroll()
  await button('Отмена').click()

  await page.getByRole('button', { name: /^Действия с замером/ }).click()
  await page.getByRole('menuitem', { name: 'Редактировать' }).click()
  const countDialog = page.getByRole('dialog', { name: 'Редактирование замера' })
  await countDialog.getByRole('combobox', { name: 'Выезд', exact: true }).click()
  await page.getByRole('option', { name: 'Восточный район' }).click()
  await countDialog.getByLabel('Количество человек').fill('24')
  await countDialog.getByLabel('Длительность в секундах').fill('120')
  const changedDate = '2026-11-19T13:45'
  await countDialog.getByLabel('Дата и время').fill(changedDate)
  const expectedDate = await page.evaluate((date) => new Date(date).toISOString(), changedDate)
  await noHorizontalScroll()
  await countDialog.getByRole('button', { name: 'Сохранить' }).click()
  await expect(page.getByText('12 чел/мин')).toBeVisible()

  await page.getByRole('tab', { name: 'Заметки' }).click()
  await button('Управление выездами').click()
  const tripDialog = page.getByRole('dialog', { name: 'Управление выездами' })
  const selectTrip = async (name: string) => {
    await tripDialog.getByLabel('Выберите выезд').click()
    await page.getByRole('option', { name, exact: true }).click()
  }
  for (const name of ['Западный район', 'Восточный район']) {
    await selectTrip(name)
    await expect(tripDialog.getByRole('button', { name: 'Удалить', exact: true })).toBeDisabled()
    await expect(tripDialog.getByText('Удалить можно только пустой выезд.', { exact: false })).toBeVisible()
  }
  await selectTrip('Пустой выезд')
  await tripDialog.getByLabel('Название').fill('Исправленный выезд')
  await tripDialog.getByRole('button', { name: 'Сохранить' }).click()
  await expect(tripDialog).toBeHidden()
  await button('Управление выездами').click()
  await selectTrip('Исправленный выезд')
  await tripDialog.getByRole('button', { name: 'Удалить', exact: true }).click()
  await expect(tripDialog.getByText('Удалить пустой выезд', { exact: false })).toBeVisible()
  await tripDialog.getByRole('button', { name: 'Удалить выезд', exact: true }).click()
  await expect(tripDialog).toBeHidden()

  await page.reload({ waitUntil: 'domcontentloaded' })
  await expect(page.getByText('Сохранено в осеннем атласе')).toBeVisible()
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('fieldnotes.v1')!)) as AppData
  expect(saved.notes).toMatchObject([{ id: 'note-atlas', tripId: '0', tags: ['двор'] }])
  expect(saved.counts).toMatchObject([{ id: 'count-atlas', tripId: '1', total: 24, duration: 120, createdAt: expectedDate }])
  expect(saved.trips.map(({ id }) => id)).toEqual(['0', '1'])
})
