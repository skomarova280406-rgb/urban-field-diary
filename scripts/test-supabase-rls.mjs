import { randomUUID } from 'node:crypto'
import { createClient } from '@supabase/supabase-js'

const required = ['VITE_SUPABASE_URL', 'VITE_SUPABASE_PUBLISHABLE_KEY', 'RLS_EMAIL_A', 'RLS_PASSWORD_A', 'RLS_EMAIL_B', 'RLS_PASSWORD_B']
if (required.some((key) => !process.env[key])) {
  console.error('Укажите параметры Supabase и учётные данные двух тестовых аккаунтов в переменных окружения.')
  process.exit(1)
}
const url = process.env.VITE_SUPABASE_URL
const key = process.env.VITE_SUPABASE_PUBLISHABLE_KEY
if (!key.startsWith('sb_publishable_') && !key.startsWith('eyJ')) {
  console.error('Нужен публичный ключ Supabase.')
  process.exit(1)
}
// Legacy JWT keys must be anon, never service_role.
if (key.startsWith('eyJ')) {
  let role
  try { role = JSON.parse(Buffer.from(key.split('.')[1], 'base64url').toString()).role } catch { /* invalid key */ }
  if (role !== 'anon') { console.error('Допустим только публичный anon-ключ.'); process.exit(1) }
}
const client = () => createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } })
const a = client(), b = client(), guest = client()
const ids = { a: { trip: randomUUID(), note: randomUUID(), count: randomUUID(), empty: randomUUID(), photo: randomUUID() }, b: { trip: randomUUID(), note: randomUUID(), count: randomUUID() } }
let userA, userB, uploaded = false
const check = (condition, label) => { if (!condition) throw new Error(label) }
const ownSelect = async (c, table, id) => {
  const { data, error } = await c.from(table).select('id').eq('id', id)
  check(!error && data?.length === 1, `Не удалось прочитать собственную запись: ${table}`)
}
const hidden = async (c, table, id, label) => {
  const { data, error, status } = await c.from(table).select('id').eq('id', id)
  check(error ? status === 401 || status === 403 : data?.length === 0, label)
}
const insert = async (c, table, row) => {
  const { error } = await c.from(table).insert(row)
  check(!error, `Не удалось создать тестовую запись: ${table}`)
}
const removeOwn = async (c, table, id) => {
  const { error } = await c.from(table).delete().eq('id', id)
  check(!error, `Не удалось очистить тестовую запись: ${table}`)
}

try {
  const authA = await a.auth.signInWithPassword({ email: process.env.RLS_EMAIL_A, password: process.env.RLS_PASSWORD_A })
  const authB = await b.auth.signInWithPassword({ email: process.env.RLS_EMAIL_B, password: process.env.RLS_PASSWORD_B })
  check(!authA.error && !authB.error && authA.data.user && authB.data.user, 'Не удалось войти в тестовые аккаунты')
  userA = authA.data.user.id; userB = authB.data.user.id
  check(userA !== userB, 'Нужны два разных аккаунта')
  for (const [c, user, item] of [[a, userA, ids.a], [b, userB, ids.b]]) {
    await insert(c, 'trips', { user_id: user, id: item.trip, title: 'RLS integration test', date: '2026-01-01' })
    await insert(c, 'notes', { user_id: user, id: item.note, trip_id: item.trip, topic: 'greenery', source: 'personal', description: 'RLS integration test' })
    await insert(c, 'counts', { user_id: user, id: item.count, trip_id: item.trip, total: 3, duration: 60 })
    for (const [table, id] of [['trips', item.trip], ['notes', item.note], ['counts', item.count]]) await ownSelect(c, table, id)
  }
  await insert(a, 'notes', { user_id: userA, id: ids.a.empty, trip_id: ids.a.trip, topic: 'greenery', source: 'personal', description: '', photo_id: null })
  const empty = await a.from('notes').select('description,photo_id').eq('id', ids.a.empty).single()
  check(!empty.error && empty.data?.description === '' && empty.data?.photo_id === null, 'Пустая заметка не сохранена')
  await removeOwn(a, 'notes', ids.a.empty)
  for (const [table, field, value, idA, idB] of [
    ['trips', 'title', 'RLS forbidden update', ids.a.trip, ids.b.trip],
    ['notes', 'description', 'RLS forbidden update', ids.a.note, ids.b.note],
    ['counts', 'total', 9, ids.a.count, ids.b.count],
  ]) {
    await hidden(b, table, idA, `B видит запись A: ${table}`)
    await hidden(a, table, idB, `A видит запись B: ${table}`)
    await hidden(guest, table, idA, `Гость видит запись A: ${table}`)
    const changed = await b.from(table).update({ [field]: value }).eq('user_id', userA).eq('id', idA).select('id')
    check(!changed.error && changed.data?.length === 0, `B смог изменить запись A или запрос завершился ошибкой: ${table}`)
    const deleted = await b.from(table).delete().eq('user_id', userA).eq('id', idA).select('id')
    check(!deleted.error && deleted.data?.length === 0, `B смог удалить запись A или запрос завершился ошибкой: ${table}`)
    await ownSelect(a, table, idA)
  }
  const path = `${userA}/${ids.a.photo}.jpg`
  const upload = await a.storage.from('note-photos').upload(path, new Uint8Array([0xff, 0xd8, 0xff, 0xd9]), { contentType: 'image/jpeg', upsert: false })
  check(!upload.error, 'Не удалось загрузить тестовый фотообъект')
  uploaded = true
  const own = await a.storage.from('note-photos').download(path)
  check(!own.error && own.data, 'Владелец не может прочитать свой фотообъект')
  const foreign = await b.storage.from('note-photos').download(path)
  check(!!foreign.error && [400, 403, 404].includes(Number(foreign.error.statusCode)), 'Чужой фотообъект доступен или причина отказа не подтверждена')
  console.log('PASS: RLS двух аккаунтов, гостевой доступ, приватная фотография и пустая заметка')
} catch (error) {
  console.error('FAIL:', error instanceof Error ? error.message : 'неизвестная ошибка')
  process.exitCode = 1
} finally {
  try {
    if (userA && userB && userA !== userB) {
      for (const [c, item] of [[a, ids.a], [b, ids.b]]) {
        await removeOwn(c, 'notes', item.note)
        if (item.empty) await removeOwn(c, 'notes', item.empty)
        await removeOwn(c, 'counts', item.count)
        await removeOwn(c, 'trips', item.trip)
      }
      if (uploaded) {
        const { error } = await a.storage.from('note-photos').remove([`${userA}/${ids.a.photo}.jpg`])
        check(!error, 'Не удалось удалить тестовый фотообъект')
      }
    }
  } catch { console.error('FAIL: не удалось полностью очистить тестовые записи'); process.exitCode = 1 }
  await Promise.all([a.auth.signOut({ scope: 'local' }), b.auth.signOut({ scope: 'local' })])
}
