import type { ReactNode } from 'react';
import { AppShell, Container, Group, Tooltip, ActionIcon } from '@mantine/core';
import { IconMoonStars, IconSun } from '@tabler/icons-react';
import { useNavigate } from 'react-router-dom';
import { useMemo } from 'react';
import { useMantineColorScheme } from '@mantine/core';
import Brand from './Brand';
import RoomHeaderControls from './RoomHeaderControls';
import { useRoomHeader } from './RoomHeaderContext';

interface AppLayoutProps {
  children: ReactNode;
}

const AppLayout = ({ children }: AppLayoutProps) => {
  const navigate = useNavigate();
  const { colorScheme, toggleColorScheme } = useMantineColorScheme();
  const { data: roomHeader } = useRoomHeader();

  const ToggleIcon = useMemo(
    () => (colorScheme === 'dark' ? IconSun : IconMoonStars),
    [colorScheme],
  );

  return (
    <AppShell padding={0} header={{ height: 68 }}>
      <AppShell.Header
        withBorder
        style={{
          display: 'flex',
          alignItems: 'center',
          backgroundColor:
            'color-mix(in srgb, var(--mantine-color-body) 78%, transparent)',
          backdropFilter: 'blur(12px)',
          WebkitBackdropFilter: 'blur(12px)',
        }}
      >
        <Container size="xl" w="100%" px="lg">
          <Group justify="space-between" wrap="nowrap">
            <Brand onClick={() => navigate('/')} showTagline={!roomHeader} />
            <Group gap="sm" wrap="nowrap">
              {roomHeader && <RoomHeaderControls {...roomHeader} />}
              <Tooltip
                label={colorScheme === 'dark' ? 'Light mode' : 'Dark mode'}
                withArrow
              >
                <ActionIcon
                  variant="default"
                  size="lg"
                  radius="md"
                  aria-label="Toggle color scheme"
                  onClick={() => toggleColorScheme()}
                >
                  <ToggleIcon size={18} />
                </ActionIcon>
              </Tooltip>
            </Group>
          </Group>
        </Container>
      </AppShell.Header>
      <AppShell.Main>
        <Container size="xl" py="xl" px="lg">
          {children}
        </Container>
      </AppShell.Main>
    </AppShell>
  );
};

export default AppLayout;
