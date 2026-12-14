import { createContext, useCallback, useContext, useEffect, useMemo, useReducer, type ReactNode } from 'react'
import type { AppData, Filters, Screen } from '../types'
import { useAuth } from '../auth/useAuth'
import { emptyCloudData, fetchCloudData, persistCloudAction, type CloudDataAction } from '../lib/cloudDiary'
import { EMPTY_FILTERS } from './selectors'
import { demoAction, readDemo } from '../lib/demo'

export interface AppState {
  data: AppData
  filters: Filters
  screen: Screen
  username: string | null
  storageNotice: string | null
  loading: boolean
  loadError: boolean
}

type Action =
  | { type: 'data/set'; data: AppData }
  | { type: 'data/loading'; loading: boolean }
  | { type: 'data/load-error'; value: boolean }
  | { type: 'storage/notice'; message: string | null }
  | { type: 'filters/set'; filters: Partial<Filters> }
  | { type: 'filters/reset' }
  | { type: 'screen/set'; screen: Screen }

function reducer(state: AppState, action: Action): AppState {
  switch (action.type) {
    case 'data/set':
      return { ...state, data: action.data }
    case 'data/loading':
      return { ...state, loading: action.loading }
    case 'data/load-error':
      return { ...state, loadError: action.value }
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
  persist: (action: CloudDataAction) => Promise<boolean>
  retryLoad: () => void
}

const AppContext = createContext<AppContextValue | null>(null)

export function AppProvider({ children }: { children: ReactNode }) {
  const { user, demo } = useAuth()
  const [state, dispatch] = useReducer(reducer, undefined, (): AppState => {
    return {
      data: emptyCloudData(),
      filters: { ...EMPTY_FILTERS },
      screen: { name: 'dashboard' },
      username: demo ? 'Демонстрация' : user?.email ?? null,
      storageNotice: null,
      loading: true,
      loadError: false,
    }
  })

  const [attempt, retryLoad] = useReducer((value: number) => value + 1, 0)
  useEffect(() => {
    let active = true
    const controller = new AbortController()
    dispatch({ type: 'data/loading', loading: true })
    dispatch({ type: 'data/load-error', value: false })
    void (demo ? Promise.resolve().then(readDemo) : fetchCloudData({ signal: controller.signal })).then((data) => {
      if (active) dispatch({ type: 'data/set', data })
    }).catch(() => {
      if (active) {
        console.error('[cloud] diary: failed')
        dispatch({ type: 'data/load-error', value: true })
      }
    }).finally(() => { if (active) dispatch({ type: 'data/loading', loading: false }) })
    return () => { active = false; controller.abort() }
  }, [user?.id, attempt, demo])

  const persist = useCallback(async (action: CloudDataAction) => {
    try {
      if (!demo && !user) throw new Error('Сессия завершена. Войдите снова.')
      const data = demo ? await demoAction(action) : await persistCloudAction(user!, action, state.data)
      dispatch({ type: 'data/set', data })
      return true
    } catch (error) {
      console.error('Не удалось записать данные дневника', error)
      return false
    }
  }, [user, state.data, demo])

  const value = useMemo(() => ({ state, dispatch, persist, retryLoad }), [state, persist, retryLoad])
  return <AppContext.Provider value={value}>{children}</AppContext.Provider>
}

export function useApp(): AppContextValue {
  const context = useContext(AppContext)
  if (!context) throw new Error('useApp должен вызываться внутри AppProvider')
  return context
}
