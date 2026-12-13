import { randomUUID } from 'node:crypto'
import { mkdir, writeFile } from 'node:fs/promises'
import { expect, test } from '@playwright/test'

const location = { latitude: 55.752, longitude: 37.615 }
const coordinates = '55.75200, 37.61500'

test.use({ geolocation: location, permissions: ['geolocation'] })

let phase = 'Открытие приложения'
let diagnostics: string[] = []
test.beforeEach(({ page }) => {
  phase = 'Открытие приложения'
  diagnostics = []
  page.on('console', (message) => {
    const text = message.text()
    if (/^\[cloud\] (?:trips|notes|counts): started$/.test(text)) phase = 'Загрузка облачного дневника'
    if (/^\[cloud\] (?:trips|notes|counts): (?:started|completed|failed)$/.test(text) ||
        /^\[cloud\] timeout: (?:trips|notes|counts)(?:,(?:trips|notes|counts))*$/.test(text) ||
        text === '[cloud] diary: failed') diagnostics.push(text)
  })
})
test.afterEach(async ({}, testInfo) => {
  if (testInfo.status === testInfo.expectedStatus) return
  await mkdir('smoke-diagnostics', { recursive: true })
  await writeFile('smoke-diagnostics/report.txt', [
    `Этап: ${phase}`,
    ...diagnostics,
  ].join('\n') + '\n', 'utf8')
})

test('заметка с геометкой сохраняется после перезагрузки GitHub Pages', async ({ page, baseURL }) => {
  const runId = randomUUID()
  const tripTitle = `Тестовый выезд ${runId}`
  const description = `Тестовое наблюдение ${runId}`

  const response = await page.goto('./', { waitUntil: 'domcontentloaded' })
  expect(response?.ok()).toBe(true)
  expect(page.url()).toBe(baseURL)

  const email = process.env.SMOKE_EMAIL
  const password = process.env.SMOKE_PASSWORD
  if (!email || !password) throw new Error('Для smoke-теста нужны SMOKE_EMAIL и SMOKE_PASSWORD тестового аккаунта.')
  phase = 'Вход'
  await expect(page.getByRole('heading', { name: 'Вход в дневник' })).toBeVisible()
  await page.getByLabel(/^Email\s*\*?$/).fill(email)
  await page.getByLabel(/^Пароль\s*\*?$/).fill(password)
  await page.getByRole('button', { name: 'Войти', exact: true }).click()

  const cloudLoader = page.getByLabel('Загрузка облачного дневника')
  const dashboardTitle = page.getByRole('heading', { name: 'Полевой дневник', exact: true })
  const alert = page.getByRole('alert')
  await expect(cloudLoader.or(dashboardTitle).or(alert)).toBeVisible()
  if (await alert.isVisible()) throw new Error(phase === 'Вход' ? 'Вход завершился ошибкой' : 'Не удалось загрузить облачный дневник')
  phase = 'Загрузка облачного дневника'
  await expect(dashboardTitle.or(alert)).toBeVisible()
  if (await alert.isVisible()) throw new Error('Не удалось загрузить облачный дневник')
  phase = 'Создание выезда'
  await page.getByRole('button', { name: 'Создать выезд', exact: true }).click()
  const tripDialog = page.getByRole('dialog', { name: 'Новый выезд' })
  await tripDialog.getByLabel('Название').fill(tripTitle)
  await tripDialog.getByRole('button', { name: 'Создать', exact: true }).click()
  await expect(tripDialog).toBeHidden()

  phase = 'Создание и сохранение заметки'
  await page.getByRole('button', { name: 'Новая заметка', exact: true }).click()
  await expect(page.getByText(`Координаты: ${coordinates}`, { exact: true })).toBeVisible()
  await page.getByPlaceholder('Выберите тематику').click()
  await page.getByRole('option', { name: 'Озеленение', exact: true }).click()
  await page.getByPlaceholder('Выберите источник').click()
  await page.getByRole('option', { name: 'Личное наблюдение', exact: true }).click()
  await page.getByLabel('Описание').fill(description)
  await page.getByRole('button', { name: 'Сохранить', exact: true }).click()

  const note = page.getByRole('article').filter({ hasText: description })
  await expect(note).toBeVisible()
  await expect(note.getByText(tripTitle, { exact: true })).toBeVisible()

  phase = 'Проверка заметки после обновления'
  await page.reload({ waitUntil: 'domcontentloaded' })
  await expect(note).toBeVisible()
  await expect(note.getByText(tripTitle, { exact: true })).toBeVisible()
  await note.getByRole('button', { name: 'Открыть заметку: Озеленение' }).click()
  await expect(page.getByRole('dialog', { name: 'Наблюдение' }).getByText(coordinates, { exact: true })).toBeVisible()
})
