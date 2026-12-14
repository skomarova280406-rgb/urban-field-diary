import { randomUUID } from 'node:crypto'
import { mkdir, writeFile } from 'node:fs/promises'
import { expect, test } from '@playwright/test'
import { createClient } from '@supabase/supabase-js'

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
test.afterEach(async ({ page }, testInfo) => {
  void page
  if (testInfo.status === testInfo.expectedStatus) return
  await mkdir('smoke-diagnostics', { recursive: true })
  await writeFile(`smoke-diagnostics/${testInfo.project.name}.txt`, [
    `Этап: ${phase}`,
    ...diagnostics,
  ].join('\n') + '\n', 'utf8')
})

test('заметка с геометкой сохраняется после перезагрузки GitHub Pages', async ({ page, baseURL }) => {
  test.setTimeout(90_000)
  const runId = randomUUID()
  const tripTitle = `Тестовый выезд ${runId}`
  const description = `Тестовое наблюдение ${runId}`
  let createdTripId: string | null = null
  let createdNoteId: string | null = null
  async function cleanup() {
    if (!createdNoteId && !createdTripId) return
    const url = process.env.VITE_SUPABASE_URL
    const key = process.env.VITE_SUPABASE_PUBLISHABLE_KEY
    const email = process.env.SMOKE_EMAIL
    const password = process.env.SMOKE_PASSWORD
    if (!url || !key || !email || !password) throw new Error('Не настроены параметры для очистки тестовых записей')
    const client = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } })
    const { data: auth, error: authError } = await client.auth.signInWithPassword({ email, password })
    if (authError || !auth.user) throw new Error('Не удалось авторизоваться для очистки тестовых записей')
    if (createdNoteId) {
      const { data, error } = await client.from('notes').delete().eq('user_id', auth.user.id).eq('id', createdNoteId).eq('description', description).select('id')
      if (error || data?.length !== 1) throw new Error('Не удалось подтвердить удаление тестовой заметки')
    }
    if (createdTripId) {
      const { data, error } = await client.from('trips').delete().eq('user_id', auth.user.id).eq('id', createdTripId).eq('title', tripTitle).select('id')
      if (error || data?.length !== 1) throw new Error('Не удалось подтвердить удаление тестового выезда')
    }
    await client.auth.signOut({ scope: 'local' })
  }
  page.on('response', (response) => {
    const request = response.request()
    if (request.method() !== 'POST' || !response.ok()) return
    try {
      const body = request.postDataJSON() as { id?: unknown; title?: unknown; description?: unknown }
      if (typeof body?.id !== 'string') return
      const path = new URL(response.url()).pathname
      if (path.endsWith('/rest/v1/trips') && body.title === tripTitle) createdTripId = body.id
      if (path.endsWith('/rest/v1/notes') && body.description === description) createdNoteId = body.id
    } catch { /* Другие POST-запросы не относятся к тестовым данным. */ }
  })

  try {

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
  await expect(cloudLoader.or(dashboardTitle).or(alert)).toBeVisible({ timeout: 20_000 })
  if (await alert.isVisible()) throw new Error(phase === 'Вход' ? 'Вход завершился ошибкой' : 'Не удалось загрузить облачный дневник')
  phase = 'Загрузка облачного дневника'
  await expect(dashboardTitle.or(alert)).toBeVisible({ timeout: 20_000 })
  if (await alert.isVisible()) throw new Error('Не удалось загрузить облачный дневник')
  phase = 'Создание выезда'
  await page.getByRole('button', { name: 'Новая заметка', exact: true }).click()
  await page.getByRole('button', { name: 'Добавить выезд', exact: true }).click()
  const tripDialog = page.getByRole('dialog', { name: 'Новый выезд' })
  await tripDialog.getByLabel('Название').fill(tripTitle)
  await tripDialog.getByRole('button', { name: 'Создать', exact: true }).click()
  await expect(tripDialog).toBeHidden()
  await expect(page.getByRole('dialog', { name: 'Новая заметка' }).getByLabel(/^Выезд/)).toHaveValue(tripTitle, { timeout: 20_000 })

  phase = 'Создание и сохранение заметки'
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
  } finally {
    await cleanup()
  }
})
