import {
  Badge,
  Box,
  Button,
  Card,
  Grid,
  Group,
  Stack,
  Text,
  TextInput,
  ThemeIcon,
  Title,
  rem,
} from '@mantine/core';
import { notifications } from '@mantine/notifications';
import {
  IconArrowRight,
  IconBroadcast,
  IconLogin2,
  IconPlaylist,
  IconSparkles,
  IconUsersGroup,
} from '@tabler/icons-react';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { roomsApi } from '../api/client';
import { useMembershipStore } from '../store/membership';

const FEATURES = [
  { icon: IconBroadcast, label: 'Perfectly synced playback' },
  { icon: IconPlaylist, label: 'A shared, live queue' },
  { icon: IconUsersGroup, label: 'Vote to skip together' },
];

const LandingPage = () => {
  const [hostName, setHostName] = useState('');
  const [roomCode, setRoomCode] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [isCreating, setIsCreating] = useState(false);
  const [isJoining, setIsJoining] = useState(false);
  const navigate = useNavigate();
  const setMembership = useMembershipStore((state) => state.setMembership);

  const handleCreate = async () => {
    if (!hostName.trim()) {
      notifications.show({
        title: 'Host name required',
        message: 'Please enter a display name to host.',
        color: 'yellow',
      });
      return;
    }
    setIsCreating(true);
    try {
      const membership = await roomsApi.createRoom({
        hostDisplayName: hostName.trim(),
      });
      setMembership(membership);
      navigate(`/room/${membership.roomCode}`);
      notifications.show({
        title: 'Room created',
        message: `Share code ${membership.roomCode} with your crew.`,
        color: 'green',
      });
    } catch (error: any) {
      notifications.show({
        title: 'Failed to create room',
        message: error?.response?.data?.message ?? 'Unexpected error',
        color: 'red',
      });
    } finally {
      setIsCreating(false);
    }
  };

  const handleJoin = async () => {
    if (!roomCode.trim() || !displayName.trim()) {
      notifications.show({
        title: 'Room code & display name required',
        message: 'Make sure both fields are filled in.',
        color: 'yellow',
      });
      return;
    }
    setIsJoining(true);
    try {
      const membership = await roomsApi.joinRoom(roomCode.trim(), {
        displayName: displayName.trim(),
      });
      setMembership(membership);
      navigate(`/room/${membership.roomCode}`);
      notifications.show({
        title: 'Joined room',
        message: 'Welcome to the session!',
        color: 'green',
      });
    } catch (error: any) {
      notifications.show({
        title: 'Failed to join room',
        message: error?.response?.data?.message ?? 'Unexpected error',
        color: 'red',
      });
    } finally {
      setIsJoining(false);
    }
  };

  return (
    <Stack gap={rem(56)} py="md">
      {/* Hero */}
      <Stack align="center" gap="lg" maw={760} mx="auto" ta="center">
        <Badge
          size="lg"
          radius="xl"
          variant="light"
          color="brand"
          leftSection={<IconSparkles size={14} />}
        >
          Watch-party for music
        </Badge>
        <Title
          order={1}
          style={{ letterSpacing: '-0.02em' }}
          fz={{ base: rem(34), sm: rem(48) }}
        >
          Play the soundtrack{' '}
          <Text
            component="span"
            inherit
            variant="gradient"
            gradient={{ from: 'brand.4', to: 'indigo.5', deg: 100 }}
          >
            together
          </Text>
          , in perfect sync.
        </Title>
        <Text c="dimmed" size="lg" maw={620}>
          Spin up a Jookbox, queue YouTube tracks, and every listener hears the
          same beat at the same moment — on any device.
        </Text>
        <Group gap="lg" justify="center" mt="xs">
          {FEATURES.map((feature) => (
            <Group key={feature.label} gap="xs" wrap="nowrap">
              <ThemeIcon
                variant="light"
                color="brand"
                radius="md"
                size="md"
              >
                <feature.icon size={16} />
              </ThemeIcon>
              <Text size="sm" c="dimmed">
                {feature.label}
              </Text>
            </Group>
          ))}
        </Group>
      </Stack>

      {/* Create / Join split */}
      <Grid gutter="xl" maw={920} mx="auto" w="100%">
        <Grid.Col span={{ base: 12, sm: 6 }}>
          <Card
            withBorder
            padding="xl"
            radius="lg"
            shadow="md"
            h="100%"
            style={{ display: 'flex', flexDirection: 'column' }}
          >
            <Stack gap="md" style={{ flex: 1 }}>
              <Group gap="sm">
                <ThemeIcon variant="light" color="brand" radius="md" size="xl">
                  <IconBroadcast size={22} />
                </ThemeIcon>
                <Box>
                  <Title order={3}>Host a room</Title>
                  <Text c="dimmed" size="sm">
                    Get a shareable code and full playback control.
                  </Text>
                </Box>
              </Group>
              <TextInput
                label="Display name"
                placeholder="DJ Alex"
                size="md"
                value={hostName}
                onChange={(event) => setHostName(event.currentTarget.value)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter') handleCreate();
                }}
                required
              />
              <Button
                size="md"
                mt="auto"
                fullWidth
                rightSection={<IconArrowRight size={18} />}
                onClick={handleCreate}
                loading={isCreating}
              >
                Create room
              </Button>
            </Stack>
          </Card>
        </Grid.Col>

        <Grid.Col span={{ base: 12, sm: 6 }}>
          <Card
            withBorder
            padding="xl"
            radius="lg"
            shadow="md"
            h="100%"
            style={{ display: 'flex', flexDirection: 'column' }}
          >
            <Stack gap="md" style={{ flex: 1 }}>
              <Group gap="sm">
                <ThemeIcon variant="light" color="indigo" radius="md" size="xl">
                  <IconLogin2 size={22} />
                </ThemeIcon>
                <Box>
                  <Title order={3}>Join a room</Title>
                  <Text c="dimmed" size="sm">
                    Enter a host&apos;s code to jump into the queue.
                  </Text>
                </Box>
              </Group>
              <TextInput
                label="Room code"
                placeholder="e.g. QDF4K2"
                size="md"
                ff="monospace"
                value={roomCode}
                onChange={(event) =>
                  setRoomCode(event.currentTarget.value.toUpperCase())
                }
                onKeyDown={(event) => {
                  if (event.key === 'Enter') handleJoin();
                }}
                required
              />
              <TextInput
                label="Display name"
                placeholder="Your name"
                size="md"
                value={displayName}
                onChange={(event) => setDisplayName(event.currentTarget.value)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter') handleJoin();
                }}
                required
              />
              <Button
                size="md"
                mt="auto"
                fullWidth
                variant="light"
                color="indigo"
                rightSection={<IconArrowRight size={18} />}
                onClick={handleJoin}
                loading={isJoining}
              >
                Join room
              </Button>
            </Stack>
          </Card>
        </Grid.Col>
      </Grid>
    </Stack>
  );
};

export default LandingPage;
