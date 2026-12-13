import { useState, type FormEvent } from 'react'
import { Box, Button, Card, Center, Stack, Text, TextInput, Title } from '@mantine/core'
import { SCREEN_TITLE } from '../theme/theme'
import { useApp } from '../state/AppContext'

export function Login() {
  const { dispatch } = useApp()
  const [name, setName] = useState('')
  const [nameError, setNameError] = useState(false)

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const username = name.trim()
    if (!username) {
      setNameError(true)
      return
    }
    dispatch({ type: 'auth/login', username })
  }

  return (
    <Center component="main" mih="100dvh" p="md">
      <Card w="100%" maw={360} p={{ base: 'md', sm: 'lg' }} withBorder>
        <Title order={1} mb="sm" style={{ ...SCREEN_TITLE, fontSize: 'clamp(1.35rem, 4vw, 1.75rem)' }}>
          Вход в полевой дневник
        </Title>
        <Box component="form" onSubmit={handleSubmit}>
          <Stack gap="sm">
            <Text size="sm" c="dimmed">
              Учебный режим. Записи хранятся в этом браузере и доступны всем, кто использует его профиль. Не вводите личные данные
            </Text>
            <TextInput
              label="Имя"
              autoComplete="username"
              value={name}
              error={nameError ? 'Введите имя' : undefined}
              onChange={(event) => {
                setName(event.currentTarget.value)
                setNameError(false)
              }}
            />
            <Button type="submit" fullWidth>
              Войти
            </Button>
          </Stack>
        </Box>
      </Card>
    </Center>
  )
}
