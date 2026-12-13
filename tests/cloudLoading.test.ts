import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { MantineProvider } from '@mantine/core'
import { CloudLoadError } from '../src/components/CloudLoadError'

const requests = vi.hoisted(() => ({
  trips: { data: [], error: null } as { data: unknown[] | null; error: unknown },
  notes: { data: [], error: null } as { data: unknown[] | null; error: unknown },
  counts: { data: [], error: null } as { data: unknown[] | null; error: unknown },
  pending: false,
}))

vi.mock('../src/lib/supabase', () => ({
  supabase: {
    from: (name: 'trips' | 'notes' | 'counts') => ({
      select: () => ({ order: () => name === 'counts' && requests.pending
        ? new Promise(() => {})
        : Promise.resolve(requests[name]) }),
    }),
  },
}))

import { fetchCloudData } from '../src/lib/cloudDiary'

describe('загрузка облачного дневника', () => {
  beforeEach(() => {
    requests.trips = { data: [], error: null }
    requests.notes = { data: [], error: null }
    requests.counts = { data: [], error: null }
    requests.pending = false
  })

  it('сообщает об ошибке раздела, не дожидаясь зависшего запроса другого раздела', async () => {
    requests.notes = { data: null, error: { message: 'private server response' } }
    requests.pending = true
    await expect(fetchCloudData()).rejects.toThrow('Не удалось загрузить раздел notes')
    requests.notes = { data: [], error: null }
    requests.pending = false
    await expect(fetchCloudData()).resolves.toMatchObject({ trips: [], notes: [], counts: [] })
  })

  it('показывает сообщение об ошибке и кнопку повтора без индикатора загрузки', () => {
    const markup = renderToStaticMarkup(createElement(MantineProvider, null,
      createElement(CloudLoadError, { onRetry: () => undefined })))
    expect(markup).toContain('Не удалось загрузить облачный дневник')
    expect(markup).toContain('Повторить попытку')
    expect(markup).not.toContain('Загрузка облачного дневника')
  })
})
