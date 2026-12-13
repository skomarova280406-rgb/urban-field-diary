import { Alert, Button, Center, Stack } from '@mantine/core'
import { CREAM } from '../theme/theme'

export function CloudLoadError({ onRetry }: { onRetry: () => void }) {
  return (
    <Center mih="100dvh" bg={CREAM} p="md">
      <Stack maw={420} w="100%">
        <Alert role="alert" color="danger">Не удалось загрузить облачный дневник. Проверьте подключение и попробуйте ещё раз.</Alert>
        <Button onClick={onRetry}>Повторить попытку</Button>
      </Stack>
    </Center>
  )
}
