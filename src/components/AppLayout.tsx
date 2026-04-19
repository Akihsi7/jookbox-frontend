import type { ReactNode } from 'react';
import { AppShell, Box, Group, Text, ActionIcon, rem } from '@mantine/core';
import { IconMoonStars, IconSun } from '@tabler/icons-react';
import { useNavigate } from 'react-router-dom';
import { useMemo } from 'react';
import { useMantineColorScheme } from '@mantine/core';

interface AppLayoutProps {
  children: ReactNode;
}

const AppLayout = ({ children }: AppLayoutProps) => {
  const navigate = useNavigate();
  const { colorScheme, toggleColorScheme } = useMantineColorScheme();

  const ToggleIcon = useMemo(
    () => (colorScheme === 'dark' ? IconSun : IconMoonStars),
    [colorScheme],
  );

  return (
    <AppShell
      padding="lg"
      header={{
        height: 72,
      }}
    >
      <AppShell.Header
        withBorder
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          paddingInline: 'var(--mantine-spacing-xl)',
        }}
      >
        <Group gap="md" style={{ cursor: 'pointer' }} onClick={() => navigate('/')}>
          <Box
            w={rem(44)}
            h={rem(44)}
            style={{
              borderRadius: 'var(--mantine-radius-lg)',
              background:
                'linear-gradient(135deg, var(--mantine-color-blue-6), var(--mantine-color-indigo-6))',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontWeight: 700,
              color: 'white',
            }}
          >
            JX
          </Box>
          <Box>
            <Text fw={700} size="lg">
              jookbox
            </Text>
            <Text size="sm" c="dimmed">
              shared listening rooms
            </Text>
          </Box>
        </Group>
        <ActionIcon
          variant="subtle"
          size="lg"
          radius="md"
          aria-label="Toggle color scheme"
          onClick={() => toggleColorScheme()}
        >
          <ToggleIcon size={20} />
        </ActionIcon>
      </AppShell.Header>
      <AppShell.Main>{children}</AppShell.Main>
    </AppShell>
  );
};

export default AppLayout;
