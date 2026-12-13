import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { emptyData, loadData, saveData, STORAGE_KEY } from '../src/lib/storage'
import { EMPTY_FILTERS, visibleNotes } from '../src/state/selectors'
import type { Note } from '../src/types'

const note: Note = {
  id: 'note-1',
  tripId: 'trip-1',
  photoId: 'photo-1',
  lat: 55.75,
  lng: 37.5,
  topic: 'sidewalks',
  topicCustom: null,
  source: 'personal',
  tags: ['доступность'],
  description: 'Широкий тротуар у остановки',
  createdAt: '2026-11-10T10:00:00.000Z',
  updatedAt: null,
}

describe('Хранение заметок', () => {
  let records: Map<string, string>

  beforeEach(() => {
    records = new Map()
    vi.stubGlobal('localStorage', {
      getItem: (key: string) => records.get(key) ?? null,
      setItem: (key: string, value: string) => { records.set(key, value) },
    })
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('сохраняет и читает заметку вместе с её выездом', () => {
    const data = {
      ...emptyData(),
      trips: [{
        id: note.tripId,
        title: 'Обследование квартала',
        date: '2026-11-10',
        createdAt: note.createdAt,
      }],
      notes: [note],
    }

    expect(saveData(data)).toBe(true)
    expect(records.get('fieldnotes.v1')).toBe(JSON.stringify(data))
    expect(loadData()).toEqual(data)
  })

  it('пропускает сохранённую заметку без обязательного идентификатора', () => {
    records.set(STORAGE_KEY, JSON.stringify({
      ...emptyData(),
      notes: [{ ...note, id: undefined }, note],
    }))

    expect(loadData().notes).toEqual([note])
  })
})

describe('Фильтрация заметок', () => {
  it('оставляет заметки, совпадающие по выезду, тематике и источнику одновременно', () => {
    const data: ReturnType<typeof emptyData> = {
      ...emptyData(),
      notes: [
        note,
        { ...note, id: 'another-trip', tripId: 'trip-2' },
        { ...note, id: 'another-topic', topic: 'greenery' },
        { ...note, id: 'another-source', source: 'interview' },
      ],
    }

    expect(visibleNotes(data, {
      tripId: note.tripId,
      topic: note.topic,
      source: note.source,
    })).toEqual([note])
  })

  it('с фильтрами «Все» возвращает заметки от новых к старым', () => {
    const newerNote = {
      ...note,
      id: 'note-2',
      tripId: 'trip-2',
      createdAt: '2026-11-11T10:00:00.000Z',
    }
    const data = { ...emptyData(), notes: [note, newerNote] }

    expect(visibleNotes(data, EMPTY_FILTERS)).toEqual([newerNote, note])
  })
})
