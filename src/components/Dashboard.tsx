import { useMemo, useRef, useState } from 'react'
import {
  ActionIcon,
  Box,
  Button,
  Container,
  Grid,
  Group,
  Menu,
  Modal,
  Paper,
  Select,
  SimpleGrid,
  Stack,
  Tabs,
  Text,
  ThemeIcon,
  Title,
} from '@mantine/core'
import { IconMapPin, IconNotes, IconPlus, IconStopwatch } from '@tabler/icons-react'
import { useApp } from '../state/AppContext'
import { sortedTrips, tripTitle, visibleNotes } from '../state/selectors'
import { SOURCES, TOPICS } from '../constants'
import type { Note } from '../types'
import { createTrip } from '../lib/trips'
import { downloadBackup, downloadGeoJson } from '../lib/export'
import { tripColor } from '../theme/tripColors'
import { MUTED, PRIMARY, SURFACE, SURFACE_VARIANT } from '../theme/theme'
import { useDeleteNote } from '../hooks/useDeleteNote'
import { NoteCard } from './NoteCard'
import { CountsPanel } from './CountsPanel'
import { TripCreateModal } from './TripCreateModal'

const createButtonSize = 56
const safeAreaInline = {
  paddingLeft: 'max(var(--mantine-spacing-md), env(safe-area-inset-left, 0px))',
  paddingRight: 'max(var(--mantine-spacing-md), env(safe-area-inset-right, 0px))',
}

export function Dashboard() {
  const { state, dispatch } = useApp()
  const [tab, setTab] = useState<string | null>('notes')
  const [exportFormat, setExportFormat] = useState<'json' | 'geojson' | null>(null)
  const [exportPending, setExportPending] = useState(false)
  const [exportError, setExportError] = useState<string | null>(null)
  const contentRef = useRef<HTMLElement>(null)

  function changeTab(nextTab: string | null) {
    if (!nextTab || nextTab === tab) return
    contentRef.current?.scrollTo({ top: 0 })
    setTab(nextTab)
  }

  async function confirmExport() {
    if (!exportFormat || exportPending) return
    const format = exportFormat
    setExportFormat(null)
    setExportError(null)
    setExportPending(true)
    try {
      if (format === 'json') await downloadBackup(state.username)
      else downloadGeoJson(state.data, visibleNotes(state.data, state.filters))
    } catch (error) {
      console.error('Не удалось экспортировать данные дневника', error)
      setExportError(format === 'json' ? 'Не удалось скачать JSON-бэкап. Попробуйте ещё раз.' : 'Не удалось скачать GeoJSON. Попробуйте ещё раз.')
    } finally {
      setExportPending(false)
    }
  }

  return (
    <Tabs
      value={tab}
      onChange={changeTab}
      keepMounted={false}
      variant="pills"
      h="100dvh"
      style={{ display: 'flex', flexDirection: 'column' }}
    >
      <Box pos="relative" style={{ flex: 1, minHeight: 0 }}>
        <Box component="main" ref={contentRef} h="100%" style={{ overflowY: 'auto' }}>
          <Container size={1120} style={safeAreaInline} pb={`calc(${createButtonSize}px + 2 * var(--mantine-spacing-md))`}>
            <Box pt="calc(var(--mantine-spacing-xl) + env(safe-area-inset-top, 0px))" pb="md">
              <Group justify="space-between" gap="sm">
                <Box>
                  <Title order={1}>Полевой дневник</Title>
                  <Text fz="0.75rem" fw={500} c="dimmed" mt={4}>
                    Наблюдения урбаниста на выезде
                  </Text>
                </Box>
                <Group gap="xs">
                  <Menu position="bottom-end" shadow="none">
                    <Menu.Target>
                      <Button variant="default" size="sm" loading={exportPending}>Экспорт</Button>
                    </Menu.Target>
                    <Menu.Dropdown>
                      <Menu.Item onClick={() => setExportFormat('geojson')}>
                        Скачать GeoJSON
                      </Menu.Item>
                      <Menu.Item onClick={() => setExportFormat('json')}>Скачать JSON-бэкап</Menu.Item>
                    </Menu.Dropdown>
                  </Menu>
                  <Button variant="default" size="sm" onClick={() => dispatch({ type: 'auth/logout' })}>
                    Выйти
                  </Button>
                </Group>
              </Group>
              {exportError && <Text role="alert" c="danger" mt="sm">{exportError}</Text>}
              {state.storageNotice && <Text role="alert" c="danger" mt="sm">{state.storageNotice}</Text>}
            </Box>
            <Tabs.Panel value="notes"><NotesPanel /></Tabs.Panel>
            <Tabs.Panel value="counts"><CountsPanel /></Tabs.Panel>
          </Container>
        </Box>
        <Box pos="absolute" bottom="var(--mantine-spacing-md)"
          right="max(var(--mantine-spacing-md), env(safe-area-inset-right, 0px))" style={{ zIndex: 110 }}>
          <ActionIcon
            size={createButtonSize}
            radius="xl"
            aria-label={tab === 'counts' ? 'Новый замер' : 'Новая заметка'}
            onClick={() => dispatch({
              type: 'screen/set',
              screen: { name: tab === 'counts' ? 'counter' : 'note-form' },
            })}
            style={{ boxShadow: '0 10px 24px rgba(27, 27, 27, 0.28), 0 2px 6px rgba(27, 27, 27, 0.18)' }}
          >
            <IconPlus size={26} aria-hidden />
          </ActionIcon>
        </Box>
      </Box>

      <Paper component="nav" aria-label="Навигация дневника" radius={0} bg={SURFACE} pt="xs"
        pb="calc(var(--mantine-spacing-xs) + env(safe-area-inset-bottom, 0px))"
        style={{ flexShrink: 0, borderTop: `1px solid ${SURFACE_VARIANT}` }}>
        <Container size={640} style={safeAreaInline}>
          <Tabs.List aria-label="Разделы дневника" style={{ flexWrap: 'nowrap', gap: 'var(--mantine-spacing-xs)' }}>
            <Tabs.Tab value="notes" mih={48} px="xs" style={{ flex: '1 1 0', minWidth: 0 }}
              c={tab === 'notes' ? SURFACE : MUTED} fw={700} leftSection={<IconNotes size={18} aria-hidden />}>
              Заметки
            </Tabs.Tab>
            <Tabs.Tab value="counts" mih={48} px="xs" style={{ flex: '1 1 0', minWidth: 0 }}
              c={tab === 'counts' ? SURFACE : MUTED} fw={700} leftSection={<IconStopwatch size={18} aria-hidden />}>
              Замеры
            </Tabs.Tab>
          </Tabs.List>
        </Container>
      </Paper>
      <Modal
        opened={exportFormat !== null}
        onClose={() => setExportFormat(null)}
        title={exportFormat === 'json' ? 'Экспорт JSON-бэкапа' : 'Экспорт GeoJSON'}
        centered
        size="sm"
      >
        <Stack gap="md">
          <Text size="sm">
            {exportFormat === 'json'
              ? 'Резервная копия может содержать заметки, фотографии, имя пользователя и другие данные дневника.'
              : 'Файл может содержать точные координаты наблюдений из текущей выборки.'}
          </Text>
          <Group justify="flex-end">
            <Button variant="default" data-autofocus onClick={() => setExportFormat(null)}>Отмена</Button>
            <Button onClick={confirmExport}>Экспортировать</Button>
          </Group>
        </Stack>
      </Modal>
    </Tabs>
  )
}

function NotesPanel() {
  const { state, dispatch, persist } = useApp()
  const { data, filters } = state
  const [tripModalOpened, setTripModalOpened] = useState(false)
  const [noteToDelete, setNoteToDelete] = useState<Note | null>(null)
  const removeNote = useDeleteNote()

  const notes = useMemo(() => visibleNotes(data, filters), [data, filters])
  const trips = useMemo(() => sortedTrips(data), [data])

  const tripOptions = useMemo(
    () => [
      { value: 'all', label: 'Все выезды' },
      ...trips.map((trip) => ({ value: trip.id, label: trip.title })),
    ],
    [trips],
  )

  const topicOptions = useMemo(
    () => [
      { value: 'all', label: 'Все тематики' },
      ...TOPICS.map((topic) => ({ value: topic.value, label: topic.label })),
    ],
    [],
  )

  const sourceOptions = useMemo(
    () => [
      { value: 'all', label: 'Все источники' },
      ...SOURCES.map((source) => ({ value: source.value, label: source.label })),
    ],
    [],
  )

  const filtersActive =
    filters.tripId !== 'all' || filters.topic !== 'all' || filters.source !== 'all'

  const noTrips = trips.length === 0

  return (
    <>
      <Paper p="md" radius="lg" style={{ position: 'sticky', top: 8, zIndex: 100 }}>
        <Box maw={{ base: '100%', md: 820 }} mx="auto">
          <Grid gap="sm" align="flex-end">
          <Grid.Col span={{ base: 12, md: 4 }}>
            <Select
              label="Выезд"
              data={tripOptions}
              value={filters.tripId}
              onChange={(value) =>
                dispatch({ type: 'filters/set', filters: { tripId: value ?? 'all' } })
              }
              size="sm"
              allowDeselect={false}
              checkIconPosition="right"
              comboboxProps={{ withinPortal: true }}
              renderOption={({ option }) => {
                const trip = trips.find((item) => item.id === option.value)
                return (
                  <Group gap={8} wrap="nowrap">
                    {trip ? (
                      <Box
                        w={10}
                        h={10}
                        style={{
                          borderRadius: 999,
                          backgroundColor: tripColor(trip.id),
                          flexShrink: 0,
                        }}
                      />
                    ) : null}
                    <span>{option.label}</span>
                  </Group>
                )
              }}
            />
          </Grid.Col>

          <Grid.Col span={{ base: 6, md: 4 }}>
            <Select
              label="Тематика"
              data={topicOptions}
              value={filters.topic}
              onChange={(value) =>
                dispatch({ type: 'filters/set', filters: { topic: value ?? 'all' } })
              }
              size="sm"
              allowDeselect={false}
              checkIconPosition="right"
              comboboxProps={{ withinPortal: true }}
            />
          </Grid.Col>

          <Grid.Col span={{ base: 6, md: 4 }}>
            <Select
              label="Источник"
              data={sourceOptions}
              value={filters.source}
              onChange={(value) =>
                dispatch({ type: 'filters/set', filters: { source: value ?? 'all' } })
              }
              size="sm"
              allowDeselect={false}
              checkIconPosition="right"
              comboboxProps={{ withinPortal: true }}
            />
          </Grid.Col>
        </Grid>
        </Box>
      </Paper>

      {filtersActive && (
        <Text fz="0.75rem" fw={500} c="dimmed" mt="sm">
          {`Выезд: ${tripTitle(data, filters.tripId)} · Тематика: ${
            TOPICS.find((topic) => topic.value === filters.topic)?.label ?? 'все'
          } · Источник: ${SOURCES.find((source) => source.value === filters.source)?.label ?? 'все'}`}
        </Text>
      )}

      <Box mt="md">
        {noTrips ? (
          <Paper p="xl" radius="lg" maw={640} mx="auto">
            <Stack align="center" gap="sm">
              <ThemeIcon size={48} radius="xl" bg={SURFACE_VARIANT} c={PRIMARY}>
                <IconMapPin size={24} />
              </ThemeIcon>
              <Text fz="1.25rem" fw={700} lh={1.3}>
                Сначала создайте выезд
              </Text>
              <Text fz="1rem" lh={1.5} c="dimmed" ta="center">
                Выезд — это папка наблюдений: название и дата. Его можно создать здесь или прямо в
                форме заметки.
              </Text>
              <Button mt={4} onClick={() => setTripModalOpened(true)}>
                Создать выезд
              </Button>
            </Stack>
          </Paper>
        ) : notes.length === 0 ? (
          <Paper p="xl" radius="lg" maw={640} mx="auto">
            <Stack align="center" gap="sm">
              <ThemeIcon size={48} radius="xl" bg={SURFACE_VARIANT} c={PRIMARY}>
                <IconNotes size={24} />
              </ThemeIcon>
              <Text fz="1.25rem" fw={700} lh={1.3}>
                {data.notes.length === 0 ? 'Пока нет заметок' : 'Ничего не найдено'}
              </Text>
              <Text fz="1rem" lh={1.5} c="dimmed" ta="center">
                {data.notes.length === 0
                  ? 'Нажмите «+», чтобы добавить'
                  : 'Под текущие фильтры заметок нет — сбросьте фильтры или добавьте новую заметку.'}
              </Text>
              {filtersActive && (
                <Button variant="default" mt={4} onClick={() => dispatch({ type: 'filters/reset' })}>
                  Сбросить фильтры
                </Button>
              )}
            </Stack>
          </Paper>
        ) : (
          <SimpleGrid cols={{ base: 1, sm: 2, md: 3 }} spacing={12}>
            {notes.map((note) => (
              <NoteCard
                key={note.id}
                note={note}
                tripName={tripTitle(data, note.tripId)}
                onClick={() =>
                  dispatch({ type: 'screen/set', screen: { name: 'note-view', noteId: note.id } })
                }
                onEdit={() =>
                  dispatch({ type: 'screen/set', screen: { name: 'note-form', noteId: note.id } })
                }
                onDelete={() => setNoteToDelete(note)}
              />
            ))}
          </SimpleGrid>
        )}
      </Box>

      <TripCreateModal
        opened={tripModalOpened}
        onClose={() => setTripModalOpened(false)}
        onCreate={async (title, date) => {
          const saved = await persist({ type: 'trip/add', trip: createTrip(title, date) })
          dispatch({ type: 'storage/notice', message: saved ? null : 'Не удалось сохранить выезд. Попробуйте ещё раз.' })
        }}
      />

      <Modal
        opened={noteToDelete !== null}
        onClose={() => setNoteToDelete(null)}
        title="Удалить заметку?"
        centered
        size="sm"
      >
        <Stack gap="md">
          <Text fz="1rem" lh={1.5}>
            Заметка и её фото будут удалены. Действие необратимо.
          </Text>
          <Group justify="flex-end">
            <Button variant="default" onClick={() => setNoteToDelete(null)}>
              Отмена
            </Button>
            <Button
              color="danger"
              onClick={async () => {
                const note = noteToDelete
                setNoteToDelete(null)
                if (!note) return
                try {
                  await removeNote(note)
                } catch (error) {
                  dispatch({ type: 'storage/notice', message: error instanceof Error ? error.message : 'Не удалось удалить заметку.' })
                }
              }}
            >
              Удалить
            </Button>
          </Group>
        </Stack>
      </Modal>
    </>
  )
}
