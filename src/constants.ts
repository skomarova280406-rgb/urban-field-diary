import type { SourceId, TopicId } from './types'

export const TOPICS: { value: TopicId; label: string }[] = [
  { value: 'flows', label: 'Пешеходные потоки' },
  { value: 'sidewalks', label: 'Тротуары и покрытие' },
  { value: 'greenery', label: 'Озеленение' },
  { value: 'improvement', label: 'Благоустройство' },
  { value: 'attractions', label: 'Точки притяжения' },
  { value: 'safety', label: 'Безопасность и конфликты' },
  { value: 'accessibility', label: 'Доступность среды' },
  { value: 'other', label: 'Другое' },
]

export const SOURCES: { value: SourceId; label: string }[] = [
  { value: 'personal', label: 'Личное наблюдение' },
  { value: 'interview', label: 'Интервью' },
  { value: 'archive', label: 'Архивный документ' },
  { value: 'press', label: 'Пресса' },
  { value: 'social', label: 'Соцсети' },
]

/** Москва, центр — стартовая точка карты, пока нет геопозиции. */
export const DEFAULT_CENTER = { lat: 55.7558, lng: 37.6173 }
export const DEFAULT_ZOOM = 16

/** Сжатие фото: длинная сторона и качество JPEG. */
export const PHOTO_MAX_SIZE = 1200
export const PHOTO_QUALITY = 0.75

/** Высота карты в форме и в просмотре заметки (DESIGN.md: 250 px). */
export const MAP_HEIGHT = 250

export function topicLabel(value: string): string {
  return TOPICS.find((item) => item.value === value)?.label ?? 'Другое'
}

/** Для темы «Другое» показываем введённый пользователем текст. */
export function noteTopicLabel(topic: string, custom?: string | null): string {
  const customTopic = custom?.trim()
  if (topic === 'other' && customTopic) return customTopic
  return topicLabel(topic)
}

export function sourceLabel(value: string): string {
  return SOURCES.find((item) => item.value === value)?.label ?? 'Личное наблюдение'
}
