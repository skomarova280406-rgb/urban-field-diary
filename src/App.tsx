import { Box } from '@mantine/core'
import { AppProvider, useApp } from './state/AppContext'
import { Dashboard } from './components/Dashboard'
import { CountForm } from './components/CountForm'
import { Login } from './components/Login'
import { NoteForm } from './components/NoteForm'
import { NoteView } from './components/NoteView'
import { CREAM } from './theme/theme'

function Screens() {
  const { state } = useApp()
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

export default function App() {
  return (
    <AppProvider>
      <Screens />
    </AppProvider>
  )
}
