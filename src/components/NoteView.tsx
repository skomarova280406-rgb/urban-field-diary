import { useState } from 'react'
import {
  Badge,
  Button,
  Group,
  Image,
  Modal,
  Stack,
  Text,
  Box,
  Divider,
} from '@mantine/core'
import { IconMapPin, IconPencil, IconTrash } from '@tabler/icons-react'
import { useApp } from '../state/AppContext'
import { noteById, tripTitle } from '../state/selectors'
import { noteTopicLabel, sourceLabel } from '../constants'
import { formatCoords, formatDate } from '../lib/format'
import { useDeleteNote } from '../hooks/useDeleteNote'
import { usePhotoUrl } from '../hooks/usePhotoUrl'
import { tripColor } from '../theme/tripColors'
import { CREAM, INK, PRIMARY, SCREEN_TITLE, SURFACE_VARIANT } from '../theme/theme'
import { MapPicker } from './MapPicker'

interface NoteViewProps {
  noteId: string
}

export function NoteView({ noteId }: NoteViewProps) {
  const { state, dispatch } = useApp()
  const removeNote = useDeleteNote()
  const note = noteById(state.data, noteId)
  const photoUrl = usePhotoUrl(note?.photoId ?? null)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [deleteError, setDeleteError] = useState<string | null>(null)

  const close = () => dispatch({ type: 'screen/set', screen: { name: 'dashboard' } })

  if (!note) {
    return (
      <Modal opened onClose={close} title="Заметка не найдена" centered>
        <Stack>
          <Text size="sm" c="dimmed">
            Возможно, её удалили. Вернитесь к списку заметок.
          </Text>
          <Button onClick={close}>К заметкам</Button>
        </Stack>
      </Modal>
    )
  }

  const remove = async () => {
    try {
      await removeNote(note)
      close()
    } catch (error) {
      setDeleteError(error instanceof Error ? error.message : 'Не удалось удалить заметку.')
      setConfirmDelete(true)
    }
  }

  return (
    <Modal
      opened
      onClose={close}
      title="Наблюдение"
      size="lg"
      fullScreen
      styles={{
        content: {
          display: 'flex',
          flexDirection: 'column',
          height: '100dvh',
          maxHeight: '100dvh',
        },
        header: { flexShrink: 0, width: '100%', maxWidth: 752, marginInline: 'auto' },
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
      <Box style={{ flex: 1, minHeight: 0, overflowY: 'auto', padding: 16 }}>
      <Stack gap="md" maw={720} mx="auto">
        {photoUrl ? (
          <Box component="a" display="block" href={photoUrl} target="_blank" rel="noopener noreferrer" aria-label="Открыть полное фото" w="100%" maw={400}>
          <Image
            src={photoUrl}
            radius="lg"
            alt="Фото наблюдения"
            w="100%"
            fit="cover"
            style={{ aspectRatio: '4 / 3', maxHeight: 300 }}
          />
          </Box>
        ) : (
          <Box p="md" style={{ border: `1px dashed ${SURFACE_VARIANT}`, borderRadius: 12 }}>
            <Text size="xs" c="dimmed" ta="center">
              Без фото
            </Text>
          </Box>
        )}

        <Box
          style={{
            borderLeft: `4px solid ${tripColor(note.tripId)}`,
            paddingLeft: 12,
          }}
        >
          <Text fz="1.125rem" fw={800} lh={1.2} c={INK}>
            {noteTopicLabel(note.topic, note.topicCustom)}
          </Text>
          <Group gap={6} mt={6}>
            <Badge size="sm" radius="sm" fw={600} tt="none" bg={SURFACE_VARIANT} c={INK}>
              {sourceLabel(note.source)}
            </Badge>
            <Badge size="sm" radius="sm" fw={600} tt="none" variant="outline" color="sand">
              {tripTitle(state.data, note.tripId)}
            </Badge>
          </Group>
        </Box>

        <Text fz="1rem" lh={1.5} style={{ whiteSpace: 'pre-wrap' }}>
          {note.description || 'Без описания'}
        </Text>

        {note.tags.length > 0 && (
          <Group gap={4}>
            {note.tags.map((tag) => (
              <Badge key={tag} size="sm" radius="sm" fw={500} tt="none" bg={SURFACE_VARIANT} c={INK}>
                #{tag}
              </Badge>
            ))}
          </Group>
        )}

        <Divider color={SURFACE_VARIANT} />

        <Group gap={6}>
          <IconMapPin size={16} color={PRIMARY} />
          <Text fz="0.875rem" fw={600}>
            {formatCoords(note.lat, note.lng)}
          </Text>
        </Group>

        {note.lat !== null && note.lng !== null && (
          <Box>
            <MapPicker value={{ lat: note.lat, lng: note.lng }} />
          </Box>
        )}

        <Text fz="0.75rem" fw={500} c="dimmed">
          Создано: {formatDate(note.createdAt)}
          {note.updatedAt ? ` · изменено: ${formatDate(note.updatedAt)}` : ''}
        </Text>
      </Stack>
      </Box>

      <Group
        justify="space-between"
        style={{
          flexShrink: 0,
          padding: '12px 16px',
          paddingBottom: 'max(20px, env(safe-area-inset-bottom))',
          background: CREAM,
          borderTop: `1px solid ${SURFACE_VARIANT}`,
        }}
      >
        <Button
          color="danger"
          variant="subtle"
          leftSection={<IconTrash size={16} />}
          onClick={() => setConfirmDelete(true)}
        >
          Удалить
        </Button>
        <Group gap="xs">
          <Button variant="default" onClick={close}>
            Закрыть
          </Button>
          <Button
            leftSection={<IconPencil size={16} />}
            onClick={() =>
              dispatch({ type: 'screen/set', screen: { name: 'note-form', noteId: note.id } })
            }
          >
            Редактировать
          </Button>
        </Group>
      </Group>

      <Modal
        opened={confirmDelete}
        onClose={() => { setConfirmDelete(false); setDeleteError(null) }}
        title="Удалить заметку?"
        centered
        size="sm"
      >
        <Stack gap="md">
          <Text size="sm">Заметка и её фото будут удалены. Действие необратимо.</Text>
          {deleteError && <Text role="alert" c="danger">{deleteError}</Text>}
          <Group justify="flex-end">
            <Button variant="default" onClick={() => { setConfirmDelete(false); setDeleteError(null) }}>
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
