import { describe, expect, it } from 'vitest'
import { MAX_DESCRIPTION, MAX_TAG_LENGTH, MAX_TAGS, MAX_TRIP_TITLE, validateNoteText, validateTripTitle } from '../src/lib/inputLimits'

describe('Ограничения текстовых полей', () => {
  it('проверяет название выезда после удаления пробелов по краям', () => {
    expect(validateTripTitle('   ')).toBe('Введите название выезда')
    expect(validateTripTitle(` ${'Я'.repeat(MAX_TRIP_TITLE)} `)).toBeNull()
    expect(validateTripTitle('Я'.repeat(MAX_TRIP_TITLE + 1))).toContain('100 символов')
  })

  it('принимает значения на границах и отклоняет новые слишком длинные тексты или лишние теги', () => {
    const tags = Array.from({ length: MAX_TAGS }, (_, index) => String(index).repeat(MAX_TAG_LENGTH))
    expect(validateNoteText('🙂'.repeat(MAX_DESCRIPTION), tags)).toBeNull()
    expect(validateNoteText('я'.repeat(MAX_DESCRIPTION + 1), [])).toContain('2000 символов')
    expect(validateNoteText('', ['я'.repeat(MAX_TAG_LENGTH + 1)])).toContain('30 символов')
    expect(validateNoteText('', [...tags, 'лишний'])).toContain('10 тегов')
  })

  it('позволяет сохранить правку со старыми длинными полями и постепенно сократить лишние теги', () => {
    const previous = {
      description: 'я'.repeat(MAX_DESCRIPTION + 5),
      tags: ['д'.repeat(MAX_TAG_LENGTH + 1), ...Array.from({ length: MAX_TAGS + 1 }, (_, index) => String(index))],
    }
    expect(validateNoteText(previous.description, previous.tags, previous)).toBeNull()
    expect(validateNoteText('Короткое описание', previous.tags.slice(0, -1), previous)).toBeNull()
    expect(validateNoteText(previous.description + '!', previous.tags, previous)).toContain('2000 символов')
    expect(validateNoteText(previous.description, [...previous.tags.slice(0, -1), 'новый'], previous)).toContain('10 тегов')
    expect(validateNoteText(previous.description, [previous.tags[0], 'я'.repeat(MAX_TAG_LENGTH + 1)], previous)).toContain('30 символов')
  })
})
