export type TopicId =
  | 'flows'
  | 'sidewalks'
  | 'greenery'
  | 'improvement'
  | 'attractions'
  | 'safety'
  | 'accessibility'
  | 'other'

export type SourceId = 'personal' | 'interview' | 'archive' | 'press' | 'social'

export interface Trip {
  id: string
  title: string
  /** ISO date, YYYY-MM-DD */
  date: string
  createdAt: string
}

export interface Note {
  id: string
  tripId: string
  photoId: string | null
  lat: number | null
  lng: number | null
  topic: TopicId
  /** Своя тематика, заполняется только когда topic === 'other'. */
  topicCustom: string | null
  source: SourceId
  tags: string[]
  description: string
  createdAt: string
  updatedAt: string | null
}

export interface FlowCount {
  id: string
  tripId: string
  total: number
  /** Фактическая длительность в секундах. */
  duration: number
  createdAt: string
}

export interface AppData {
  schemaVersion: 2
  trips: Trip[]
  notes: Note[]
  counts: FlowCount[]
}

export interface Filters {
  /** 'all' или id выезда */
  tripId: string
  /** 'all' или TopicId */
  topic: string
  /** 'all' или SourceId */
  source: string
}

export type Screen =
  | { name: 'login' }
  | { name: 'dashboard' }
  | { name: 'counter' }
  | { name: 'note-form'; noteId?: string }
  | { name: 'note-view'; noteId: string }

export interface LatLng {
  lat: number
  lng: number
}
