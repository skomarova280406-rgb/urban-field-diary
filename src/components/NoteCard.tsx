import { Box, Card, Group, Image, Stack, Text, UnstyledButton } from '@mantine/core'
import type { Note } from '../types'
import { noteTopicLabel, sourceLabel } from '../constants'
import { formatCoords, formatDate } from '../lib/format'
import { tripColor } from '../theme/tripColors'
import { SURFACE_VARIANT } from '../theme/theme'
import { usePhotoUrl } from '../hooks/usePhotoUrl'
import { CardActionsMenu } from './CardActionsMenu'

interface NoteCardProps {
  note: Note
  tripName: string
  onClick: () => void
  onEdit: () => void
  onDelete: () => void
}

export function NoteCard({ note, tripName, onClick, onEdit, onDelete }: NoteCardProps) {
  const photoUrl = usePhotoUrl(note.photoId)
  const accent = tripColor(note.tripId)
  const title = noteTopicLabel(note.topic, note.topicCustom)
  const description = note.description.trim()

  return (
    <Card component="article" p={0} radius="lg" pos="relative" bg={accent} style={{ border: `1px solid ${SURFACE_VARIANT}`, minWidth: 0, overflow: 'hidden' }}>
      <UnstyledButton
        aria-label={`Открыть заметку: ${title}`}
        onClick={onClick}
        pos="absolute"
        inset={0}
        style={{ zIndex: 1, outlineOffset: -3, borderRadius: 'inherit' }}
      />

      <Box pos="relative" bg={accent} style={{ aspectRatio: '4 / 3', overflow: 'hidden' }}>
        {photoUrl && (
          <Image pos="absolute" inset={0} src={photoUrl} w="100%" h="100%" alt="Фото наблюдения" fit="cover" />
        )}
      </Box>

      <Stack gap="xs" p="md" style={{ flex: 1, borderTop: photoUrl ? undefined : `1px solid ${SURFACE_VARIANT}` }}>
        <Group gap="xs" align="flex-start" wrap="nowrap">
          <Text
            component="h2"
            m={0}
            fz="1.125rem"
            fw={800}
            lh={1.2}
            lineClamp={2}
            style={{ flex: 1, minWidth: 0, overflowWrap: 'anywhere' }}
          >
            {title}
          </Text>
          <CardActionsMenu label={`Действия с заметкой: ${title}`} onEdit={onEdit} onDelete={onDelete} />
        </Group>

        <Text size="xs">{sourceLabel(note.source)}</Text>
        {description && (
          <Text lh={1.5} lineClamp={2} style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>
            {description}
          </Text>
        )}

        <Stack gap={4} mt="auto" style={{ overflowWrap: 'anywhere' }}>
          <Text size="sm" lineClamp={1} title={tripName}>{tripName}</Text>
          <Group justify="space-between" gap="xs">
            <Text size="sm">{formatCoords(note.lat, note.lng)}</Text>
            <Text size="sm">{formatDate(note.createdAt)}</Text>
          </Group>
        </Stack>
      </Stack>
    </Card>
  )
}
