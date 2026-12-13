import { ActionIcon, Menu } from '@mantine/core'
import { IconDotsVertical, IconPencil, IconTrash } from '@tabler/icons-react'
import { PRIMARY } from '../theme/theme'

interface CardActionsMenuProps {
  label: string
  onDelete: () => void
  onEdit?: () => void
}

export function CardActionsMenu({ label, onDelete, onEdit }: CardActionsMenuProps) {
  return (
    <Menu position="bottom-end" radius="md" withinPortal>
      <Menu.Target>
        <ActionIcon variant="subtle" size={44} aria-label={label} style={{ zIndex: 2, flexShrink: 0 }}>
          <IconDotsVertical size={20} aria-hidden />
        </ActionIcon>
      </Menu.Target>
      <Menu.Dropdown>
        {onEdit && (
          <Menu.Item leftSection={<IconPencil size={16} color={PRIMARY} />} onClick={onEdit}>
            Редактировать
          </Menu.Item>
        )}
        <Menu.Item leftSection={<IconTrash size={16} />} color="danger" onClick={onDelete}>
          Удалить
        </Menu.Item>
      </Menu.Dropdown>
    </Menu>
  )
}
