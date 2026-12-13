import { Box, Combobox, Divider, Group, InputBase, useCombobox } from '@mantine/core'
import type { Trip } from '../types'
import { tripColor } from '../theme/tripColors'

interface TripFilterProps {
  trips: Trip[]
  value: string
  onChange: (id: string) => void
  onCreate: () => void
  onManage: () => void
}

export function TripFilter({ trips, value, onChange, onCreate, onManage }: TripFilterProps) {
  const store = useCombobox({
    onDropdownClose: () => store.resetSelectedOption(),
    onDropdownOpen: () => store.updateSelectedOptionIndex('active'),
  })
  const title = trips.find(({ id }) => id === value)?.title ?? 'Все выезды'

  return (
    <Combobox store={store} onOptionSubmit={(option) => {
      store.closeDropdown()
      if (option === 'create') onCreate()
      else if (option === 'manage') onManage()
      else onChange(option === 'all' ? 'all' : option.slice('trip:'.length))
    }}>
      <Combobox.Target targetType="button" withExpandedAttribute>
        <InputBase
          component="button"
          type="button"
          size="sm"
          label="Выезд"
          aria-label="Выезд"
          rightSection={<Combobox.Chevron />}
          rightSectionPointerEvents="none"
          onClick={() => store.toggleDropdown()}
        >
          <Box component="span" display="block" style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
            {title}
          </Box>
        </InputBase>
      </Combobox.Target>
      <Combobox.Dropdown>
        <Combobox.Options aria-label="Выезды и действия" mah={280} style={{ overflowY: 'auto' }}>
          <Combobox.Option value="all" active={value === 'all'}>Все выезды</Combobox.Option>
          {trips.map(({ id, title: optionTitle }) => (
            <Combobox.Option value={`trip:${id}`} key={id} active={value === id}>
              <Group gap={8} wrap="nowrap">
                <Box w={10} h={10} bg={tripColor(id)} aria-hidden style={{ borderRadius: '50%', flexShrink: 0 }} />
                <span style={{ overflowWrap: 'anywhere' }}>{optionTitle}</span>
              </Group>
            </Combobox.Option>
          ))}
          <Divider my={4} aria-hidden />
          <Combobox.Option value="create">+ Создать выезд</Combobox.Option>
          <Combobox.Option value="manage">Управление выездами</Combobox.Option>
        </Combobox.Options>
      </Combobox.Dropdown>
    </Combobox>
  )
}
