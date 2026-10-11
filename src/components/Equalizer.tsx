import { Box, rem } from '@mantine/core';

interface EqualizerProps {
  /** When false the bars hold still (paused). */
  animated?: boolean;
  color?: string;
  size?: number;
}

const DELAYS = ['0ms', '220ms', '120ms', '360ms'];

/** Four animated bars used to mark the now-playing track. */
const Equalizer = ({
  animated = true,
  color = 'var(--mantine-color-teal-4)',
  size = 16,
}: EqualizerProps) => (
  <Box
    style={{
      display: 'flex',
      alignItems: 'flex-end',
      gap: rem(2),
      height: rem(size),
    }}
    aria-hidden
  >
    {DELAYS.map((delay, i) => (
      <Box
        key={i}
        className={animated ? 'jb-eq-bar' : undefined}
        style={{
          width: rem(3),
          height: '100%',
          borderRadius: rem(2),
          backgroundColor: color,
          transform: animated ? undefined : 'scaleY(0.4)',
          transformOrigin: 'bottom',
          animationDelay: delay,
        }}
      />
    ))}
  </Box>
);

export default Equalizer;
