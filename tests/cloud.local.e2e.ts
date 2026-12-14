import { expect, test } from '@playwright/test'

const userId = '00000000-0000-4000-8000-000000000001'

test.beforeEach(async ({ page }) => {
  await page.addInitScript(({ userId }) => {
    const encode = (value: object) => btoa(JSON.stringify(value)).replace(/=/g, '').replace(/\+/g, '-').replace(/\//g, '_')
    const now = Math.floor(Date.now() / 1000)
    const accessToken = `${encode({ alg: 'none', typ: 'JWT' })}.${encode({ sub: userId, exp: now + 3600, iat: now })}.signature`
    localStorage.setItem('sb-mock-test-auth-token', JSON.stringify({
      access_token: accessToken, refresh_token: 'test-only', token_type: 'bearer',
      expires_at: now + 3600, expires_in: 3600,
      user: { id: userId, aud: 'authenticated', role: 'authenticated', email: 'test@example.invalid' },
    }))
  }, { userId })
})

test('зависший раздел показывает ошибку и повтор загружает дневник', async ({ page }) => {
  await page.clock.install()
  let release: (() => void) | undefined
  let markCounts: (() => void) | undefined
  let hanging = true
  const gate = new Promise<void>((resolve) => { release = resolve })
  const countsStarted = new Promise<void>((resolve) => { markCounts = resolve })
  await page.route('https://mock-test.supabase.co/rest/v1/**', async (route) => {
    if (new URL(route.request().url()).pathname.endsWith('/counts') && hanging) {
      markCounts?.()
      await gate
    }
    await route.fulfill({ status: 200, contentType: 'application/json', body: '[]' }).catch(() => undefined)
  })
  try {
    await page.goto('./')
    await expect(page.getByLabel('Загрузка облачного дневника')).toBeVisible()
    await countsStarted
    await page.clock.fastForward(15_000)
    await expect(page.getByRole('alert')).toContainText('Не удалось загрузить облачный дневник')
    hanging = false
    release?.()
    await page.getByRole('button', { name: 'Повторить попытку' }).click()
    await expect(page.getByRole('heading', { name: 'Полевой дневник', exact: true })).toBeVisible()
  } finally { release?.() }
})

test('ошибка раздела показывает повторную попытку', async ({ page }) => {
  await page.route('https://mock-test.supabase.co/rest/v1/**', async (route) => {
    if (new URL(route.request().url()).pathname.endsWith('/notes')) {
      await route.fulfill({ status: 500, contentType: 'application/json', body: '{"message":"test failure"}' })
    } else await route.fulfill({ status: 200, contentType: 'application/json', body: '[]' })
  })
  await page.goto('./')
  await expect(page.getByRole('alert')).toContainText('Не удалось загрузить облачный дневник')
  await expect(page.getByRole('button', { name: 'Повторить попытку' })).toBeVisible()
  await expect(page.getByLabel('Загрузка облачного дневника')).toHaveCount(0)
})

test('создание выезда и заметки работает, когда у аккаунта уже есть выезд', async ({ page, context }) => {
  await context.grantPermissions(['geolocation'])
  await context.setGeolocation({ latitude: 55.752, longitude: 37.615 })
  const rows: Record<string, Array<Record<string, unknown>>> = {
    trips: [{ id: 'existing-trip', title: 'Прежний выезд', date: '2026-01-01', created_at: '2026-01-01T00:00:00Z' }],
    notes: [], counts: [],
  }
  await page.route('https://mock-test.supabase.co/rest/v1/**', async (route) => {
    const table = new URL(route.request().url()).pathname.split('/').pop() ?? ''
    if (!(table in rows)) return route.fulfill({ status: 404 })
    if (route.request().method() === 'POST') {
      rows[table].push(route.request().postDataJSON() as Record<string, unknown>)
      return route.fulfill({ status: 201, body: '' })
    }
    return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(rows[table]) })
  })
  await page.goto('./')
  await expect(page.getByRole('heading', { name: 'Полевой дневник', exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Новая заметка' }).click()
  await page.getByRole('button', { name: 'Добавить выезд', exact: true }).click()
  const tripDialog = page.getByRole('dialog', { name: 'Новый выезд' })
  await tripDialog.getByLabel('Название').fill('Новый тестовый выезд')
  await tripDialog.getByRole('button', { name: 'Создать', exact: true }).click()
  await expect(page.getByRole('dialog', { name: 'Новая заметка' }).getByLabel(/^Выезд/)).toHaveValue('Новый тестовый выезд')
  await expect(page.getByText('Координаты: 55.75200, 37.61500', { exact: true })).toBeVisible()
  await page.getByPlaceholder('Выберите тематику').click()
  await page.getByRole('option', { name: 'Озеленение' }).click()
  await page.getByPlaceholder('Выберите источник').click()
  await page.getByRole('option', { name: 'Личное наблюдение' }).click()
  await page.getByLabel('Описание').fill('Тестовое наблюдение')
  await page.getByRole('button', { name: 'Сохранить', exact: true }).click()
  await expect(page.getByRole('article').filter({ hasText: 'Тестовое наблюдение' })).toBeVisible()
  await page.reload()
  await expect(page.getByRole('article').filter({ hasText: 'Тестовое наблюдение' })).toBeVisible()
})
