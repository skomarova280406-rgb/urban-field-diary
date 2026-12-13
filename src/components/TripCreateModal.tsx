import { Button, Group, Modal, Stack, TextInput } from '@mantine/core'
import { DatePickerInput } from '@mantine/dates'
import { useState } from 'react'
import { todayIso } from '../lib/format'
import { characterCount, MAX_TRIP_TITLE, validateTripTitle } from '../lib/inputLimits'

interface TripCreateModalProps {
  opened: boolean
  onClose: () => void
  onCreate: (title: string, date: string) => void
}

export function TripCreateModal({ opened, onClose, onCreate }: TripCreateModalProps) {
  const [title, setTitle] = useState('')
  const [date, setDate] = useState<string | null>(todayIso())
  const [error, setError] = useState<string | null>(null)

  const close = () => {
    setTitle('')
    setDate(todayIso())
    setError(null)
    onClose()
  }

  const submit = () => {
    const validationError = validateTripTitle(title)
    if (validationError) {
      setError(validationError)
      return
    }
    onCreate(title.trim(), date || todayIso())
    close()
  }

  return (
    <Modal opened={opened} onClose={close} title="Новый выезд" centered>
      <Stack>
        <TextInput
          label="Название"
          placeholder="Например: Тверская, суббота"
          value={title}
          onChange={(event) => {
            setTitle(event.currentTarget.value)
            setError(null)
          }}
          description={`${characterCount(title.trim())} / ${MAX_TRIP_TITLE} символов`}
          error={error}
          data-autofocus
          required
        />
        <DatePickerInput
          label="Дата"
          value={date}
          onChange={setDate}
          valueFormat="D MMMM YYYY"
          required
        />
        <Group justify="flex-end" mt="xs">
          <Button variant="default" onClick={close}>
            Отмена
          </Button>
          <Button onClick={submit}>Создать</Button>
        </Group>
      </Stack>
    </Modal>
  )
}
