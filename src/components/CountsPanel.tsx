import { useState } from 'react'
import { Alert, Button, Card, Divider, Group, Modal, SimpleGrid, Stack, Text } from '@mantine/core'
import { formatDate } from '../lib/format'
import { useApp } from '../state/AppContext'
import { tripTitle } from '../state/selectors'
import { tripColor } from '../theme/tripColors'
import type { FlowCount } from '../types'
import { peoplePerMinute } from '../lib/counts'
import { CountEditDialog } from './CountEditDialog'
import { CardActionsMenu } from './CardActionsMenu'

const wholeNumber = new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 0 })
const dateTime = new Intl.DateTimeFormat('ru-RU', { dateStyle: 'medium', timeStyle: 'short' })
const decimalNumber = new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 2 })

export function CountsPanel() {
  const { state: { data }, persist } = useApp()
  const [editingCount, setEditingCount] = useState<FlowCount | null>(null)
  const [selectedCount, setSelectedCount] = useState<FlowCount | null>(null)
  const [deleteError, setDeleteError] = useState(false)

  function closeConfirmation() {
    setSelectedCount(null)
    setDeleteError(false)
  }

  async function confirmDelete() {
    if (!selectedCount) return
    if (await persist({ type: 'count/delete', countId: selectedCount.id })) closeConfirmation()
    else setDeleteError(true)
  }

  return (
    <Stack gap="md">
      {data.counts.length === 0 && (
        <Card p="lg" withBorder>
          <Text fw={700}>Пока нет замеров</Text>
          <Text size="sm" c="dimmed">Нажмите «+», чтобы добавить замер.</Text>
        </Card>
      )}
      <SimpleGrid cols={{ base: 1, sm: 2, md: 3 }} spacing={12}>
        {data.counts.slice().reverse().map((count) => {
          const { id, tripId, total, duration, createdAt } = count
          const title = tripTitle(data, tripId)
          const accent = tripColor(tripId)
          return (
            <Card key={id} p={0} withBorder style={{ minWidth: 0 }}>
              <Card.Section bg={accent} h={8} aria-hidden />
              <Stack p="md" gap="sm" style={{ flex: 1, overflowWrap: 'anywhere' }}>
                <Group gap="xs" align="flex-start" wrap="nowrap">
                  <Text component="h2" m={0} fz="1.125rem" fw={800} lh={1.2} style={{ flex: 1, minWidth: 0 }}>
                    {title}
                  </Text>
                  <CardActionsMenu label={`Действия с замером: ${title}, ${formatDate(createdAt)}`}
                    onEdit={() => setEditingCount(count)} onDelete={() => setSelectedCount(count)} />
                </Group>
                <Text>{wholeNumber.format(total)} чел. за {decimalNumber.format(duration)} с</Text>
                <Text c="dimmed" size="sm">{dateTime.format(new Date(createdAt))}</Text>
                <Divider mt="auto" />
                <Text fz="1.25rem" fw={700}>{decimalNumber.format(peoplePerMinute(count))} чел/мин</Text>
              </Stack>
            </Card>
          )
        })}
      </SimpleGrid>
      {editingCount && <CountEditDialog count={editingCount} onClose={() => setEditingCount(null)} />}
      <Modal opened={selectedCount !== null} onClose={closeConfirmation} title="Удалить замер?" centered size="sm">
        {selectedCount && (
          <Stack gap="md">
            <Text style={{ overflowWrap: 'anywhere' }}>
              Замер за {formatDate(selectedCount.createdAt)} в выезде «{tripTitle(data, selectedCount.tripId)}» будет удалён.
            </Text>
            {deleteError && <Alert role="alert" color="danger">Не удалось удалить замер. Попробуйте ещё раз.</Alert>}
            <Group justify="flex-end">
              <Button variant="default" onClick={closeConfirmation} data-autofocus>Отмена</Button>
              <Button color="danger" onClick={confirmDelete}>Удалить</Button>
            </Group>
          </Stack>
        )}
      </Modal>
    </Stack>
  )
}
