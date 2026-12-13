import type { Note } from '../types'

export const MAX_TRIP_TITLE = 100
export const MAX_DESCRIPTION = 2000
export const MAX_TAG_LENGTH = 30
export const MAX_TAGS = 10

export function characterCount(text: string): number {
  return Array.from(text).length
}

export function validateTripTitle(title: string): string | null {
  if (!title.trim()) return 'Введите название выезда'
  if (characterCount(title.trim()) > MAX_TRIP_TITLE) return `Название выезда — не более ${MAX_TRIP_TITLE} символов`
  return null
}

export function validateNoteText(
  description: string,
  tags: readonly string[],
  previous?: Pick<Note, 'description' | 'tags'>,
): string | null {
  if (description !== previous?.description && characterCount(description) > MAX_DESCRIPTION) {
    return `Описание — не более ${MAX_DESCRIPTION} символов`
  }
  const remainingTags = [...(previous?.tags ?? [])]
  const addedTags = tags.filter((tag) => {
    const oldIndex = remainingTags.indexOf(tag)
    if (oldIndex < 0) return true
    remainingTags.splice(oldIndex, 1)
    return false
  })
  if (tags.length > MAX_TAGS && addedTags.length > 0) return `Можно указать не более ${MAX_TAGS} тегов`
  if (addedTags.some((tag) => characterCount(tag) > MAX_TAG_LENGTH)) {
    return `Один тег — не более ${MAX_TAG_LENGTH} символов`
  }
  return null
}
