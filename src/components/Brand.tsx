import { Box, Group, Text, rem } from '@mantine/core';
import { IconMusicHeart } from '@tabler/icons-react';

interface BrandProps {
  onClick?: () => void;
  showTagline?: boolean;
}

/** Jookbox wordmark: gradient icon tile + name. */
const Brand = ({ onClick, showTagline = true }: BrandProps) => (
  <Group
    gap="sm"
    wrap="nowrap"
    onClick={onClick}
    style={{ cursor: onClick ? 'pointer' : 'default' }}
  >
    <Box
      w={rem(40)}
      h={rem(40)}
      style={{
        flex: '0 0 auto',
        borderRadius: 'var(--mantine-radius-md)',
        background:
          'linear-gradient(135deg, var(--mantine-color-brand-5), var(--mantine-color-indigo-7))',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        color: 'white',
        boxShadow: '0 6px 18px -6px rgba(118, 66, 233, 0.7)',
      }}
    >
      <IconMusicHeart size={22} stroke={2} />
    </Box>
    <Box>
      <Text
        fw={800}
        size="lg"
        lh={1.1}
        style={{ letterSpacing: '-0.02em' }}
      >
        Jookbox
      </Text>
      {showTagline && (
        <Text size="xs" c="dimmed" lh={1.1}>
          shared listening rooms
        </Text>
      )}
    </Box>
  </Group>
);

export default Brand;
