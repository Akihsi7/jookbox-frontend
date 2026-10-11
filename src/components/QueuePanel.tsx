import {
  ActionIcon,
  Badge,
  Box,
  Card,
  Group,
  Image,
  ScrollArea,
  Skeleton,
  Stack,
  Text,
  ThemeIcon,
  Tooltip,
  rem,
} from '@mantine/core';
import { IconMusic, IconThumbUp, IconTrash } from '@tabler/icons-react';
import type { QueueItem } from '../types/api';
import { formatDuration } from '../utils/format';
import Equalizer from './Equalizer';

interface QueuePanelProps {
  items: QueueItem[];
  nowPlayingId?: string;
  playing: boolean;
  isLoading: boolean;
  onVote: (itemId: string, type: 'skip' | 'remove') => void;
}

const Thumb = ({ item }: { item: QueueItem }) =>
  item.thumbUrl ? (
    <Image
      src={item.thumbUrl}
      alt=""
      w={rem(72)}
      h={rem(48)}
      radius="sm"
      fit="cover"
      style={{ flex: '0 0 auto' }}
    />
  ) : (
    <ThemeIcon
      variant="light"
      color="gray"
      radius="sm"
      style={{ width: rem(72), height: rem(48), flex: '0 0 auto' }}
    >
      <IconMusic size={20} />
    </ThemeIcon>
  );

const QueuePanel = ({
  items,
  nowPlayingId,
  playing,
  isLoading,
  onVote,
}: QueuePanelProps) => {
  return (
    <Card withBorder padding="lg" radius="lg" shadow="md">
      <Group justify="space-between" mb="md">
        <Group gap="xs">
          <Text fw={700} size="md">
            Queue
          </Text>
          {!isLoading && (
            <Badge variant="light" color="gray" radius="sm">
              {items.length}
            </Badge>
          )}
        </Group>
      </Group>

      <ScrollArea.Autosize mah={rem(560)} type="auto" offsetScrollbars>
        <Stack gap="xs">
          {isLoading ? (
            Array.from({ length: 4 }).map((_, i) => (
              <Group key={i} gap="sm" wrap="nowrap" p="xs">
                <Skeleton height={48} width={72} radius="sm" />
                <Box style={{ flex: 1 }}>
                  <Skeleton height={12} width="80%" radius="xl" />
                  <Skeleton height={10} width="45%" radius="xl" mt={8} />
                </Box>
              </Group>
            ))
          ) : items.length ? (
            items.map((item) => {
              const isNow = item.id === nowPlayingId;
              return (
                <Box
                  key={item.id}
                  className="jb-row"
                  p="xs"
                  style={{
                    borderRadius: 'var(--mantine-radius-md)',
                    border: isNow
                      ? '1px solid var(--mantine-color-brand-6)'
                      : '1px solid transparent',
                    backgroundColor: isNow
                      ? 'color-mix(in srgb, var(--mantine-color-brand-6) 12%, transparent)'
                      : 'var(--mantine-color-default)',
                  }}
                >
                  <Group gap="sm" wrap="nowrap" align="flex-start">
                    <Box style={{ position: 'relative' }}>
                      <Thumb item={item} />
                      {isNow && (
                        <Box
                          style={{
                            position: 'absolute',
                            inset: 0,
                            borderRadius: 'var(--mantine-radius-sm)',
                            background: 'rgba(0,0,0,0.5)',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                          }}
                        >
                          <Equalizer animated={playing} size={16} />
                        </Box>
                      )}
                    </Box>

                    <Box style={{ flex: 1, minWidth: 0 }}>
                      <Text size="sm" fw={600} lineClamp={2} lh={1.3}>
                        {item.title}
                      </Text>
                      <Group gap={6} mt={4} wrap="nowrap">
                        <Text size="xs" c="dimmed" ff="monospace">
                          {formatDuration(item.durationSeconds)}
                        </Text>
                        <Text size="xs" c="dimmed" truncate>
                          · {item.addedBy ?? 'Unknown'}
                        </Text>
                      </Group>
                      {isNow ? (
                        <Badge
                          mt={6}
                          size="sm"
                          radius="sm"
                          color="brand"
                          variant="light"
                          leftSection={<Equalizer size={10} />}
                        >
                          Now playing
                        </Badge>
                      ) : (
                        item.status !== 'QUEUED' && (
                          <Badge
                            mt={6}
                            size="sm"
                            radius="sm"
                            color="gray"
                            variant="light"
                          >
                            {item.status.toLowerCase()}
                          </Badge>
                        )
                      )}
                    </Box>

                    <Group gap={4} wrap="nowrap">
                      <Tooltip label="Vote to skip" withArrow>
                        <ActionIcon
                          variant="subtle"
                          color="teal"
                          aria-label="Vote skip"
                          onClick={() => onVote(item.id, 'skip')}
                        >
                          <IconThumbUp size={17} />
                        </ActionIcon>
                      </Tooltip>
                      <Tooltip label="Vote to remove" withArrow>
                        <ActionIcon
                          variant="subtle"
                          color="red"
                          aria-label="Vote remove"
                          onClick={() => onVote(item.id, 'remove')}
                        >
                          <IconTrash size={17} />
                        </ActionIcon>
                      </Tooltip>
                    </Group>
                  </Group>
                </Box>
              );
            })
          ) : (
            <Stack align="center" gap="xs" py="xl">
              <ThemeIcon size={48} radius="xl" variant="light" color="gray">
                <IconMusic size={22} />
              </ThemeIcon>
              <Text c="dimmed" size="sm" ta="center">
                No songs queued yet.
              </Text>
            </Stack>
          )}
        </Stack>
      </ScrollArea.Autosize>
    </Card>
  );
};

export default QueuePanel;
