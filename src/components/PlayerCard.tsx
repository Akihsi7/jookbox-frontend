import {
  ActionIcon,
  AspectRatio,
  Badge,
  Box,
  Button,
  Card,
  Group,
  Slider,
  Stack,
  Text,
  ThemeIcon,
  Tooltip,
  rem,
} from '@mantine/core';
import {
  IconMusic,
  IconPlayerPause,
  IconPlayerPlay,
  IconPlaylist,
} from '@tabler/icons-react';
import YouTube from 'react-youtube';
import type { QueueItem } from '../types/api';
import { formatDuration } from '../utils/format';
import Equalizer from './Equalizer';

const GUEST_TOOLTIP = 'Only the host controls playback';

interface PlayerCardProps {
  nowPlaying?: QueueItem;
  upNext?: QueueItem;
  playing: boolean;
  hasControl: boolean;
  sliderValue: number;
  durationSeconds: number;
  onPlayerReady: (event: { target: any }) => void;
  onStateChange: (event: { data: number }) => void;
  onSliderChange: (val: number) => void;
  onSliderChangeEnd: (val: number) => void;
  onPlay: () => void;
  onPause: () => void;
}

const PlayerCard = ({
  nowPlaying,
  upNext,
  playing,
  hasControl,
  sliderValue,
  durationSeconds,
  onPlayerReady,
  onStateChange,
  onSliderChange,
  onSliderChangeEnd,
  onPlay,
  onPause,
}: PlayerCardProps) => {
  const sliderMax = Math.max(durationSeconds, 1);

  return (
    <Card withBorder padding="lg" radius="lg" shadow="md">
      <Stack gap="lg">
        <Group justify="space-between" align="center">
          <Group gap="xs">
            <Text
              size="xs"
              fw={700}
              c="dimmed"
              tt="uppercase"
              style={{ letterSpacing: '0.1em' }}
            >
              Now playing
            </Text>
          </Group>
          {nowPlaying && (
            <Badge
              size="lg"
              radius="md"
              variant={playing ? 'filled' : 'light'}
              color={playing ? 'teal' : 'gray'}
              leftSection={
                playing ? (
                  <Equalizer size={12} color="white" />
                ) : (
                  <IconPlayerPause size={13} />
                )
              }
            >
              {playing ? 'Live' : 'Paused'}
            </Badge>
          )}
        </Group>

        {nowPlaying ? (
          <>
            <Box
              style={{
                borderRadius: 'var(--mantine-radius-lg)',
                overflow: 'hidden',
                border: '1px solid var(--mantine-color-default-border)',
                backgroundColor: '#000',
                position: 'relative',
              }}
            >
              <AspectRatio ratio={16 / 9}>
                <YouTube
                  videoId={nowPlaying.videoId}
                  style={{ width: '100%', height: '100%' }}
                  iframeClassName="jb-yt-iframe"
                  opts={{
                    width: '100%',
                    height: '100%',
                    playerVars: {
                      autoplay: 0,
                      controls: 0,
                      disablekb: 1,
                      modestbranding: 1,
                      rel: 0,
                    },
                  }}
                  onReady={onPlayerReady}
                  onStateChange={onStateChange}
                />
              </AspectRatio>
              {/* Click shield: playback is controlled only via the transport
                  buttons — direct iframe clicks would pause one member's
                  player locally and drift it out of sync. */}
              <Box
                style={{
                  position: 'absolute',
                  inset: 0,
                  zIndex: 2,
                }}
              />
            </Box>

            <Box>
              <Text fw={700} size="lg" lineClamp={2} lh={1.25}>
                {nowPlaying.title}
              </Text>
              <Text c="dimmed" size="sm" mt={4}>
                Added by {nowPlaying.addedBy ?? 'Unknown'} ·{' '}
                {formatDuration(nowPlaying.durationSeconds)}
              </Text>
            </Box>

            {/* Transport row: [play/pause] [elapsed] ——slider—— [total] */}
            <Group gap="sm" wrap="nowrap" align="center">
              <Tooltip
                label={
                  hasControl ? (playing ? 'Pause' : 'Play / resume') : GUEST_TOOLTIP
                }
                withArrow
              >
                <ActionIcon
                  size={48}
                  radius="xl"
                  variant="filled"
                  color="brand"
                  onClick={playing ? onPause : onPlay}
                  disabled={!hasControl}
                  aria-label={playing ? 'Pause' : 'Play'}
                  style={{ flex: '0 0 auto' }}
                >
                  {playing ? (
                    <IconPlayerPause size={22} />
                  ) : (
                    <IconPlayerPlay size={22} />
                  )}
                </ActionIcon>
              </Tooltip>
              <Text size="xs" c="dimmed" ff="monospace" ta="right">
                {formatDuration(sliderValue)}
              </Text>
              <Slider
                min={0}
                max={sliderMax}
                value={Math.min(sliderValue, sliderMax)}
                step={1}
                size="sm"
                color="brand"
                onChange={onSliderChange}
                onChangeEnd={onSliderChangeEnd}
                label={(value) => formatDuration(value)}
                disabled={!hasControl}
                thumbSize={hasControl ? 14 : 0}
                style={{ flex: 1 }}
              />
              <Text size="xs" c="dimmed" ff="monospace">
                {formatDuration(durationSeconds)}
              </Text>
            </Group>
          </>
        ) : (
          <Stack align="center" gap="md" py={rem(56)}>
            <ThemeIcon
              size={72}
              radius="xl"
              variant="light"
              color="brand"
            >
              <IconMusic size={34} />
            </ThemeIcon>
            <Stack align="center" gap={4}>
              <Text fw={700} size="lg">
                Queue a track to get started
              </Text>
              <Text c="dimmed" size="sm" ta="center" maw={360}>
                Search YouTube on the right and add something to the shared
                queue — playback stays in sync for everyone.
              </Text>
            </Stack>
            {upNext && (
              <Card
                withBorder
                radius="md"
                padding="sm"
                w="100%"
                maw={420}
                bg="var(--mantine-color-default)"
              >
                <Group gap="sm" wrap="nowrap">
                  <ThemeIcon variant="light" color="brand" radius="md">
                    <IconPlaylist size={18} />
                  </ThemeIcon>
                  <Box style={{ flex: 1, minWidth: 0 }}>
                    <Text size="xs" c="dimmed" fw={600}>
                      Up next
                    </Text>
                    <Text size="sm" fw={600} lineClamp={1}>
                      {upNext.title}
                    </Text>
                  </Box>
                  <Text size="xs" c="dimmed" ff="monospace">
                    {formatDuration(upNext.durationSeconds)}
                  </Text>
                </Group>
              </Card>
            )}
            {hasControl && upNext && (
              <Button
                leftSection={<IconPlayerPlay size={18} />}
                onClick={onPlay}
                radius="xl"
              >
                Start playback
              </Button>
            )}
          </Stack>
        )}
      </Stack>
    </Card>
  );
};

export default PlayerCard;
