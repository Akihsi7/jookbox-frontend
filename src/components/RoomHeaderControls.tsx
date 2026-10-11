import { Badge, Button, Group, Text, Tooltip, UnstyledButton } from '@mantine/core';
import { useClipboard } from '@mantine/hooks';
import { notifications } from '@mantine/notifications';
import { IconCheck, IconCopy, IconLogout } from '@tabler/icons-react';
import ConnectionDot from './ConnectionDot';
import type { RoomHeaderData } from './RoomHeaderContext';

/**
 * Room-specific header controls: copyable room-code chip, role badge, live
 * connection dot, and Leave. Rendered inside the persistent AppLayout header.
 */
const RoomHeaderControls = ({
  roomCode,
  role,
  connectionStatus,
  onLeave,
}: RoomHeaderData) => {
  const clipboard = useClipboard({ timeout: 1200 });
  const isHost = role === 'HOST';

  const handleCopy = () => {
    clipboard.copy(roomCode);
    notifications.show({
      title: 'Room code copied',
      message: `Share ${roomCode} with your crew.`,
      color: 'brand',
    });
  };

  return (
    <Group gap="sm" wrap="nowrap">
      <Tooltip label="Click to copy room code" withArrow>
        <UnstyledButton
          onClick={handleCopy}
          className="jb-copy-chip"
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 8,
            paddingInline: 'var(--mantine-spacing-sm)',
            height: 34,
            borderRadius: 'var(--mantine-radius-md)',
            border: '1px solid var(--mantine-color-default-border)',
            backgroundColor: 'var(--mantine-color-default)',
          }}
        >
          <Text size="xs" c="dimmed" fw={600} visibleFrom="sm">
            ROOM
          </Text>
          <Text
            size="sm"
            fw={700}
            ff="monospace"
            style={{ letterSpacing: '0.08em' }}
          >
            {roomCode}
          </Text>
          {clipboard.copied ? (
            <IconCheck size={15} color="var(--mantine-color-teal-5)" />
          ) : (
            <IconCopy size={15} style={{ opacity: 0.7 }} />
          )}
        </UnstyledButton>
      </Tooltip>

      <Badge
        variant={isHost ? 'filled' : 'light'}
        color={isHost ? 'brand' : 'gray'}
        size="lg"
        radius="md"
        visibleFrom="xs"
      >
        {isHost ? 'Host' : 'Guest'}
      </Badge>

      <Group visibleFrom="sm">
        <ConnectionDot status={connectionStatus} />
      </Group>

      <Button
        variant="light"
        color="red"
        size="sm"
        leftSection={<IconLogout size={16} />}
        onClick={onLeave}
      >
        Leave
      </Button>
    </Group>
  );
};

export default RoomHeaderControls;
