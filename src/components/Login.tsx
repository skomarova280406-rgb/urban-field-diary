import { useState, type FormEvent } from 'react'
import { Alert, Box, Button, Card, Center, Modal, PasswordInput, Stack, Text, TextInput, Title } from '@mantine/core'
import { useAuth } from '../auth/useAuth'
import { downloadBackup } from '../lib/export'
import { CREAM, DISPLAY_TITLE, SCREEN_TITLE, SURFACE, SURFACE_VARIANT, INK, MUTED } from '../theme/theme'
import { PrivacyPolicy } from './PrivacyPolicy'

type Mode = 'signin' | 'signup' | 'reset' | 'new-password'

export function Login() {
  const auth = useAuth()
  const [mode, setMode] = useState<Mode>(auth.recovery ? 'new-password' : 'signin')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmation, setConfirmation] = useState(false)
  const [notice, setNotice] = useState<string | null>(null)
  const [pending, setPending] = useState(false)
  const [localDataOpen, setLocalDataOpen] = useState(false)
  const [backupError, setBackupError] = useState(false)
  const [privacyOpen, setPrivacyOpen] = useState(false)

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (pending) return
    setPending(true)
    setNotice(null)
    auth.clearError()
    let ok = false
    try {
      if (mode === 'signin') ok = await auth.signIn(email.trim(), password)
      else if (mode === 'signup') {
        const result = await auth.signUp(email.trim(), password)
        if (result === 'confirmation-required') {
          setConfirmation(true)
          setNotice('Проверьте почту и подтвердите адрес, затем войдите в дневник.')
        }
      } else if (mode === 'reset') {
        ok = await auth.requestPasswordReset(email.trim())
        if (ok) setNotice('Если для этого адреса зарегистрирован аккаунт, на почту отправлена ссылка для восстановления.')
      } else {
        ok = await auth.updatePassword(password)
        if (ok) {
          setMode('signin')
          setPassword('')
          setNotice('Пароль изменён. Войдите с новым паролем.')
        }
      }
    } finally { setPending(false) }
  }

  async function verify() {
    setPending(true)
    setNotice(null)
    if (await auth.verifyPendingLink()) {
      setNotice(auth.pendingLink?.type === 'recovery'
        ? 'Ссылка подтверждена. Укажите новый пароль.'
        : 'Email подтверждён. Теперь можно войти.')
      if (auth.pendingLink?.type === 'recovery') setMode('new-password')
    }
    setPending(false)
  }

  const heading = auth.pendingLink
    ? auth.pendingLink.type === 'email' ? 'Подтверждение email' : 'Восстановление пароля'
    : mode === 'signup' ? 'Создать аккаунт'
      : mode === 'reset' ? 'Восстановить пароль'
        : mode === 'new-password' ? 'Новый пароль' : 'Вход в дневник'

  return (
    <Center component="main" mih="100dvh" w="100%" p="md" bg={CREAM} c={INK}>
      <Stack w="100%" maw={410} gap="xs">
      <Card w="100%" maw={410} p={{ base: 'md', sm: 'lg' }} bg={SURFACE} radius="lg" withBorder style={{ borderColor: SURFACE_VARIANT }}>
        <Title order={1} mb="xs" style={{ ...DISPLAY_TITLE, ...SCREEN_TITLE, fontSize: 'clamp(1.5rem, 5vw, 2rem)', color: INK }}>
          {heading}
        </Title>
        <Text size="sm" c={MUTED} mb="md">Полевой дневник · Архив городских наблюдений</Text>

        {!auth.configured && <Alert color="yellow" mb="md">Добавьте Project URL и publishable key в локальный файл `.env.local`, затем перезапустите Vite.</Alert>}
        {auth.pendingLink ? (
          <Stack gap="sm">
            <Text size="sm">Ссылка получена. Подтвердите её в приложении, чтобы продолжить.</Text>
            {auth.error && <Alert role="alert" color="red">{auth.error}</Alert>}
            <Button disabled={!auth.configured} loading={pending} onClick={() => void verify()}>
              {auth.pendingLink.type === 'email' ? 'Подтвердить email' : 'Проверить ссылку'}
            </Button>
            <Button variant="subtle" onClick={auth.dismissPendingLink}>Вернуться ко входу</Button>
          </Stack>
        ) : confirmation ? (
          <Stack gap="sm">
            {notice && <Alert color="green">{notice}</Alert>}
            <Button onClick={() => { setConfirmation(false); setMode('signin'); setNotice(null) }}>Ко входу</Button>
          </Stack>
        ) : (
          <Box component="form" onSubmit={(event) => void submit(event)}>
            <Stack gap="sm">
              {mode === 'signup' && <Text size="xs" c="dimmed">При регистрации обрабатываются данные аккаунта и дневника. Ознакомьтесь с политикой конфиденциальности.</Text>}
              {mode !== 'new-password' && (
                <TextInput label="Email" type="email" autoComplete="email" required value={email} onChange={(event) => setEmail(event.currentTarget.value)} />
              )}
              {mode !== 'reset' && (
                <PasswordInput
                  label={mode === 'new-password' ? 'Новый пароль' : 'Пароль'}
                  autoComplete={mode === 'new-password' ? 'new-password' : mode === 'signup' ? 'new-password' : 'current-password'}
                  minLength={8} required value={password} onChange={(event) => setPassword(event.currentTarget.value)}
                  description={mode === 'signup' || mode === 'new-password' ? 'Не менее 8 символов' : undefined}
                />
              )}
              {auth.error && <Alert role="alert" color="red">{auth.error}</Alert>}
              {notice && !confirmation && <Alert color="green">{notice}</Alert>}
              <Button type="submit" loading={pending} disabled={!auth.configured}>
                {mode === 'signup' ? 'Зарегистрироваться' : mode === 'reset' ? 'Отправить ссылку' : mode === 'new-password' ? 'Сохранить пароль' : 'Войти'}
              </Button>
              {mode === 'signin' && <Button variant="subtle" onClick={() => { setMode('reset'); auth.clearError(); setNotice(null) }}>Забыли пароль?</Button>}
              {(mode === 'signin' || mode === 'signup') && (
                <Button variant="default" onClick={() => { setMode(mode === 'signin' ? 'signup' : 'signin'); auth.clearError(); setNotice(null) }}>
                  {mode === 'signin' ? 'Создать аккаунт' : 'Уже есть аккаунт? Войти'}
                </Button>
              )}
              {(mode === 'reset' || mode === 'new-password') && <Button variant="subtle" onClick={() => { setMode('signin'); auth.clearError(); setNotice(null) }}>Ко входу</Button>}
            </Stack>
          </Box>
        )}

      </Card>
      <Button variant="light" onClick={auth.enterDemo}>Попробовать тестовый аккаунт</Button>
      <Button variant="subtle" size="xs" color="forest" onClick={() => setLocalDataOpen(true)}>Локальные данные</Button>
      <Button variant="subtle" size="xs" color="forest" onClick={() => setPrivacyOpen(true)}>Политика конфиденциальности</Button>
      </Stack>
      <PrivacyPolicy opened={privacyOpen} onClose={() => setPrivacyOpen(false)} />
      <Modal opened={localDataOpen} onClose={() => setLocalDataOpen(false)} title="Локальные данные" centered>
        <Stack>
          <Text size="sm">Скачайте резервную копию прежних записей и фотографий из этого браузера.</Text>
          {backupError && <Alert role="alert" color="red">Не удалось скачать резервную копию. Попробуйте ещё раз.</Alert>}
          <Button onClick={() => { setBackupError(false); void downloadBackup(null).catch(() => setBackupError(true)) }}>Скачать резервную копию</Button>
        </Stack>
      </Modal>
    </Center>
  )
}
