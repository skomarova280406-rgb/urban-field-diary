import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

const sql = readFileSync(new URL('../supabase/migrations/20261213000200_private_note_photos.sql', import.meta.url), 'utf8')

describe('миграция приватных фотографий', () => {
  it('проверяет наличие фото в каталоге владельца перед привязкой к заметке', () => {
    expect(sql).toContain("object.name = new.user_id::text || '/' || new.photo_id::text || '.jpg'")
    expect(sql).toContain('before insert or update of user_id, photo_id on public.notes')
  })

  it('задаёт политики своего каталога и не создаёт триггер удаления на storage.objects', () => {
    for (const operation of ['select', 'insert', 'delete']) {
      expect(sql).toMatch(new RegExp(`on storage\\.objects for ${operation} to authenticated`, 'i'))
    }
    expect(sql).toContain('and not exists (')
    expect(sql).not.toMatch(/before\s+delete\s+on\s+storage\.objects/i)
  })
})
