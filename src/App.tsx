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

function Screens() {
  const { state } = useApp()
  return (
    <Box mih="100dvh" style={{ backgroundColor: CREAM }}>
      {state.screen.name === 'login' ? (
        <Login />
      ) : (
        <>
          {state.loading && <Center pos="absolute" inset={0} style={{ zIndex: 300 }}><Loader color="brown" aria-label="Загрузка облачного дневника" /></Center>}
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
  const { user, loading, recovery, pendingLink } = useAuth()
  if (loading) return <Center mih="100dvh"><Loader aria-label="Проверка сессии" /></Center>
  if (recovery || pendingLink || !user) return <Login />
  return <AppProvider key={user.id}><Screens /></AppProvider>
}

export default function App() {
  return (
    <AuthProvider>
      <AuthenticatedApp />
    </AuthProvider>
  )
}
