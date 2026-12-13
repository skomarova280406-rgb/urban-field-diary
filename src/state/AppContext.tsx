import { createContext, useCallback, useContext, useEffect, useMemo, useReducer, type ReactNode } from 'react'
import type { AppData, Filters, FlowCount, Screen, Trip } from '../types'
import { loadData, readData, withDataLock, writeData } from '../lib/storage'
import { deleteEmptyTrip, updateTrip } from '../lib/trips'
import { updateCount } from '../lib/counts'
import { EMPTY_FILTERS } from './selectors'

const USERNAME_KEY = 'fieldnotes.username'

export interface AppState {
  data: AppData
  filters: Filters
  screen: Screen
  username: string | null
  storageNotice: string | null
}

type DataAction =
  | { type: 'trip/add'; trip: Trip }
  | { type: 'trip/update'; tripId: string; title: string; date: string }
  | { type: 'trip/delete'; tripId: string }
  | { type: 'count/add'; count: FlowCount }
  | { type: 'count/update'; count: FlowCount }
  | { type: 'count/delete'; countId: string }

type Action =
  | { type: 'auth/login'; username: string }
  | { type: 'auth/logout' }
  | { type: 'data/set'; data: AppData }
  | { type: 'storage/notice'; message: string | null }
  | { type: 'filters/set'; filters: Partial<Filters> }
  | { type: 'filters/reset' }
  | { type: 'screen/set'; screen: Screen }

function reducer(state: AppState, action: Action): AppState {
  switch (action.type) {
    case 'auth/login':
      return { ...state, username: action.username, screen: { name: 'dashboard' } }
    case 'auth/logout':
      return { ...state, username: null, screen: { name: 'login' } }
    case 'data/set':
      return { ...state, data: action.data }
    case 'storage/notice':
      return { ...state, storageNotice: action.message }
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
  persist: (action: DataAction) => Promise<boolean>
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
      storageNotice: null,
    }
  })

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

  const persist = useCallback(async (action: DataAction) => {
    try {
      await withDataLock(() => {
        let data = readData()
        switch (action.type) {
          case 'trip/add':
            data.trips.push(action.trip)
            break
          case 'trip/update':
            data = updateTrip(data, action.tripId, action.title, action.date)
            break
          case 'trip/delete':
            data = deleteEmptyTrip(data, action.tripId)
            break
          case 'count/add':
            if (!data.trips.some(({ id }) => id === action.count.tripId)) throw new Error('Выезд уже удалён')
            data.counts.push(action.count)
            break
          case 'count/update':
            data = updateCount(data, action.count)
            break
          case 'count/delete':
            data.counts = data.counts.filter(({ id }) => id !== action.countId)
            break
        }
        writeData(data)
        dispatch({ type: 'data/set', data })
      })
      return true
    } catch (error) {
      console.error('Не удалось записать данные дневника', error)
      return false
    }
  }, [])

  const value = useMemo(() => ({ state, dispatch, persist }), [state, persist])
  return <AppContext.Provider value={value}>{children}</AppContext.Provider>
}

export function useApp(): AppContextValue {
  const context = useContext(AppContext)
  if (!context) throw new Error('useApp должен вызываться внутри AppProvider')
  return context
}
