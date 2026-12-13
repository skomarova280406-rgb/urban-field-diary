import { Badge, Box, Card, Group, Image, Text, UnstyledButton } from '@mantine/core'
import type { Note } from '../types'
import { noteTopicLabel, sourceLabel } from '../constants'
import { formatDate } from '../lib/format'
import { tripColor } from '../theme/tripColors'
import { INK, SURFACE, SURFACE_VARIANT } from '../theme/theme'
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

      <Box style={{ aspectRatio: '4 / 3', overflow: 'hidden', borderBottom: `1px solid ${SURFACE_VARIANT}` }} data-testid="note-media">
        {photoUrl && <Image src={photoUrl} w="100%" h="100%" alt="Фото наблюдения" fit="cover" />}
      </Box>

      <Box px="md" py="sm" style={{ display: 'grid', gridTemplateRows: '44px 40px 18px 18px', gap: 4 }}>
        <Group gap="xs" align="center" wrap="nowrap">
          <Text
            component="h2"
            m={0}
            fz="1.125rem"
            fw={700}
            lh={1.2}
            lineClamp={2}
            style={{ flex: 1, minWidth: 0, overflowWrap: 'anywhere' }}
          >
            {title}
          </Text>
          <CardActionsMenu label={`Действия с заметкой: ${title}`} onEdit={onEdit} onDelete={onDelete} />
        </Group>

        <Text size="sm" lh={1.4} lineClamp={2} style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>
          {description}
        </Text>

        <Group justify="space-between" gap={4} wrap="nowrap">
          <Badge bg={SURFACE} c={INK} size="xs" radius="sm">{sourceLabel(note.source)}</Badge>
          <Text size="xs" style={{ whiteSpace: 'nowrap' }}>{formatDate(note.createdAt)}</Text>
        </Group>
        <Text size="xs" lineClamp={1} title={tripName}>{tripName}</Text>
      </Box>
    </Card>
  )
}
