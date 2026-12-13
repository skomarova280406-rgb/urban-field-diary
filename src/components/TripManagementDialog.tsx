import { useState } from 'react'
import { Alert, Box, Button, Group, Modal, Stack, Text, TextInput } from '@mantine/core'
import { DatePickerInput } from '@mantine/dates'
import { useApp } from '../state/AppContext'
import { sortedTrips } from '../state/selectors'
import { createTrip, tripHasRecords } from '../lib/trips'
import { tripColor } from '../theme/tripColors'
import { SURFACE_VARIANT } from '../theme/theme'
import type { Trip } from '../types'
import { TripCreateModal } from './TripCreateModal'

export function TripManagementDialog({ onClose }: { onClose: () => void }) {
  const { state: { data }, persist } = useApp()
  const trips = sortedTrips(data)
  const [tripId, setTripId] = useState<string | null>(null)
  const [creating, setCreating] = useState(false)
  const [busy, setBusy] = useState(false)
  const [createError, setCreateError] = useState(false)
  const trip = trips.find(({ id }) => id === tripId)

  if (creating) {
    return (
      <TripCreateModal opened onClose={() => setCreating(false)} onCreate={async (title, date) => {
        setBusy(true)
        setCreateError(false)
        const saved = await persist({ type: 'trip/add', trip: createTrip(title, date) })
        setCreateError(!saved)
        setBusy(false)
      }} />
    )
  }

  return (
    <Modal opened onClose={() => { if (!busy) onClose() }} title="Управление выездами" centered>
      {trip ? (
        <TripEditor key={trip.id} trip={trip} onClose={() => setTripId(null)} busy={busy} setBusy={setBusy} />
      ) : (
        <Stack gap="sm">
          {trips.length > 0 && (
            <Stack component="ul" gap={0} m={0} p={0} style={{ listStyle: 'none' }}>
              {trips.map(({ id, title }) => (
                <Group component="li" key={id} wrap="nowrap" gap="xs" py="xs" style={{ borderBottom: `1px solid ${SURFACE_VARIANT}` }}>
                  <Box w={12} h={12} bg={tripColor(id)} style={{ borderRadius: '50%', flexShrink: 0 }} aria-hidden />
                  <Box style={{ minWidth: 0, flex: 1 }}>
                    <Text fw={650} size="sm" style={{ overflowWrap: 'anywhere' }}>{title}</Text>
                    <Text size="xs" c="dimmed">
                      Заметки: {data.notes.filter((note) => note.tripId === id).length} · Замеры: {data.counts.filter((count) => count.tripId === id).length}
                    </Text>
                  </Box>
                  <Button size="compact-sm" variant="subtle" disabled={busy} onClick={() => setTripId(id)}>
                    Редактировать
                  </Button>
                </Group>
              ))}
            </Stack>
          )}
          {createError && <Alert role="alert" color="danger">Не удалось создать выезд. Попробуйте ещё раз.</Alert>}
          <Group justify="flex-end">
            <Button variant="light" disabled={busy} onClick={() => setCreating(true)}>Создать выезд</Button>
          </Group>
        </Stack>
      )}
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
            <Group gap="xs" justify="flex-end">
              <Button variant="default" disabled={busy} onClick={onClose}>Назад</Button>
              <Button loading={busy} onClick={save}>Сохранить</Button>
            </Group>
          </>
        )}
      </Group>
    </Stack>
  )
}
