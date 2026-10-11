import { Box, Group, Text, rem } from '@mantine/core';
import type { ConnectionStatus } from '../hooks/useRoomSockets';

interface ConnectionDotProps {
  status: ConnectionStatus;
  withLabel?: boolean;
}

const META: Record<
  ConnectionStatus,
  { color: string; label: string; live: boolean }
> = {
  connected: { color: 'var(--mantine-color-teal-5)', label: 'Live', live: true },
  connecting: {
    color: 'var(--mantine-color-yellow-5)',
    label: 'Connecting',
    live: false,
  },
  disconnected: {
    color: 'var(--mantine-color-red-5)',
    label: 'Offline',
    live: false,
  },
};

/** Small live-status indicator: a colored dot (pulsing when connected). */
const ConnectionDot = ({ status, withLabel = true }: ConnectionDotProps) => {
  const meta = META[status];
  return (
    <Group gap={8} wrap="nowrap">
      <Box
        className={meta.live ? 'jb-live-dot' : undefined}
        w={rem(9)}
        h={rem(9)}
        style={{
          flex: '0 0 auto',
          borderRadius: '50%',
          backgroundColor: meta.color,
        }}
      />
      {withLabel && (
        <Text size="xs" fw={600} c="dimmed">
          {meta.label}
        </Text>
      )}
    </Group>
  );
};

export default ConnectionDot;
