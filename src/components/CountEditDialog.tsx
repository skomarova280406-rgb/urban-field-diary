import { useState } from 'react'
import { Alert, Button, Group, Modal, NumberInput, Select, Stack, TextInput } from '@mantine/core'
import type { FlowCount } from '../types'
import { useApp } from '../state/AppContext'
import { sortedTrips, tripSelectOptions } from '../state/selectors'

interface CountEditDialogProps {
  count: FlowCount
  onClose: () => void
}

function localDateTime(iso: string): string {
  const date = new Date(iso)
  return new Date(date.getTime() - date.getTimezoneOffset() * 60_000).toISOString().slice(0, 19)
}

export function CountEditDialog({ count, onClose }: CountEditDialogProps) {
  const { state, persist } = useApp()
  const originalDate = localDateTime(count.createdAt)
  const [tripId, setTripId] = useState<string | null>(count.tripId)
  const [total, setTotal] = useState<number | string>(count.total)
  const [duration, setDuration] = useState<number | string>(count.duration)
  const [date, setDate] = useState(originalDate)
  const [error, setError] = useState<string | null>(null)
  const [pending, setPending] = useState(false)

  async function save() {
    if (pending) return
    const timestamp = new Date(date)
    if (!tripId || typeof total !== 'number' || !Number.isSafeInteger(total) || total < 0 ||
        typeof duration !== 'number' || !Number.isFinite(duration) || duration <= 0 ||
        !Number.isFinite(timestamp.getTime())) {
      setError('Выберите выезд, укажите целое число людей, положительную длительность и дату замера.')
      return
    }
    setPending(true)
    setError(null)
    const saved = await persist({
      type: 'count/update',
      count: { ...count, tripId, total, duration, createdAt: date === originalDate ? count.createdAt : timestamp.toISOString() },
    })
    setPending(false)
    if (saved) onClose()
    else setError('Не удалось сохранить замер. Проверьте, что замер и выезд ещё существуют.')
  }

  return (
    <Modal opened onClose={() => { if (!pending) onClose() }} title="Редактирование замера" centered>
      <Stack gap="md">
        <Select label="Выезд" data={tripSelectOptions(sortedTrips(state.data))} value={tripId} onChange={setTripId} allowDeselect={false} required />
        <NumberInput label="Количество человек" value={total} onChange={setTotal} min={0} allowNegative={false} allowDecimal={false} required />
        <NumberInput label="Длительность в секундах" value={duration} onChange={setDuration} allowNegative={false} required />
        <TextInput label="Дата и время" type="datetime-local" step={1} value={date} onChange={(event) => setDate(event.currentTarget.value)} required />
        {error && <Alert role="alert" color="danger">{error}</Alert>}
        <Group justify="flex-end">
          <Button variant="default" disabled={pending} onClick={onClose}>Отмена</Button>
          <Button loading={pending} onClick={save}>Сохранить</Button>
        </Group>
      </Stack>
    </Modal>
  )
}
