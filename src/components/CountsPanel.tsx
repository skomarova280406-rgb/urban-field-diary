import { useState } from 'react'
import { Alert, Button, Card, Group, Modal, SimpleGrid, Stack, Text } from '@mantine/core'
import { formatDate } from '../lib/format'
import { useApp } from '../state/AppContext'
import { tripTitle } from '../state/selectors'
import { tripColor } from '../theme/tripColors'
import type { FlowCount } from '../types'
import { peoplePerHour } from '../lib/counts'
import { DISPLAY_FONT } from '../theme/theme'
import { CountEditDialog } from './CountEditDialog'
import { CardActionsMenu } from './CardActionsMenu'

const wholeNumber = new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 0 })
const dateTime = new Intl.DateTimeFormat('ru-RU', { dateStyle: 'medium', timeStyle: 'short' })
const decimalNumber = new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 3 })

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
      <SimpleGrid cols={{ base: 1, sm: 2, md: 3 }} spacing={12} style={{ gridAutoRows: '1fr' }}>
        {data.counts.slice().reverse().map((count) => {
          const { id, tripId, total, duration, createdAt } = count
          const title = tripTitle(data, tripId)
          const accent = tripColor(tripId)
          const estimate = peoplePerHour(count)
          return (
            <Card component="article" key={id} p={0} bg={accent} style={{ minWidth: 0 }}>
              <Stack p="md" gap="xs" style={{ flex: 1, overflowWrap: 'anywhere' }}>
                <Group gap="xs" align="center" wrap="nowrap">
                  <Text component="h2" m={0} fz="1rem" fw={800} lh={1.2} lineClamp={2} style={{ flex: 1, minWidth: 0 }}>
                    {title}
                  </Text>
                  <CardActionsMenu label={`Действия с замером: ${title}, ${formatDate(createdAt)}`}
                    onEdit={() => setEditingCount(count)} onDelete={() => setSelectedCount(count)} />
                </Group>
                {estimate === null ? (
                  <Text fw={600}>Нет расчёта</Text>
                ) : (
                  <Text lh={1.2}>
                    <Text component="span" ff={DISPLAY_FONT} fz="clamp(1.8rem, 4vw, 2.45rem)" fw={400}>
                      {wholeNumber.format(estimate)}
                    </Text>{' '}<Text component="span" size="sm">чел/час</Text>
                  </Text>
                )}
                <Stack gap={2} mt="auto">
                  <Text size="sm">{wholeNumber.format(total)} чел. за {Number.isFinite(duration) && duration > 0 ? `${decimalNumber.format(duration)} с` : '—'}</Text>
                  <Text c="dimmed" size="xs">{dateTime.format(new Date(createdAt))}</Text>
                </Stack>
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
