import { Badge, Box, Card, Group, Image, Stack, Text, UnstyledButton } from '@mantine/core'
import type { Note } from '../types'
import { noteTopicLabel, sourceLabel } from '../constants'
import { formatCoords, formatDate } from '../lib/format'
import { tripColor } from '../theme/tripColors'
import { INK, SURFACE_VARIANT } from '../theme/theme'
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
    <Card component="article" p={0} radius="lg" pos="relative" style={{ border: `4px solid ${accent}`, minWidth: 0 }}>
      <UnstyledButton
        aria-label={`Открыть заметку: ${title}`}
        onClick={onClick}
        pos="absolute"
        inset={0}
        style={{ zIndex: 1, outlineOffset: -3, borderRadius: 'inherit' }}
      />

      <Box pos="relative" bg={accent} style={{ aspectRatio: '16 / 9', overflow: 'hidden' }}>
        {photoUrl && (
          <Image pos="absolute" inset={0} src={photoUrl} w="100%" h="100%" alt="Фото наблюдения" fit="cover" />
        )}
      </Box>

      <Stack gap="sm" p="md" style={{ flex: 1 }}>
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

        <Badge size="sm" radius="sm" fw={600} bg={SURFACE_VARIANT} c={INK} style={{ alignSelf: 'flex-start' }}>
          {sourceLabel(note.source)}
        </Badge>
        {description && (
          <Text lh={1.5} lineClamp={3} style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>
            {description}
          </Text>
        )}

        <Stack gap={4} mt="auto" style={{ overflowWrap: 'anywhere' }}>
          <Text size="sm" c="dimmed" lineClamp={1} title={tripName}>{tripName}</Text>
          <Group justify="space-between" gap="xs">
            <Text size="sm" c="dimmed">{formatCoords(note.lat, note.lng)}</Text>
            <Text size="sm" c="dimmed">{formatDate(note.createdAt)}</Text>
          </Group>
        </Stack>
      </Stack>
    </Card>
  )
}
