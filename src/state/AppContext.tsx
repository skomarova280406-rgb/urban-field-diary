import { createContext, useCallback, useContext, useEffect, useMemo, useReducer, type ReactNode } from 'react'
import type { AppData, Filters, FlowCount, Note, Screen, Trip } from '../types'
import { loadData, saveData } from '../lib/storage'
import { EMPTY_FILTERS } from './selectors'

const USERNAME_KEY = 'fieldnotes.username'

export interface AppState {
  data: AppData
  filters: Filters
  screen: Screen
  username: string | null
}

type Action =
  | { type: 'auth/login'; username: string }
  | { type: 'auth/logout' }
  | { type: 'trip/add'; trip: Trip }
  | { type: 'count/add'; count: FlowCount }
  | { type: 'count/delete'; countId: string }
  | { type: 'note/save'; note: Note }
  | { type: 'note/delete'; noteId: string }
  | { type: 'filters/set'; filters: Partial<Filters> }
  | { type: 'filters/reset' }
  | { type: 'screen/set'; screen: Screen }

function reducer(state: AppState, action: Action): AppState {
  switch (action.type) {
    case 'auth/login':
      return { ...state, username: action.username, screen: { name: 'dashboard' } }
    case 'auth/logout':
      return { ...state, username: null, screen: { name: 'login' } }
    case 'trip/add':
      return { ...state, data: { ...state.data, trips: [...state.data.trips, action.trip] } }
    case 'count/add':
      return {
        ...state,
        data: { ...state.data, counts: [...state.data.counts, action.count] },
        screen: { name: 'dashboard' },
      }
    case 'note/save': {
      const exists = state.data.notes.some((note) => note.id === action.note.id)
      const notes = exists
        ? state.data.notes.map((note) => (note.id === action.note.id ? action.note : note))
        : [...state.data.notes, action.note]
      return { ...state, data: { ...state.data, notes } }
    }
    case 'count/delete':
      return { ...state, data: { ...state.data, counts: state.data.counts.filter(({ id }) => id !== action.countId) } }
    case 'note/delete': {
      // само фото из IndexedDB удаляет вызывающий код (редьюсер остаётся чистым)
      const notes = state.data.notes.filter((item) => item.id !== action.noteId)
      return { ...state, data: { ...state.data, notes } }
    }
    case 'filters/set':
      return { ...state, filters: { ...state.filters, ...action.filters } }
    case 'filters/reset':
      return { ...state, filters: { ...EMPTY_FILTERS } }
    case 'screen/set':
      return state.username && action.screen.name !== 'login' ? { ...state, screen: action.screen } : state
    default:
      return state
  }
}

interface AppContextValue {
  state: AppState
  dispatch: React.Dispatch<Action>
  deleteCount: (countId: string) => boolean
}

const AppContext = createContext<AppContextValue | null>(null)

function loadUsername(): string | null {
  try {
    return localStorage.getItem(USERNAME_KEY)?.trim() || null
  } catch (error) {
    console.error('Не удалось прочитать имя пользователя', error)
    return null
  }
}

export function AppProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(reducer, undefined, (): AppState => {
    const username = loadUsername()
    return {
      data: loadData(),
      filters: { ...EMPTY_FILTERS },
      screen: { name: username ? 'dashboard' : 'login' },
      username,
    }
  })

  useEffect(() => {
    saveData(state.data)
  }, [state.data])

  useEffect(() => {
    try {
      if (state.username === null) {
        localStorage.removeItem(USERNAME_KEY)
      } else {
        localStorage.setItem(USERNAME_KEY, state.username)
      }
    } catch (error) {
      console.error('Не удалось обновить имя пользователя в localStorage', error)
    }
  }, [state.username])

  const deleteCount = useCallback((countId: string) => {
    const action = { type: 'count/delete', countId } as const
    if (!saveData(reducer(state, action).data)) return false
    dispatch(action)
    return true
  }, [state])

  const value = useMemo(() => ({ state, dispatch, deleteCount }), [state, deleteCount])
  return <AppContext.Provider value={value}>{children}</AppContext.Provider>
}

export function useApp(): AppContextValue {
  const context = useContext(AppContext)
  if (!context) throw new Error('useApp должен вызываться внутри AppProvider')
  return context
}
