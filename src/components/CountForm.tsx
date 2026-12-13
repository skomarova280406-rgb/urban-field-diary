import { useEffect, useReducer, useState } from 'react'
import { Box, Button, Group, Modal, NumberInput, Paper, SegmentedControl, Select, Stack, Text } from '@mantine/core'
import { IconMinus, IconPlus } from '@tabler/icons-react'
import { createId } from '../lib/format'
import { createTrip } from '../lib/trips'
import { useApp } from '../state/AppContext'
import { sortedTrips, tripSelectOptions } from '../state/selectors'
import { DISPLAY_FONT, PRIMARY, SCREEN_TITLE, SURFACE } from '../theme/theme'
import { isShortCount } from '../lib/counts'
import { TripCreateModal } from './TripCreateModal'

const PRESETS = ['5', '10', '15'].map((value) => ({ value, label: `${value} минут` }))
const countButtonStyles = {
  root: { backgroundColor: SURFACE, border: `2px solid ${PRIMARY}`, color: PRIMARY },
}

type Timer =
  | { phase: 'ready' }
  | { phase: 'running'; startedAt: number; elapsed: number; total: number }
  | { phase: 'stopped'; elapsed: number; total: number }

type TimerAction =
  | { type: 'start'; now: number }
  | { type: 'reset' }
  | { type: 'tick' | 'stop'; now: number; limit: number }
  | { type: 'count'; now: number; limit: number; delta: number }

function updateTimer(timer: Timer, action: TimerAction): Timer {
  if (action.type === 'reset') return { phase: 'ready' }
  if (action.type === 'start') {
    return timer.phase === 'ready'
      ? { phase: 'running', startedAt: action.now, elapsed: 0, total: 0 }
      : timer
  }
  if (timer.phase !== 'running') return timer

  const elapsed = Math.min(action.limit, action.now - timer.startedAt)
  if (elapsed >= action.limit || action.type === 'stop') {
    return { phase: 'stopped', elapsed: Math.max(elapsed, 1), total: timer.total }
  }

  const total = action.type === 'count' ? Math.max(0, timer.total + action.delta) : timer.total
  return { ...timer, elapsed, total }
}

export function CountForm() {
  const { state, dispatch, persist } = useApp()
  const trips = sortedTrips(state.data)
  const [tripId, setTripId] = useState<string | null>(
    trips.find(({ id }) => id === state.filters.tripId)?.id ?? trips[0]?.id ?? null,
  )
  const [tripModalOpened, setTripModalOpened] = useState(false)
  const [discardOpened, setDiscardOpened] = useState(false)
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState<string | null>(null)
  const [preset, setPreset] = useState('10')
  const [customMinutes, setCustomMinutes] = useState<number | string>('')
  const minutes = preset === 'custom' ? customMinutes : Number(preset)
  const [timer, update] = useReducer(updateTimer, { phase: 'ready' })
  const enteredLimit = typeof minutes === 'number' ? minutes * 60_000 : 0
  const validDuration = Number.isSafeInteger(enteredLimit) && enteredLimit > 0
  const limit = validDuration ? enteredLimit : 0
  const configuring = timer.phase === 'ready'
  const running = timer.phase === 'running'
  const elapsed = timer.phase === 'ready' ? 0 : timer.elapsed
  const total = timer.phase === 'ready' ? 0 : timer.total
  const remaining = Math.ceil((limit - elapsed) / 1000)
  const time = `${Math.floor(remaining / 60)}:${String(remaining % 60).padStart(2, '0')}`

  useEffect(() => {
    if (!running) return
    const interval = window.setInterval(() => update({ type: 'tick', now: performance.now(), limit }), 200)
    return () => window.clearInterval(interval)
  }, [running, limit])

  function close() {
    dispatch({ type: 'screen/set', screen: { name: 'dashboard' } })
  }

  function requestClose() {
    if (saving) return
    if (configuring) close()
    else setDiscardOpened(true)
  }

  async function addTrip(title: string, date: string) {
    const trip = createTrip(title, date)
    if (await persist({ type: 'trip/add', trip })) setTripId(trip.id)
    else setSaveError('Не удалось сохранить выезд. Попробуйте ещё раз.')
  }

  async function save() {
    if (!tripId || timer.phase !== 'stopped' || saving) return
    setSaving(true)
    setSaveError(null)
    const saved = await persist({
      type: 'count/add',
      count: {
        id: createId(),
        tripId,
        total: timer.total,
        duration: timer.elapsed / 1000,
        createdAt: new Date().toISOString(),
      },
    })
    setSaving(false)
    if (saved) close()
    else setSaveError('Не удалось сохранить замер. Попробуйте ещё раз.')
  }

  return (
    <Modal
      opened
      onClose={requestClose}
      title="Новый замер"
      closeButtonProps={{ 'aria-label': 'Закрыть форму замера' }}
      closeOnEscape={!discardOpened && !tripModalOpened}
      trapFocus={!discardOpened && !tripModalOpened}
      fullScreen
      styles={{
        content: { display: 'flex', flexDirection: 'column', height: '100dvh' },
        header: { flexShrink: 0, width: '100%', maxWidth: 512, marginInline: 'auto', padding: 'var(--mantine-spacing-md)' },
        title: SCREEN_TITLE,
        body: { display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0, padding: 0 },
      }}
    >
      <Box style={{ flex: 1, minHeight: 0, overflowY: 'auto' }} px="md" pb="md">
        <Stack maw={480} mx="auto" gap="md">
          <Group align="flex-end" gap="sm">
            <Select
              label="Выезд"
              placeholder="Выберите выезд"
              data={tripSelectOptions(trips)}
              value={tripId}
              onChange={setTripId}
              allowDeselect={false}
              disabled={!configuring}
              style={{ flex: '1 1 140px', minWidth: 0 }}
            />
            <Button variant="default" disabled={!configuring} onClick={() => setTripModalOpened(true)}>
              + Добавить выезд
            </Button>
          </Group>
          <Stack gap="sm">
            <SegmentedControl
              fullWidth
              aria-label="Длительность замера"
              size="sm"
              value={preset}
              onChange={setPreset}
              disabled={!configuring}
              data={[...PRESETS, { value: 'custom', label: 'Другое' }]}
            />
            {preset === 'custom' && (
              <NumberInput
                label="Длительность в минутах"
                min={1}
                allowNegative={false}
                allowDecimal={false}
                value={customMinutes}
                onChange={setCustomMinutes}
                disabled={!configuring}
                error={customMinutes !== '' && !validDuration ? 'Введите положительное целое число минут' : undefined}
              />
            )}
          </Stack>
          <Paper p={{ base: 'md', xs: 'lg' }} bg="white" radius="lg" withBorder>
            <Stack gap="md">
              <Text role="timer" aria-label="Оставшееся время" ta="center" ff={DISPLAY_FONT}
                fz="clamp(1.5rem, 7vw, 2.5rem)" fw={400} style={{ fontVariantNumeric: 'tabular-nums', overflowWrap: 'anywhere' }}>
                {validDuration ? time : '—:—'}
              </Text>
              <Group justify="space-between" wrap="nowrap" gap="xs">
                <Button variant="outline" styles={countButtonStyles} w={72} h={72} flex="0 0 72px" p={0}
                  disabled={!running || total === 0} aria-label="Убавить одного человека"
                  onClick={() => update({ type: 'count', delta: -1, now: performance.now(), limit })}>
                  <IconMinus size={32} aria-hidden />
                </Button>
                <Stack gap={4} ta="center" ff="var(--mantine-font-family)" style={{ flex: 1, minWidth: 0 }}>
                  <Text size="sm" c="dimmed">Пешеходов</Text>
                  <Text aria-live="polite" ff={DISPLAY_FONT} fz="clamp(1.75rem, 9vw, 3.5rem)" fw={400} lh={1.1}
                    style={{ overflowWrap: 'anywhere', fontVariantNumeric: 'tabular-nums' }}>
                    {total}
                  </Text>
                </Stack>
                <Button variant="outline" styles={countButtonStyles} w={72} h={72} flex="0 0 72px" p={0}
                  disabled={!running} aria-label="Добавить одного человека"
                  onClick={() => update({ type: 'count', delta: 1, now: performance.now(), limit })}>
                  <IconPlus size={32} aria-hidden />
                </Button>
              </Group>
              {timer.phase !== 'stopped' && (
                <Button
                  disabled={!running && (!tripId || !validDuration)}
                  onClick={() => {
                    const now = performance.now()
                    update(running ? { type: 'stop', now, limit } : { type: 'start', now })
                  }}
                >
                  {running ? 'Стоп' : 'Начать замер'}
                </Button>
              )}
              {timer.phase === 'stopped' && (
                <>
                  {isShortCount(elapsed / 1000) && (
                    <Text size="xs" c="dimmed">Короткий замер: оценка за час приблизительна</Text>
                  )}
                  <Button variant="default" disabled={saving} onClick={() => update({ type: 'reset' })}>Сбросить замер</Button>
                </>
              )}
            </Stack>
          </Paper>
        </Stack>
      </Box>
      <Paper radius={0} p="md" style={{ flexShrink: 0 }}>
        {saveError && <Text role="alert" c="danger" maw={480} mx="auto" mb="xs">{saveError}</Text>}
        <Group justify="flex-end" maw={480} mx="auto">
          <Button variant="default" disabled={saving} onClick={requestClose}>Отмена</Button>
          <Button disabled={timer.phase !== 'stopped' || saving} onClick={save}>Сохранить</Button>
        </Group>
      </Paper>
      <TripCreateModal opened={tripModalOpened} onClose={() => setTripModalOpened(false)} onCreate={addTrip} />
      <Modal opened={discardOpened} onClose={() => setDiscardOpened(false)} title="Закрыть замер?" centered size="sm" zIndex={210}>
        <Stack gap="md">
          <Text>Результат замера ещё не сохранён. Если закрыть форму, он будет потерян.</Text>
          <Group justify="flex-end">
            <Button variant="default" onClick={() => setDiscardOpened(false)} data-autofocus>Остаться</Button>
            <Button color="danger" onClick={close}>Закрыть без сохранения</Button>
          </Group>
        </Stack>
      </Modal>
    </Modal>
  )
}
