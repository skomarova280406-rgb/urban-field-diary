import { Box, Center, Loader } from '@mantine/core'
import { AppProvider, useApp } from './state/AppContext'
import { Dashboard } from './components/Dashboard'
import { CountForm } from './components/CountForm'
import { Login } from './components/Login'
import { NoteForm } from './components/NoteForm'
import { NoteView } from './components/NoteView'
import { CREAM } from './theme/theme'
import { AuthProvider } from './auth/AuthContext'
import { useAuth } from './auth/useAuth'
import { CloudLoadError } from './components/CloudLoadError'

function Screens() {
  const { state, retryLoad } = useApp()
  if (state.loading) return <Center mih="100dvh" bg={CREAM}><Loader color="brown" aria-label="Загрузка облачного дневника" /></Center>
  if (state.loadError) return <CloudLoadError onRetry={retryLoad} />
  return (
    <Box mih="100dvh" style={{ backgroundColor: CREAM }}>
      {state.screen.name === 'login' ? (
        <Login />
      ) : (
        <>
          <Dashboard />
          {state.screen.name === 'counter' && <CountForm />}
          {state.screen.name === 'note-form' && <NoteForm noteId={state.screen.noteId} />}
          {state.screen.name === 'note-view' && <NoteView noteId={state.screen.noteId} />}
        </>
      )}
    </Box>
  )
}

function AuthenticatedApp() {
  const { user, loading, recovery, pendingLink, demo } = useAuth()
  if (loading) return <Center mih="100dvh"><Loader aria-label="Проверка сессии" /></Center>
  if (!demo && (recovery || pendingLink || !user)) return <Login />
  return <AppProvider key={demo ? 'demo' : user?.id}><Screens /></AppProvider>
}

export default function App() {
  return (
    <AuthProvider>
      <AuthenticatedApp />
    </AuthProvider>
  )
}
