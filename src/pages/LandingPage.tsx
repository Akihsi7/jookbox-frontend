import {
  Button,
  Card,
  Grid,
  Group,
  Stack,
  Text,
  TextInput,
  Title,
} from '@mantine/core';
import { notifications } from '@mantine/notifications';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { roomsApi } from '../api/client';
import { useMembershipStore } from '../store/membership';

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
    <Stack gap="xl">
      <Stack align="center" gap="sm">
        <Title order={1} ta="center" fw={800}>
          Host the soundtrack with friends
        </Title>
        <Text c="dimmed" ta="center" size="lg" maw={640}>
          Create a jookbox, add YouTube tracks, and keep every listener in sync
          across any device.
        </Text>
      </Stack>
      <Grid gutter="xl">
        <Grid.Col span={{ base: 12, lg: 6 }}>
          <Card shadow="sm" padding="lg" radius="lg" withBorder>
            <Stack gap="sm">
              <Group justify="space-between">
                <div>
                  <Title order={3}>Create a room</Title>
                  <Text c="dimmed" size="sm">
                    You&apos;ll get a shareable code and full playback control.
                  </Text>
                </div>
              </Group>
              <TextInput
                label="Display name"
                placeholder="DJ Alex"
                value={hostName}
                onChange={(event) => setHostName(event.currentTarget.value)}
                required
              />
              <Button size="lg" onClick={handleCreate} loading={isCreating}>
                Create room
              </Button>
            </Stack>
          </Card>
        </Grid.Col>
        <Grid.Col span={{ base: 12, lg: 6 }}>
          <Card shadow="sm" padding="lg" radius="lg" withBorder>
            <Stack gap="sm">
              <Title order={3}>Join a room</Title>
              <Text c="dimmed" size="sm">
                Enter the room code shared by the host to jump into the queue.
              </Text>
              <TextInput
                label="Room code"
                placeholder="e.g. QDF4K2"
                value={roomCode}
                onChange={(event) =>
                  setRoomCode(event.currentTarget.value.toUpperCase())
                }
                required
              />
              <TextInput
                label="Display name"
                placeholder="Your name"
                value={displayName}
                onChange={(event) => setDisplayName(event.currentTarget.value)}
                required
              />
              <Button
                size="lg"
                color="teal"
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
