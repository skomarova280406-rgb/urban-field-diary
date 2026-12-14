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
import { CREAM, DISPLAY_TITLE, INK, PRIMARY, SURFACE, SURFACE_VARIANT } from '../theme/theme'
import { useDeleteNote } from '../hooks/useDeleteNote'
import { NoteCard } from './NoteCard'
import { CountsPanel } from './CountsPanel'
import { TripFilter } from './TripFilter'
import { TripManagementDialog } from './TripManagementDialog'
import { TripCreateModal } from './TripCreateModal'
import { useAuth } from '../auth/useAuth'
import { cloudPhotoBlob } from '../lib/cloudDiary'
import { demoPhoto } from '../lib/demo'
import { PrivacyPolicy } from './PrivacyPolicy'

const dashboardMaxWidth = 1280
const dashboardGutter = 12

const safeAreaInline = {
  paddingLeft: 'max(var(--mantine-spacing-md), env(safe-area-inset-left, 0px))',
  paddingRight: 'max(var(--mantine-spacing-md), env(safe-area-inset-right, 0px))',
}

const dockControlSize = 44
const dockPadding = 4
const dockGap = 12
const dockClearance = `calc(${dockControlSize + dockPadding * 2 + 2 + dockGap + 12}px + env(safe-area-inset-bottom, 0px))`

export function Dashboard() {
  const { state, dispatch } = useApp()
  const { signOut, user, demo } = useAuth()
  const [tab, setTab] = useState<string | null>('notes')
  const [exportFormat, setExportFormat] = useState<'json' | 'geojson' | null>(null)
  const [exportPending, setExportPending] = useState(false)
  const [exportError, setExportError] = useState<string | null>(null)
  const [privacyOpen, setPrivacyOpen] = useState(false)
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
      if (format === 'json') {
        if (!demo && !user) throw new Error('Сессия завершена. Войдите снова.')
        await downloadBackup(state.username, state.data, (photoId) => demo ? demoPhoto(photoId) : cloudPhotoBlob(user!, photoId))
      }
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
      pos="relative"
      style={{ display: 'flex', flexDirection: 'column' }}
    >
      <Box pos="relative" style={{ flex: 1, minHeight: 0 }}>
        <Box component="main" ref={contentRef} h="100%" style={{ overflowY: 'auto', scrollPaddingBottom: dockClearance }}>
          <Container size={dashboardMaxWidth} style={safeAreaInline} pb={dockClearance}>
            <Box pt="calc(var(--mantine-spacing-xl) + env(safe-area-inset-top, 0px))" pb="md">
              <Group justify="space-between" gap="sm">
                <Box>
                  <Title order={1} style={{ ...DISPLAY_TITLE, fontSize: 'clamp(2rem, 5vw, 3rem)' }}>Полевой дневник</Title>
                  <Text fz="0.75rem" fw={500} c="dimmed" mt={4}>
                    Архив городских наблюдений
                  </Text>
                </Box>
                <Group gap="xs">
                  <Button variant="subtle" size="sm" onClick={() => setPrivacyOpen(true)}>Конфиденциальность</Button>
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
                  <Button variant="default" size="sm" onClick={() => void signOut()}>
                    Выйти
                  </Button>
                </Group>
              </Group>
              {exportError && <Text role="alert" c="danger" mt="sm">{exportError}</Text>}
              {demo && <Text size="sm" mt="sm" fw={600}>Демонстрационный режим. Это тестовые данные. Изменения могут быть сброшены.</Text>}
              {state.storageNotice && <Text role="alert" c="danger" mt="sm">{state.storageNotice}</Text>}
            </Box>
            <Tabs.Panel value="notes"><NotesPanel /></Tabs.Panel>
            <Tabs.Panel value="counts"><CountsPanel /></Tabs.Panel>
          </Container>
        </Box>
      </Box>

      <Paper
        component="nav"
        aria-label="Навигация дневника"
        pos="absolute"
        bg={SURFACE}
        radius="xl"
        shadow="none"
        p={dockPadding}
        style={{
          insetInlineStart: 'max(12px, env(safe-area-inset-left, 0px))',
          insetInlineEnd: 'max(12px, env(safe-area-inset-right, 0px))',
          bottom: `calc(${dockGap}px + env(safe-area-inset-bottom, 0px))`,
          marginInline: 'auto',
          width: 'max-content',
          maxWidth: 'calc(100% - max(12px, env(safe-area-inset-left, 0px)) - max(12px, env(safe-area-inset-right, 0px)))',
          border: `1px solid ${SURFACE_VARIANT}`,
          display: 'flex',
          alignItems: 'center',
          gap: dockPadding,
          zIndex: 110,
        }}
      >
        <Tabs.List aria-label="Разделы дневника" style={{ minWidth: 0, flexWrap: 'nowrap', gap: dockPadding }}>
          <Tabs.Tab value="notes" mih={dockControlSize} px={{ base: 'xs', xs: 'md' }} style={{ borderRadius: 'var(--mantine-radius-xl)' }}
            bg={tab === 'notes' ? SURFACE_VARIANT : 'transparent'} c={tab === 'notes' ? INK : 'dimmed'} fw={650} leftSection={<IconNotes size={18} aria-hidden />}>
            Заметки
          </Tabs.Tab>
          <Tabs.Tab value="counts" mih={dockControlSize} px={{ base: 'xs', xs: 'md' }} style={{ borderRadius: 'var(--mantine-radius-xl)' }}
            bg={tab === 'counts' ? SURFACE_VARIANT : 'transparent'} c={tab === 'counts' ? INK : 'dimmed'} fw={650} leftSection={<IconStopwatch size={18} aria-hidden />}>
            Замеры
          </Tabs.Tab>
        </Tabs.List>
        <ActionIcon size={dockControlSize} radius={999} bg={PRIMARY} style={{ flexShrink: 0 }}
          aria-label={tab === 'counts' ? 'Новый замер' : 'Новая заметка'}
          onClick={() => dispatch({
            type: 'screen/set',
            screen: { name: tab === 'counts' ? 'counter' : 'note-form' },
          })}>
          <IconPlus size={22} aria-hidden />
        </ActionIcon>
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
      <PrivacyPolicy opened={privacyOpen} onClose={() => setPrivacyOpen(false)} />
    </Tabs>
  )
}

function NotesPanel() {
  const { state, dispatch, persist } = useApp()
  const { data, filters } = state
  const [tripModalOpened, setTripModalOpened] = useState(false)
  const [tripManagementOpened, setTripManagementOpened] = useState(false)
  const [noteToDelete, setNoteToDelete] = useState<Note | null>(null)
  const removeNote = useDeleteNote()

  const notes = useMemo(() => visibleNotes(data, filters), [data, filters])
  const trips = useMemo(() => sortedTrips(data), [data])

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
      <Box py="xs" bg={CREAM} style={{ position: 'sticky', top: 0, zIndex: 100 }}>
        <Grid gap={dashboardGutter} align="flex-end">
          <Grid.Col span={{ base: 12, md: 4 }}>
            <TripFilter
              trips={trips}
              value={filters.tripId}
              onChange={(tripId) => dispatch({ type: 'filters/set', filters: { tripId } })}
              onCreate={() => setTripModalOpened(true)}
              onManage={() => setTripManagementOpened(true)}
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

      {filtersActive && (
        <Text fz="0.75rem" fw={500} c="dimmed" mt="sm">
          {`Выезд: ${tripTitle(data, filters.tripId)} · Тематика: ${
            TOPICS.find((topic) => topic.value === filters.topic)?.label ?? 'все'
          } · Источник: ${SOURCES.find((source) => source.value === filters.source)?.label ?? 'все'}`}
        </Text>
      )}

      <Box mt="md">
        {noTrips ? (
          <Box py="xl" maw={640} mx="auto">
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
          </Box>
        ) : notes.length === 0 ? (
          <Box py="xl" maw={640} mx="auto">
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
          </Box>
        ) : (
          <SimpleGrid cols={{ base: 1, sm: 2, md: 3 }} spacing={dashboardGutter}>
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

      {tripManagementOpened && <TripManagementDialog onClose={() => setTripManagementOpened(false)} />}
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
