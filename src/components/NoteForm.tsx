import { useEffect, useState } from 'react'
import {
  Alert,
  Button,
  Group,
  LoadingOverlay,
  Modal,
  Select,
  SimpleGrid,
  Stack,
  TagsInput,
  Text,
  Textarea,
  TextInput,
  Box,
  Image,
  ActionIcon,
} from '@mantine/core'
import { IconCurrentLocation, IconPhoto, IconPlus, IconTrash, IconX } from '@tabler/icons-react'
import type { LatLng, Note, SourceId, TopicId } from '../types'
import { SOURCES, TOPICS, noteTopicLabel } from '../constants'
import { useApp } from '../state/AppContext'
import { useDeleteNote } from '../hooks/useDeleteNote'
import { noteById, sortedTrips, tripSelectOptions } from '../state/selectors'
import { compressImage, PHOTO_ACCEPT, type CompressedPhoto } from '../lib/image'
import { characterCount, MAX_DESCRIPTION, MAX_TAG_LENGTH, MAX_TAGS, validateNoteText } from '../lib/inputLimits'
import { createId, formatCoords, wrapLongitude } from '../lib/format'
import { createTrip } from '../lib/trips'
import { createPhotoId, persistCloudNote } from '../lib/cloudDiary'
import { useAuth } from '../auth/useAuth'
import { demoSaveNote } from '../lib/demo'
import { usePhotoUrl } from '../hooks/usePhotoUrl'
import { INK, SURFACE_VARIANT, CREAM, SCREEN_TITLE } from '../theme/theme'
import { MapPicker } from './MapPicker'
import { TripCreateModal } from './TripCreateModal'

interface NoteFormProps {
  noteId?: string
}

interface PhotoDraft extends CompressedPhoto {
  previewUrl: string
}

export function NoteForm({ noteId }: NoteFormProps) {
  const { state, dispatch, persist } = useApp()
  const { user, demo } = useAuth()
  const removeNote = useDeleteNote()
  const [editing] = useState(() => noteId ? noteById(state.data, noteId) : undefined)
  const trips = sortedTrips(state.data)
  const existingPhotoUrl = usePhotoUrl(editing?.photoId ?? null)

  const [tripId, setTripId] = useState<string>(
    editing?.tripId ?? (state.filters.tripId !== 'all' ? state.filters.tripId : trips[0]?.id ?? ''),
  )
  const [tripModalOpened, setTripModalOpened] = useState(false)
  const [topic, setTopic] = useState<string | null>(editing?.topic ?? null)
  const [customTopic, setCustomTopic] = useState(editing?.topicCustom ?? '')
  const [source, setSource] = useState<string | null>(editing?.source ?? null)
  const [tags, setTags] = useState<string[]>(editing?.tags ?? [])
  const [description, setDescription] = useState(editing?.description ?? '')
  const [point, setPoint] = useState<LatLng | null>(
    editing && editing.lat !== null && editing.lng !== null
      ? { lat: editing.lat, lng: editing.lng }
      : null,
  )
  const [photo, setPhoto] = useState<PhotoDraft | null>(null)
  const [photoRemoved, setPhotoRemoved] = useState(false)
  const [photoError, setPhotoError] = useState<string | null>(null)
  const [geoLoading, setGeoLoading] = useState(false)
  const [geoError, setGeoError] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)

  const close = () => dispatch({ type: 'screen/set', screen: { name: 'dashboard' } })

  // Новую заметку начинаем с текущей геопозиции; отказ не мешает поставить пин руками.
  useEffect(() => {
    if (editing || !navigator.geolocation) return
    let active = true
    navigator.geolocation.getCurrentPosition(
      (position) => {
        if (!active) return
        setPoint({ lat: position.coords.latitude, lng: position.coords.longitude })
      },
      () => undefined,
      { enableHighAccuracy: true, timeout: 10_000 },
    )
    return () => {
      active = false
    }
  }, [editing])

  useEffect(() => {
    return () => {
      if (photo) URL.revokeObjectURL(photo.previewUrl)
    }
  }, [photo])

  const handleTripCreate = async (title: string, date: string) => {
    const trip = createTrip(title, date)
    if (await persist({ type: 'trip/add', trip })) setTripId(trip.id)
    else setError('Не удалось сохранить выезд. Попробуйте ещё раз.')
  }

  const requestGeolocation = () => {
    if (!navigator.geolocation) {
      setGeoError('Браузер не поддерживает геолокацию')
      return
    }
    setGeoLoading(true)
    setGeoError(null)
    navigator.geolocation.getCurrentPosition(
      (position) => {
        setPoint({ lat: position.coords.latitude, lng: position.coords.longitude })
        setGeoLoading(false)
      },
      (geoError) => {
        setGeoError(
          geoError.code === geoError.PERMISSION_DENIED
            ? 'Доступ к геопозиции запрещён — поставьте пин на карте вручную'
            : 'Не удалось определить геопозицию — поставьте пин вручную',
        )
        setGeoLoading(false)
      },
      { enableHighAccuracy: true, timeout: 10_000 },
    )
  }

  const handlePhotoSelect = async (file: File | null) => {
    if (!file) return
    setPhotoError(null)
    try {
      const compressed = await compressImage(file)
      const previewUrl = URL.createObjectURL(compressed.blob)
      setPhoto((previous) => {
        if (previous) URL.revokeObjectURL(previous.previewUrl)
        return { ...compressed, previewUrl }
      })
      setPhotoRemoved(false)
    } catch (err) {
      setPhotoError(err instanceof Error ? err.message : 'Не удалось обработать фото')
    }
  }

  const displayedPhotoUrl = photo?.previewUrl ?? (photoRemoved ? null : existingPhotoUrl)

  const save = async () => {
    if (busy) return
    if (!tripId) {
      setError('Выберите выезд для заметки')
      return
    }
    if (!topic) {
      setError('Выберите тематику наблюдения')
      return
    }
    if (topic === 'other' && !customTopic.trim()) {
      setError('Напишите свою тематику в поле «Своя тематика» или выберите другую из списка')
      return
    }
    if (!source) {
      setError('Выберите источник наблюдения')
      return
    }
    if (!point) {
      setError('Укажите точку: возьмите геопозицию или кликните по карте')
      return
    }
    const savedDescription = description === editing?.description ? description : description.trim()
    const textError = validateNoteText(savedDescription, tags, editing)
    if (textError) {
      setError(textError)
      return
    }

    setBusy(true)
    setError(null)
    try {
      const now = new Date().toISOString()
      const nextPhoto = photo
        ? {
          id: createPhotoId(),
          blob: photo.blob,
          width: photo.width,
          height: photo.height,
          createdAt: now,
        }
        : undefined

      const note: Note = {
        id: editing?.id ?? createId(),
        tripId,
        photoId: nextPhoto?.id ?? (photoRemoved ? null : editing?.photoId ?? null),
        lat: point.lat,
        lng: wrapLongitude(point.lng),
        topic: topic as TopicId,
        topicCustom: topic === 'other' ? customTopic.trim() : null,
        source: source as SourceId,
        tags,
        description: savedDescription,
        createdAt: editing?.createdAt ?? now,
        updatedAt: editing ? now : null,
      }

      if (!demo && !user) throw new Error('Сессия завершена. Войдите снова.')
      const { data, cleanupWarning } = demo ? { ...(await demoSaveNote(note, editing, nextPhoto)), cleanupWarning: undefined } : await persistCloudNote(user!, note, editing, state.data, nextPhoto)
      dispatch({ type: 'data/set', data })
      dispatch({ type: 'storage/notice', message: cleanupWarning ?? null })
      // чтобы сохранённая заметка точно попала в ленту
      dispatch({ type: 'filters/reset' })
      close()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Не удалось сохранить заметку')
    } finally {
      setBusy(false)
    }
  }

  const remove = async () => {
    if (!editing || busy) return
    setBusy(true)
    setError(null)
    try {
      await removeNote(editing)
      close()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Не удалось удалить заметку. Попробуйте ещё раз.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal
      opened
      onClose={() => { if (!busy) close() }}
      fullScreen
      title={editing ? 'Редактирование заметки' : 'Новая заметка'}
      styles={{
        content: {
          display: 'flex',
          flexDirection: 'column',
          height: '100dvh',
          maxHeight: '100dvh',
        },
        header: { flexShrink: 0, width: '100%', maxWidth: 1000, marginInline: 'auto' },
        title: SCREEN_TITLE,
        body: {
          flex: 1,
          minHeight: 0,
          display: 'flex',
          flexDirection: 'column',
          padding: 0,
          overflow: 'hidden',
        },
      }}
    >
      {/* Прокручивается только контент: футер стоит в потоке и не перекрывает поля */}
      <Box style={{ flex: 1, minHeight: 0, overflowY: 'auto', padding: '16px 16px 48px' }}>
        <Box pos="relative" maw={968} mx="auto">
          <LoadingOverlay visible={busy} />
          <SimpleGrid cols={{ base: 1, md: 2 }} spacing={{ base: 'md', md: 'xl' }}>
          <Stack gap="md" miw={0}>
          <Stack gap={6}>
            <Text fz="0.875rem" fw={600} c={INK}>
              Фото
            </Text>
            {displayedPhotoUrl ? (
              <Box pos="relative" maw={400} w="100%">
                <Box component="a" display="block" href={displayedPhotoUrl} target="_blank" rel="noopener noreferrer" aria-label="Открыть полное фото">
                  <Image src={displayedPhotoUrl} radius="md" alt="Фото наблюдения" fit="cover" style={{ aspectRatio: '4 / 3', maxHeight: 300 }} />
                </Box>
                <ActionIcon
                  variant="filled"
                  radius="xl"
                  size="lg"
                  onClick={() => {
                    setPhoto(null)
                    setPhotoRemoved(true)
                  }}
                  style={{ position: 'absolute', top: 8, right: 8 }}
                  aria-label="Убрать фото"
                >
                  <IconX size={16} />
                </ActionIcon>
              </Box>
            ) : (
              <Box
                p="md"
                style={{
                  border: `1px dashed ${SURFACE_VARIANT}`,
                  borderRadius: 8,
                  textAlign: 'center',
                }}
              >
                <Text size="xs" c="dimmed">
                  Фото пока нет — можно добавить с камеры или из галереи
                </Text>
              </Box>
            )}
            <Group gap="xs">
              <Button
                component="label"
                variant="light"
                leftSection={<IconPhoto size={16} />}
                size="sm"
              >
                Загрузить фото
                <input
                  type="file"
                  accept={PHOTO_ACCEPT}
                  hidden
                  onChange={(event) => {
                    void handlePhotoSelect(event.currentTarget.files?.[0] ?? null)
                    event.currentTarget.value = ''
                  }}
                />
              </Button>
            </Group>
            {photoError && (
              <Text role="alert" size="xs" c="red">
                {photoError}
              </Text>
            )}
          </Stack>

          <Stack gap={6}>
            <Group justify="space-between" align="center">
              <Text fz="0.875rem" fw={600} c={INK}>
                Точка на карте
              </Text>
              <Button
                size="compact-sm"
                variant="light"
                leftSection={<IconCurrentLocation size={14} />}
                onClick={requestGeolocation}
                loading={geoLoading}
              >
                Моя геопозиция
              </Button>
            </Group>
            <MapPicker value={point} onChange={setPoint} />
            <Text size="xs" c="dimmed">
              {point
                ? `Координаты: ${formatCoords(point.lat, point.lng)}`
                : 'Кликните по карте, чтобы поставить точку'}
            </Text>
            {geoError && (
              <Text size="xs" c="orange">
                {geoError}
              </Text>
            )}
          </Stack>

          </Stack>

          <Stack gap="md" miw={0}>
          <Group align="flex-end" gap="xs" wrap="nowrap">
            <Select
              label="Выезд"
              data={tripSelectOptions(trips)}
              value={tripId || null}
              onChange={(value) => setTripId(value ?? '')}
              placeholder={trips.length ? 'Выберите выезд' : 'Сначала создайте выезд'}
              required
              allowDeselect={false}
              style={{ flex: 1, minWidth: 0 }}
            />
            <Button
              variant="light"
              leftSection={<IconPlus size={16} />}
              onClick={() => setTripModalOpened(true)}
              aria-label="Добавить выезд"
              size="sm"
              styles={{ label: { whiteSpace: 'nowrap' } }}
              style={{ flexShrink: 0 }}
            >
              <Box component="span" visibleFrom="sm">
                Добавить выезд
              </Box>
              <Box component="span" hiddenFrom="sm">
                Добавить
              </Box>
            </Button>
          </Group>

          <SimpleGrid cols={2} spacing="sm">
            <Select
              label="Тематика"
              data={TOPICS.map((item) => ({ value: item.value, label: item.label }))}
              value={topic}
              onChange={(value) => setTopic(value)}
              placeholder="Выберите тематику"
              allowDeselect={false}
              required
            />
            <Select
              label="Источник"
              data={SOURCES.map((item) => ({ value: item.value, label: item.label }))}
              value={source}
              onChange={(value) => setSource(value)}
              placeholder="Выберите источник"
              allowDeselect={false}
              required
            />
          </SimpleGrid>

          {topic === 'other' && (
            <TextInput
              label="Своя тематика"
              placeholder="Например: стихийная торговля"
              value={customTopic}
              onChange={(event) => setCustomTopic(event.currentTarget.value)}
              required
            />
          )}

          <TagsInput
            label="Теги"
            description={`${tags.length} / ${MAX_TAGS} тегов · до ${MAX_TAG_LENGTH} символов в теге`}
            placeholder="Нажмите Enter, чтобы добавить тег"
            value={tags}
            onChange={setTags}
            clearable
          />

          <Textarea
            label="Описание"
            description={`${characterCount(description)} / ${MAX_DESCRIPTION} символов`}
            placeholder="Опишите ваши наблюдения и заметки"
            value={description}
            onChange={(event) => setDescription(event.currentTarget.value)}
            autosize
            minRows={4}
          />

          {trips.length === 0 && (
            <Alert color="sand" variant="light">
              Пока нет ни одного выезда — добавьте его кнопкой «Добавить выезд» рядом с полем
              «Выезд».
            </Alert>
          )}

          {editing && (
            <Text size="xs" c="dimmed">
              Тематика: {noteTopicLabel(editing.topic, editing.topicCustom)}
            </Text>
          )}
        </Stack>
        </SimpleGrid>
        </Box>
      </Box>

      <Stack
        gap={8}
        style={{
          flexShrink: 0,
          padding: '12px 16px',
          paddingBottom: 'max(12px, env(safe-area-inset-bottom))',
          background: CREAM,
          borderTop: `1px solid ${SURFACE_VARIANT}`,
        }}
      >
        {error && (
          <Alert role="alert" color="danger" variant="light" py={6}>
            {error}
          </Alert>
        )}
        <Group justify="space-between" gap="sm" maw={968} w="100%" mx="auto">
          {editing ? (
            <Button
              color="danger"
              variant="subtle"
              leftSection={<IconTrash size={16} />}
              disabled={busy}
              onClick={() => setConfirmDelete(true)}
            >
              Удалить
            </Button>
          ) : (
            <span />
          )}
          <Group gap="xs" style={{ marginLeft: 'auto' }}>
            <Button variant="default" onClick={close} disabled={busy}>
              Отмена
            </Button>
            <Button onClick={save} disabled={busy}>
              Сохранить
            </Button>
          </Group>
        </Group>
      </Stack>

      <TripCreateModal
        opened={tripModalOpened}
        onClose={() => setTripModalOpened(false)}
        onCreate={handleTripCreate}
      />

      <Modal
        opened={confirmDelete}
        onClose={() => setConfirmDelete(false)}
        title="Удалить заметку?"
        centered
        size="sm"
      >
        <Stack gap="md">
          <Text size="sm">Заметка и её фото будут удалены. Действие необратимо.</Text>
          <Group justify="flex-end">
            <Button variant="default" onClick={() => setConfirmDelete(false)}>
              Отмена
            </Button>
            <Button
              color="danger"
              onClick={() => {
                setConfirmDelete(false)
                void remove()
              }}
            >
              Удалить
            </Button>
          </Group>
        </Stack>
      </Modal>
    </Modal>
  )
}
