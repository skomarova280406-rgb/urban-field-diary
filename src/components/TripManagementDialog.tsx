import { useState } from 'react'
import { Alert, Button, Group, Modal, Select, Stack, Text, TextInput } from '@mantine/core'
import { DatePickerInput } from '@mantine/dates'
import { useApp } from '../state/AppContext'
import { sortedTrips, tripSelectOptions } from '../state/selectors'
import { tripHasRecords } from '../lib/trips'
import type { Trip } from '../types'

export function TripManagementDialog({ onClose }: { onClose: () => void }) {
  const { state } = useApp()
  const trips = sortedTrips(state.data)
  const [tripId, setTripId] = useState<string | null>(state.filters.tripId === 'all' ? trips[0]?.id ?? null : state.filters.tripId)
  const [busy, setBusy] = useState(false)
  const trip = trips.find(({ id }) => id === tripId)

  return (
    <Modal opened onClose={() => { if (!busy) onClose() }} title="Управление выездами" centered>
      <Stack gap="md">
        <Select label="Выберите выезд" data={tripSelectOptions(trips)} value={tripId ?? null}
          onChange={setTripId} allowDeselect={false} disabled={busy} />
        {trip && <TripEditor key={trip.id} trip={trip} onClose={onClose} busy={busy} setBusy={setBusy} />}
      </Stack>
    </Modal>
  )
}

function TripEditor({ trip, onClose, busy, setBusy }: {
  trip: Trip
  onClose: () => void
  busy: boolean
  setBusy: (busy: boolean) => void
}) {
  const { state, dispatch, persist } = useApp()
  const [title, setTitle] = useState(trip.title)
  const [date, setDate] = useState<string | null>(trip.date)
  const [confirming, setConfirming] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const linked = tripHasRecords(state.data, trip.id)

  async function save() {
    if (busy) return
    if (!title.trim() || !date) {
      setError('Укажите название и дату выезда.')
      return
    }
    setBusy(true)
    const saved = await persist({ type: 'trip/update', tripId: trip.id, title, date })
    setBusy(false)
    if (saved) onClose()
    else setError('Не удалось сохранить выезд. Проверьте, что он ещё существует.')
  }

  async function remove() {
    if (busy || linked) return
    setBusy(true)
    const deleted = await persist({ type: 'trip/delete', tripId: trip.id })
    setBusy(false)
    if (!deleted) {
      setConfirming(false)
      setError('Не удалось удалить выезд. Если в нём появились заметки или замеры, удаление недоступно.')
      return
    }
    if (state.filters.tripId === trip.id) {
      dispatch({ type: 'filters/set', filters: { tripId: 'all' } })
    }
    onClose()
  }

  return (
    <Stack gap="md">
      {confirming ? (
        <Text style={{ overflowWrap: 'anywhere' }}>Удалить пустой выезд «{trip.title}»?</Text>
      ) : (
        <>
          <TextInput label="Название" value={title} onChange={(event) => setTitle(event.currentTarget.value)} required disabled={busy} />
          <DatePickerInput label="Дата" value={date} onChange={setDate} valueFormat="D MMMM YYYY" required disabled={busy} />
          {linked && <Text size="sm" c="dimmed">В выезде есть заметки или замеры. Удалить можно только пустой выезд.</Text>}
        </>
      )}
      {error && <Alert role="alert" color="danger">{error}</Alert>}
      <Group justify="space-between" gap="xs">
        {confirming ? (
          <>
            <Button disabled={busy} variant="default" onClick={() => setConfirming(false)}>Отмена</Button>
            <Button loading={busy} color="danger" onClick={remove}>Удалить выезд</Button>
          </>
        ) : (
          <>
            <Button disabled={linked || busy} color="danger" variant="subtle" onClick={() => { setError(null); setConfirming(true) }}>Удалить</Button>
            <Button loading={busy} onClick={save}>Сохранить</Button>
          </>
        )}
      </Group>
    </Stack>
  )
}
