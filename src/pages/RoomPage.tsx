import {
  ActionIcon,
  Badge,
  Button,
  Card,
  Divider,
  Grid,
  Group,
  Paper,
  ScrollArea,
  Slider,
  Stack,
  Text,
  TextInput,
  Title,
} from '@mantine/core';
import { notifications } from '@mantine/notifications';
import {
  IconPlayerPause,
  IconPlayerPlay,
  IconTrash,
  IconThumbUp,
  IconLogout,
} from '@tabler/icons-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import YouTube from 'react-youtube';
import { queueApi, playbackApi, voteApi } from '../api/client';
import { useMembershipStore } from '../store/membership';
import type {
  PlaybackStateResponse,
  QueueResponse,
} from '../types/api';
import { useRoomSockets } from '../hooks/useRoomSockets';
import { getYoutubeApiKey } from '../utils/env';

const formatDuration = (seconds: number) => {
  const minutes = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${minutes}:${secs.toString().padStart(2, '0')}`;
};

const RoomPage = () => {
  const { roomCode = '' } = useParams();
  const membership = useMembershipStore((state) => state.memberships[roomCode]);
  const clearMembership = useMembershipStore((state) => state.clearMembership);
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [searchTerm, setSearchTerm] = useState('');
  const [searching, setSearching] = useState(false);
  const [results, setResults] = useState<
    { videoId: string; title: string; thumbUrl?: string; durationSeconds: number }[]
  >([]);
  const playerRef = useRef<any>(null);
  const [playerReady, setPlayerReady] = useState(false);
  const [positionSeconds, setPositionSeconds] = useState(0);
  const [durationSeconds, setDurationSeconds] = useState(0);

  // Separate state to track slider position while dragging (prevents jumping)
  const [dragPositionSeconds, setDragPositionSeconds] = useState(0);
  // Use BOTH state (for re-renders) and ref (for synchronous checks)
  const [isDragging, setIsDragging] = useState(false);
  const isDraggingRef = useRef(false);
  const [recentlySeeked, setRecentlySeeked] = useState(false);
  const recentlySeekedRef = useRef(false); // Ref for closure issue in interval
  const seekTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastItemIdRef = useRef<string | null>(null);

  useEffect(() => {
    if (!membership) {
      notifications.show({
        title: 'Missing room access',
        message: 'Join from the landing page to receive a token.',
        color: 'yellow',
      });
      navigate('/');
    }
  }, [membership, navigate]);

  const queueQuery = useQuery<QueueResponse>({
    queryKey: ['queue', roomCode],
    queryFn: () => queueApi.getQueue(roomCode, membership!.token),
    enabled: !!membership,
  });

  const playbackQuery = useQuery<PlaybackStateResponse | null>({
    queryKey: ['playback', roomCode],
    queryFn: () => playbackApi.getState(roomCode, membership!.token),
    enabled: !!membership,
  });

  const nowPlaying = useMemo(() => {
    if (!queueQuery.data?.items?.length) return undefined;
    const currentId = playbackQuery.data?.nowPlayingQueueItemId;
    if (!currentId) return queueQuery.data.items[0];
    return queueQuery.data.items.find((item) => item.id === currentId);
  }, [playbackQuery.data, queueQuery.data]);

  useEffect(() => {
    if (nowPlaying) {
      if (nowPlaying.id !== lastItemIdRef.current) {
        setDurationSeconds(nowPlaying.durationSeconds || 0);
        setPositionSeconds(0);
        setDragPositionSeconds(0);
        lastItemIdRef.current = nowPlaying.id;
      }
    }
  }, [nowPlaying]);

  // Keep dragPositionSeconds in sync with positionSeconds when NOT dragging
  // CRITICAL: Use ref for isDragging (synchronous) and state for recentlySeeked
  useEffect(() => {
    if (!isDraggingRef.current && !recentlySeeked) {
      setDragPositionSeconds(positionSeconds);
    }
  }, [positionSeconds, recentlySeeked]);

  useRoomSockets({
    roomCode,
    token: membership?.token ?? '',
    onQueueMessage: (payload) => {
      queryClient.setQueryData(['queue', roomCode], payload);
    },
    onPlaybackMessage: (payload) => {
      queryClient.setQueryData(['playback', roomCode], payload);
    },
  });

  // Polling effect - don't even create interval when dragging or recently seeked
  useEffect(() => {
    if (playerRef.current && playerReady && !isDragging && !recentlySeeked) {
      console.log('[POLLING] Starting interval');
      const id = setInterval(() => {
        // Double-check refs for safety
        if (isDraggingRef.current || recentlySeekedRef.current) {
          console.log('[POLLING] Blocked - isDragging:', isDraggingRef.current, 'recentlySeeked:', recentlySeekedRef.current);
          return;
        }

        const pos = playerRef.current?.getCurrentTime?.();
        if (typeof pos === 'number' && !Number.isNaN(pos)) {
          console.log('[POLLING] Updating position to:', pos);
          setPositionSeconds(pos);
        }
        const dur = playerRef.current?.getDuration?.();
        if (typeof dur === 'number' && dur > 0 && !Number.isNaN(dur)) {
          setDurationSeconds(dur);
        }
      }, 1000);
      return () => {
        console.log('[POLLING] Stopping interval');
        clearInterval(id);
      };
    } else {
      console.log('[POLLING] NOT starting interval - isDragging:', isDragging, 'recentlySeeked:', recentlySeeked);
    }
    return () => { };
  }, [playerReady, isDragging, recentlySeeked]);

  const handlePlayback = async (action: 'play' | 'pause') => {
    try {
      if (action === 'play') {
        if (!nowPlaying) {
          notifications.show({
            title: 'Queue empty',
            message: 'Add a track before starting playback.',
            color: 'yellow',
          });
          return;
        }
        if (!membership.capabilities.includes('PLAYBACK_CONTROL')) {
          notifications.show({
            title: 'No playback permission',
            message: 'Host or granted users can control playback.',
            color: 'yellow',
          });
          return;
        }
        await playbackApi.play(roomCode, membership!.token, {
          queueItemId: nowPlaying.id,
          positionMs: 0,
        });
      } else {
        if (!membership.capabilities.includes('PLAYBACK_CONTROL')) {
          notifications.show({
            title: 'No playback permission',
            message: 'Host or granted users can control playback.',
            color: 'yellow',
          });
          return;
        }
        await playbackApi.pause(roomCode, membership!.token);
      }
      if (playerRef.current && playerReady) {
        if (action === 'play') {
          playerRef.current.playVideo();
        } else {
          playerRef.current.pauseVideo();
        }
      }
    } catch (error: any) {
      notifications.show({
        title: 'Playback error',
        message: error?.response?.data?.message ?? 'Unexpected error',
        color: 'red',
      });
    }
  };

  const handleVote = async (itemId: string, type: 'skip' | 'remove') => {
    try {
      if (type === 'skip') {
        await voteApi.voteSkip(roomCode, membership!.token, itemId);
      } else {
        await voteApi.voteRemove(roomCode, membership!.token, itemId);
      }
      notifications.show({
        title: 'Vote submitted',
        message: 'Thanks for keeping the vibes aligned.',
        color: 'green',
      });
    } catch (error: any) {
      notifications.show({
        title: 'Vote failed',
        message: error?.response?.data?.message ?? 'Unexpected error',
        color: 'red',
      });
    }
  };

  const parseIsoDurationToSeconds = (iso: string) => {
    const match = /PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/.exec(iso);
    if (!match) return 0;
    const hours = Number(match[1] || 0);
    const minutes = Number(match[2] || 0);
    const seconds = Number(match[3] || 0);
    return hours * 3600 + minutes * 60 + seconds;
  };

  const handleSearch = async () => {
    const apiKey = getYoutubeApiKey();
    if (!apiKey) {
      notifications.show({
        title: 'YouTube API key required',
        message: 'Set VITE_YOUTUBE_API_KEY in the frontend .env to enable search.',
        color: 'yellow',
      });
      return;
    }
    if (!searchTerm.trim()) {
      notifications.show({
        title: 'Enter a search term',
        message: 'Type a song or artist to search YouTube.',
        color: 'yellow',
      });
      return;
    }
    setSearching(true);
    try {
      const searchResp = await fetch(
        `https://www.googleapis.com/youtube/v3/search?part=snippet&type=video&maxResults=6&q=${encodeURIComponent(
          searchTerm.trim(),
        )}&key=${apiKey}`,
      );
      const searchJson = await searchResp.json();
      const ids: string[] = (searchJson.items || []).map((item: any) => item.id.videoId);
      if (!ids.length) {
        setResults([]);
        notifications.show({
          title: 'No results',
          message: 'Try a different search term.',
          color: 'yellow',
        });
        return;
      }
      const detailsResp = await fetch(
        `https://www.googleapis.com/youtube/v3/videos?part=contentDetails,snippet&id=${ids.join(
          ',',
        )}&key=${apiKey}`,
      );
      const detailsJson = await detailsResp.json();
      const mapped =
        (detailsJson.items || []).map((item: any) => ({
          videoId: item.id,
          title: item.snippet?.title ?? 'Untitled',
          thumbUrl: item.snippet?.thumbnails?.medium?.url,
          durationSeconds: parseIsoDurationToSeconds(item.contentDetails?.duration ?? 'PT0S'),
        })) || [];
      setResults(mapped);
    } catch (error: any) {
      notifications.show({
        title: 'Search failed',
        message: error?.message ?? 'Unexpected error',
        color: 'red',
      });
    } finally {
      setSearching(false);
    }
  };

  const handleAddResult = async (result: {
    videoId: string;
    title: string;
    thumbUrl?: string;
    durationSeconds: number;
  }) => {
    try {
      await queueApi.addItem(roomCode, membership!.token, {
        videoId: result.videoId,
        title: result.title,
        durationSeconds: result.durationSeconds || 1,
        thumbUrl: result.thumbUrl,
      });
      notifications.show({
        title: 'Added to queue',
        message: result.title,
        color: 'green',
      });
    } catch (error: any) {
      notifications.show({
        title: 'Failed to add track',
        message: error?.response?.data?.message ?? 'Unexpected error',
        color: 'red',
      });
    }
  };

  if (!membership) {
    return null;
  }

  return (
    <Stack gap="xl">
      <Group justify="space-between" align="flex-start">
        <div>
          <Title order={2}>Room {roomCode}</Title>
          <Text c="dimmed">Signed in as {membership.role.toLowerCase()}</Text>
        </div>
        <Group gap="sm">
          <Button
            variant="outline"
            color="red"
            leftSection={<IconLogout size={18} />}
            onClick={() => {
              clearMembership(roomCode);
              navigate('/');
            }}
          >
            Leave room
          </Button>
        </Group>
      </Group>

      <Grid gutter="xl">
        <Grid.Col span={{ base: 12, xl: 8 }}>
          <Stack gap="lg">
            <Card withBorder padding="lg" radius="lg">
              <Stack gap="md">
                <Group justify="space-between">
                  <Title order={4}>Now playing</Title>
                  {nowPlaying && (
                    <Badge color="green" size="lg">
                      {playbackQuery.data?.playing ? 'Live' : 'Paused'}
                    </Badge>
                  )}
                </Group>
                {nowPlaying ? (
                  <Stack gap="md">
                    <div>
                      <Text fw={600} size="lg">
                        {nowPlaying.title}
                      </Text>
                      <Text c="dimmed">
                        Added by {nowPlaying.addedBy ?? 'Unknown'} •{' '}
                        {formatDuration(nowPlaying.durationSeconds)}
                      </Text>
                    </div>
                    <Paper shadow="md" radius="md" withBorder>
                      <div style={{ position: 'relative' }}>
                        <div
                          style={{
                            position: 'absolute',
                            inset: 0,
                            zIndex: 2,
                            background: 'linear-gradient(180deg, rgba(0,0,0,0.05), rgba(0,0,0,0.15))',
                          }}
                        />
                        <YouTube
                          videoId={nowPlaying.videoId}
                          opts={{
                            width: '100%',
                            playerVars: {
                              autoplay: 0,
                              controls: 0,
                              disablekb: 1,
                              modestbranding: 1,
                              rel: 0,
                            },
                          }}
                          onReady={(event) => {
                            playerRef.current = event.target;
                            setPlayerReady(true);
                          }}
                          onStateChange={(event) => {
                            if (event.data === 0 && playerReady && nowPlaying) {
                              const items = queueQuery.data?.items || [];
                              const currentIndex = items.findIndex((i) => i.id === nowPlaying.id);
                              const next = currentIndex >= 0 ? items[currentIndex + 1] : undefined;
                              queueApi
                                .removeItem(roomCode, membership!.token, nowPlaying.id)
                                .catch(() => { });
                              if (next) {
                                playbackApi
                                  .play(roomCode, membership!.token, {
                                    queueItemId: next.id,
                                    positionMs: 0,
                                  })
                                  .catch(() => { });
                                playerRef.current?.seekTo?.(0, true);
                                playerRef.current?.playVideo?.();
                              }
                              queueQuery.refetch().catch(() => { });
                            }
                          }}
                        />
                      </div>
                    </Paper>
                    <Stack gap="xs">
                      <div
                        onMouseDown={() => {
                          if (membership.capabilities.includes('PLAYBACK_CONTROL')) {
                            console.log('[SLIDER] MouseDown - Starting drag at position:', positionSeconds);
                            // Set BOTH ref (synchronous) and state (triggers re-render)
                            isDraggingRef.current = true;
                            setIsDragging(true);
                            setDragPositionSeconds(positionSeconds);
                          }
                        }}
                        onTouchStart={() => {
                          if (membership.capabilities.includes('PLAYBACK_CONTROL')) {
                            console.log('[SLIDER] TouchStart - Starting drag at position:', positionSeconds);
                            isDraggingRef.current = true;
                            setIsDragging(true);
                            setDragPositionSeconds(positionSeconds);
                          }
                        }}
                      >
                        <Slider
                          min={0}
                          max={Math.max(durationSeconds, 1)}
                          value={Math.min(dragPositionSeconds, durationSeconds || 0)}
                          step={1}
                          onChange={(val) => {
                            if (!membership.capabilities.includes('PLAYBACK_CONTROL')) return;
                            console.log('[SLIDER] onChange - val:', val, 'isDraggingRef:', isDraggingRef.current, 'isDragging:', isDragging);
                            // Only update drag position if we're actually dragging (check ref for immediate value)
                            if (isDraggingRef.current) {
                              setDragPositionSeconds(val);
                            }
                          }}
                          onChangeEnd={async (val) => {
                            console.log('[SLIDER] onChangeEnd - val:', val);

                            // ALWAYS set these flags to prevent polling, even if player isn't ready
                            console.log('[SLIDER] Setting recentlySeekedRef and dragPosition to:', val);
                            recentlySeekedRef.current = true;
                            setRecentlySeeked(true);
                            setDragPositionSeconds(val);
                            setPositionSeconds(val);

                            // Only actually seek if player is ready
                            console.log('[SLIDER] Checks - playerRef:', !!playerRef.current, 'playerReady:', playerReady, 'hasControl:', membership.capabilities.includes('PLAYBACK_CONTROL'));
                            if (
                              playerRef.current &&
                              playerReady &&
                              membership.capabilities.includes('PLAYBACK_CONTROL')
                            ) {
                              console.log('[SLIDER] All checks passed, executing seek');
                              try {
                                playerRef.current.seekTo(val, true);
                                playerRef.current.playVideo();
                                await playbackApi.play(
                                  roomCode,
                                  membership!.token,
                                  {
                                    queueItemId: nowPlaying?.id ?? '',
                                    positionMs: Math.floor(val * 1000),
                                  },
                                );
                              } catch {
                                playbackQuery.refetch().catch(() => { });
                              }
                            }

                            // Wait for player to catch up before releasing lock
                            if (seekTimeoutRef.current) {
                              console.log('[SLIDER] Clearing existing timeout');
                              clearTimeout(seekTimeoutRef.current);
                            }
                            const setTimeoutTime = Date.now();
                            console.log('[SLIDER] Setting 3000ms timeout at', setTimeoutTime);
                            seekTimeoutRef.current = setTimeout(() => {
                              const releaseTime = Date.now();
                              console.log('[SLIDER] Releasing drag lock at', releaseTime, 'elapsed:', releaseTime - setTimeoutTime, 'ms');
                              isDraggingRef.current = false;
                              setIsDragging(false);
                              recentlySeekedRef.current = false;
                              setRecentlySeeked(false);
                            }, 3000);
                          }}
                          label={(value) => formatDuration(Math.floor(value))}
                          disabled={!membership.capabilities.includes('PLAYBACK_CONTROL')}
                        />
                      </div>
                      <Group justify="space-between">
                        <Text size="sm" c="dimmed">
                          {formatDuration(Math.floor(positionSeconds))}
                        </Text>
                        <Text size="sm" c="dimmed">
                          {formatDuration(Math.floor(durationSeconds))}
                        </Text>
                      </Group>
                    </Stack>
                    <Group>
                      <Button
                        leftSection={<IconPlayerPlay size={18} />}
                        onClick={() => handlePlayback('play')}
                        disabled={
                          !membership.capabilities.includes('PLAYBACK_CONTROL')
                        }
                      >
                        Play
                      </Button>
                      <Button
                        leftSection={<IconPlayerPause size={18} />}
                        onClick={() => handlePlayback('pause')}
                        disabled={
                          !membership.capabilities.includes('PLAYBACK_CONTROL')
                        }
                      >
                        Pause
                      </Button>
                    </Group>
                  </Stack>
                ) : (
                  <Text c="dimmed">No track queued yet. Add one below!</Text>
                )}
              </Stack>
            </Card>
          </Stack>
        </Grid.Col>

        <Grid.Col span={{ base: 12, xl: 4 }}>
          <Card withBorder padding="lg" radius="lg" mb="lg">
            <Stack gap="sm">
              <Title order={4}>Search YouTube</Title>
              <TextInput
                placeholder="Search for songs or artists"
                value={searchTerm}
                onChange={(event) => setSearchTerm(event.currentTarget.value)}
              />
              <Button onClick={handleSearch} loading={searching}>
                Search
              </Button>
              <ScrollArea h={200}>
                <Stack gap="sm">
                  {results.map((result) => (
                    <Paper key={result.videoId} withBorder radius="md" p="sm">
                      <Group gap="sm" align="flex-start">
                        {result.thumbUrl ? (
                          <img
                            src={result.thumbUrl}
                            alt={result.title}
                            width={80}
                            style={{ borderRadius: '8px' }}
                          />
                        ) : null}
                        <div style={{ flex: 1 }}>
                          <Text fw={600} size="sm">
                            {result.title}
                          </Text>
                          <Text c="dimmed" size="xs">
                            {formatDuration(result.durationSeconds)}
                          </Text>
                        </div>
                        <Button size="xs" onClick={() => handleAddResult(result)}>
                          Queue
                        </Button>
                      </Group>
                    </Paper>
                  ))}
                  {!results.length && (
                    <Text c="dimmed" size="sm">
                      No results yet. Try a search.
                    </Text>
                  )}
                </Stack>
              </ScrollArea>
            </Stack>
          </Card>

          <Card withBorder padding="lg" radius="lg" h="100%">
            <Title order={4} mb="md">
              Queue
            </Title>
            <ScrollArea h="70vh" type="auto">
              <Stack gap="sm">
                {queueQuery.data?.items.length ? (
                  queueQuery.data.items.map((item) => (
                    <Paper key={item.id} withBorder radius="md" p="md">
                      <Group justify="space-between" align="flex-start">
                        <div>
                          <Text fw={600}>{item.title}</Text>
                          <Text c="dimmed" size="sm">
                            {formatDuration(item.durationSeconds)} •{' '}
                            {item.addedBy ?? 'Unknown'}
                          </Text>
                          <Badge mt="xs" color="blue">
                            {item.status.toLowerCase()}
                          </Badge>
                        </div>
                        <Group gap="xs">
                          <ActionIcon
                            variant="subtle"
                            color="teal"
                            aria-label="Vote skip"
                            onClick={() => handleVote(item.id, 'skip')}
                          >
                            <IconThumbUp size={18} />
                          </ActionIcon>
                          <ActionIcon
                            variant="subtle"
                            color="red"
                            aria-label="Vote remove"
                            onClick={() => handleVote(item.id, 'remove')}
                          >
                            <IconTrash size={18} />
                          </ActionIcon>
                        </Group>
                      </Group>
                    </Paper>
                  ))
                ) : (
                  <Text c="dimmed">No songs queued yet.</Text>
                )}
              </Stack>
            </ScrollArea>
          </Card>
        </Grid.Col>
      </Grid>

      <Divider />
      <Card withBorder radius="lg" padding="lg">
        <Title order={5} mb="sm">
          Need help?
        </Title>
        <Text c="dimmed">
          Hosts can grant playback control to guests from the backend UI. All
          members can vote to skip or remove a song, and once a majority is
          reached the queue updates in real time for every device.
        </Text>
      </Card>
    </Stack>
  );
};

export default RoomPage;




// import {
//   ActionIcon,
//   Badge,
//   Button,
//   Card,
//   Divider,
//   Grid,
//   Group,
//   Paper,
//   ScrollArea,
//   Slider,
//   Stack,
//   Text,
//   TextInput,
//   Title,
// } from '@mantine/core';
// import { notifications } from '@mantine/notifications';
// import {
//   IconPlayerPause,
//   IconPlayerPlay,
//   IconTrash,
//   IconThumbUp,
//   IconLogout,
// } from '@tabler/icons-react';
// import { useEffect, useMemo, useRef, useState } from 'react';
// import { useNavigate, useParams } from 'react-router-dom';
// import { useQuery, useQueryClient } from '@tanstack/react-query';
// import YouTube from 'react-youtube';
// import { queueApi, playbackApi, voteApi } from '../api/client';
// import { useMembershipStore } from '../store/membership';
// import type {
//   PlaybackStateResponse,
//   QueueResponse,
// } from '../types/api';
// import { useRoomSockets } from '../hooks/useRoomSockets';
// import { getYoutubeApiKey } from '../utils/env';

// const formatDuration = (seconds: number) => {
//   const minutes = Math.floor(seconds / 60);
//   const secs = seconds % 60;
//   return `${minutes}:${secs.toString().padStart(2, '0')}`;
// };

// const RoomPage = () => {
//   const { roomCode = '' } = useParams();
//   const membership = useMembershipStore((state) => state.memberships[roomCode]);
//   const clearMembership = useMembershipStore((state) => state.clearMembership);
//   const navigate = useNavigate();
//   const queryClient = useQueryClient();
//   const [searchTerm, setSearchTerm] = useState('');
//   const [searching, setSearching] = useState(false);
//   const [results, setResults] = useState<
//     { videoId: string; title: string; thumbUrl?: string; durationSeconds: number }[]
//   >([]);
//   const playerRef = useRef<any>(null);
//   const [playerReady, setPlayerReady] = useState(false);
//   const [positionSeconds, setPositionSeconds] = useState(0);
//   const [durationSeconds, setDurationSeconds] = useState(0);
//   const [isSeeking, setIsSeeking] = useState(false);
//   const seekTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

//   useEffect(() => {
//     if (!membership) {
//       notifications.show({
//         title: 'Missing room access',
//         message: 'Join from the landing page to receive a token.',
//         color: 'yellow',
//       });
//       navigate('/');
//     }
//   }, [membership, navigate]);

//   const queueQuery = useQuery<QueueResponse>({
//     queryKey: ['queue', roomCode],
//     queryFn: () => queueApi.getQueue(roomCode, membership!.token),
//     enabled: !!membership,
//   });

//   const playbackQuery = useQuery<PlaybackStateResponse | null>({
//     queryKey: ['playback', roomCode],
//     queryFn: () => playbackApi.getState(roomCode, membership!.token),
//     enabled: !!membership,
//   });

//   const nowPlaying = useMemo(() => {
//     if (!queueQuery.data?.items?.length) return undefined;
//     const currentId = playbackQuery.data?.nowPlayingQueueItemId;
//     if (!currentId) return queueQuery.data.items[0];
//     return queueQuery.data.items.find((item) => item.id === currentId);
//   }, [playbackQuery.data, queueQuery.data]);
//   useEffect(() => {
//     if (nowPlaying) {
//       setDurationSeconds(nowPlaying.durationSeconds || 0);
//       setPositionSeconds(0);
//     }
//   }, [nowPlaying]);

//   useRoomSockets({
//     roomCode,
//     token: membership?.token ?? '',
//     onQueueMessage: (payload) => {
//       queryClient.setQueryData(['queue', roomCode], payload);
//     },
//     onPlaybackMessage: (payload) => {
//       queryClient.setQueryData(['playback', roomCode], payload);
//     },
//   });

//   // Poll player time to drive slider display
//   useEffect(() => {
//     if (playerRef.current && playerReady && !isSeeking) {
//       const id = setInterval(() => {
//         const pos = playerRef.current?.getCurrentTime?.();
//         if (typeof pos === 'number' && !Number.isNaN(pos)) {
//           setPositionSeconds(pos);
//         }
//         const dur = playerRef.current?.getDuration?.();
//         if (typeof dur === 'number' && dur > 0 && !Number.isNaN(dur)) {
//           setDurationSeconds(dur);
//         }
//       }, 1000);
//       return () => clearInterval(id);
//     }
//     return () => {};
//   }, [playerReady, isSeeking]);

//   const handlePlayback = async (action: 'play' | 'pause') => {
//     try {
//       if (action === 'play') {
//         if (!nowPlaying) {
//           notifications.show({
//             title: 'Queue empty',
//             message: 'Add a track before starting playback.',
//             color: 'yellow',
//           });
//           return;
//         }
//         if (!membership.capabilities.includes('PLAYBACK_CONTROL')) {
//           notifications.show({
//             title: 'No playback permission',
//             message: 'Host or granted users can control playback.',
//             color: 'yellow',
//           });
//           return;
//         }
//         await playbackApi.play(roomCode, membership!.token, {
//           queueItemId: nowPlaying.id,
//           positionMs: 0,
//         });
//       } else {
//         if (!membership.capabilities.includes('PLAYBACK_CONTROL')) {
//           notifications.show({
//             title: 'No playback permission',
//             message: 'Host or granted users can control playback.',
//             color: 'yellow',
//           });
//           return;
//         }
//         await playbackApi.pause(roomCode, membership!.token);
//       }
//       if (playerRef.current && playerReady) {
//         if (action === 'play') {
//           playerRef.current.playVideo();
//         } else {
//           playerRef.current.pauseVideo();
//         }
//       }
//     } catch (error: any) {
//       notifications.show({
//         title: 'Playback error',
//         message: error?.response?.data?.message ?? 'Unexpected error',
//         color: 'red',
//       });
//     }
//   };

//   const handleVote = async (itemId: string, type: 'skip' | 'remove') => {
//     try {
//       if (type === 'skip') {
//         await voteApi.voteSkip(roomCode, membership!.token, itemId);
//       } else {
//         await voteApi.voteRemove(roomCode, membership!.token, itemId);
//       }
//       notifications.show({
//         title: 'Vote submitted',
//         message: 'Thanks for keeping the vibes aligned.',
//         color: 'green',
//       });
//     } catch (error: any) {
//       notifications.show({
//         title: 'Vote failed',
//         message: error?.response?.data?.message ?? 'Unexpected error',
//         color: 'red',
//       });
//     }
//   };

//   const parseIsoDurationToSeconds = (iso: string) => {
//     const match = /PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/.exec(iso);
//     if (!match) return 0;
//     const hours = Number(match[1] || 0);
//     const minutes = Number(match[2] || 0);
//     const seconds = Number(match[3] || 0);
//     return hours * 3600 + minutes * 60 + seconds;
//   };

//   const handleSearch = async () => {
//     const apiKey = getYoutubeApiKey();
//     if (!apiKey) {
//       notifications.show({
//         title: 'YouTube API key required',
//         message: 'Set VITE_YOUTUBE_API_KEY in the frontend .env to enable search.',
//         color: 'yellow',
//       });
//       return;
//     }
//     if (!searchTerm.trim()) {
//       notifications.show({
//         title: 'Enter a search term',
//         message: 'Type a song or artist to search YouTube.',
//         color: 'yellow',
//       });
//       return;
//     }
//     setSearching(true);
//     try {
//       const searchResp = await fetch(
//         `https://www.googleapis.com/youtube/v3/search?part=snippet&type=video&maxResults=6&q=${encodeURIComponent(
//           searchTerm.trim(),
//         )}&key=${apiKey}`,
//       );
//       const searchJson = await searchResp.json();
//       const ids: string[] = (searchJson.items || []).map((item: any) => item.id.videoId);
//       if (!ids.length) {
//         setResults([]);
//         notifications.show({
//           title: 'No results',
//           message: 'Try a different search term.',
//           color: 'yellow',
//         });
//         return;
//       }
//       const detailsResp = await fetch(
//         `https://www.googleapis.com/youtube/v3/videos?part=contentDetails,snippet&id=${ids.join(
//           ',',
//         )}&key=${apiKey}`,
//       );
//       const detailsJson = await detailsResp.json();
//       const mapped =
//         (detailsJson.items || []).map((item: any) => ({
//           videoId: item.id,
//           title: item.snippet?.title ?? 'Untitled',
//           thumbUrl: item.snippet?.thumbnails?.medium?.url,
//           durationSeconds: parseIsoDurationToSeconds(item.contentDetails?.duration ?? 'PT0S'),
//         })) || [];
//       setResults(mapped);
//     } catch (error: any) {
//       notifications.show({
//         title: 'Search failed',
//         message: error?.message ?? 'Unexpected error',
//         color: 'red',
//       });
//     } finally {
//       setSearching(false);
//     }
//   };

//   const handleAddResult = async (result: {
//     videoId: string;
//     title: string;
//     thumbUrl?: string;
//     durationSeconds: number;
//   }) => {
//     try {
//       await queueApi.addItem(roomCode, membership!.token, {
//         videoId: result.videoId,
//         title: result.title,
//         durationSeconds: result.durationSeconds || 1,
//         thumbUrl: result.thumbUrl,
//       });
//       notifications.show({
//         title: 'Added to queue',
//         message: result.title,
//         color: 'green',
//       });
//     } catch (error: any) {
//       notifications.show({
//         title: 'Failed to add track',
//         message: error?.response?.data?.message ?? 'Unexpected error',
//         color: 'red',
//       });
//     }
//   };

//   if (!membership) {
//     return null;
//   }

//   return (
//     <Stack gap="xl">
//       <Group justify="space-between" align="flex-start">
//         <div>
//           <Title order={2}>Room {roomCode}</Title>
//           <Text c="dimmed">Signed in as {membership.role.toLowerCase()}</Text>
//         </div>
//         <Group gap="sm">
//           <Button
//             variant="outline"
//             color="red"
//             leftSection={<IconLogout size={18} />}
//             onClick={() => {
//               clearMembership(roomCode);
//               navigate('/');
//             }}
//           >
//             Leave room
//           </Button>
//         </Group>
//       </Group>

//       <Grid gutter="xl">
//         <Grid.Col span={{ base: 12, xl: 8 }}>
//           <Stack gap="lg">
//             <Card withBorder padding="lg" radius="lg">
//               <Stack gap="md">
//                 <Group justify="space-between">
//                   <Title order={4}>Now playing</Title>
//                   {nowPlaying && (
//                     <Badge color="green" size="lg">
//                       {playbackQuery.data?.playing ? 'Live' : 'Paused'}
//                     </Badge>
//                   )}
//                 </Group>
//                 {nowPlaying ? (
//                   <Stack gap="md">
//                     <div>
//                       <Text fw={600} size="lg">
//                         {nowPlaying.title}
//                       </Text>
//                       <Text c="dimmed">
//                         Added by {nowPlaying.addedBy ?? 'Unknown'} •{' '}
//                         {formatDuration(nowPlaying.durationSeconds)}
//                       </Text>
//                     </div>
//                     <Paper shadow="md" radius="md" withBorder>
//                       <div style={{ position: 'relative' }}>
//                         <div
//                           style={{
//                             position: 'absolute',
//                             inset: 0,
//                             zIndex: 2,
//                             background: 'linear-gradient(180deg, rgba(0,0,0,0.05), rgba(0,0,0,0.15))',
//                           }}
//                         />
//                         <YouTube
//                           videoId={nowPlaying.videoId}
//                           opts={{
//                             width: '100%',
//                             playerVars: {
//                               autoplay: 0,
//                               controls: 0,
//                               disablekb: 1,
//                               modestbranding: 1,
//                               rel: 0,
//                             },
//                           }}
//                           onReady={(event) => {
//                             playerRef.current = event.target;
//                             setPlayerReady(true);
//                           }}
//                           onStateChange={(event) => {
//                             // autoplay next when ended
//                             if (event.data === 0 && playerReady && nowPlaying) {
//                               const items = queueQuery.data?.items || [];
//                               const currentIndex = items.findIndex((i) => i.id === nowPlaying.id);
//                               const next = currentIndex >= 0 ? items[currentIndex + 1] : undefined;
//                               // attempt to remove current (requires permission)
//                               queueApi
//                                 .removeItem(roomCode, membership!.token, nowPlaying.id)
//                                 .catch(() => {});
//                               if (next) {
//                                 playbackApi
//                                   .play(roomCode, membership!.token, {
//                                     queueItemId: next.id,
//                                     positionMs: 0,
//                                   })
//                                   .catch(() => {});
//                                 playerRef.current?.seekTo?.(0, true);
//                                 playerRef.current?.playVideo?.();
//                               }
//                               // refetch queue to stay in sync
//                               queueQuery.refetch().catch(() => {});
//                             }
//                           }}
//                         />
//                       </div>
//                     </Paper>
//                     <Stack gap="xs">
//                       <Slider
//                         min={0}
//                         max={Math.max(durationSeconds, 1)}
//                         value={Math.min(positionSeconds, durationSeconds || 0)}
//                         step={1}
//                         onChange={(val) => {
//                           if (!membership.capabilities.includes('PLAYBACK_CONTROL')) return;
//                           setIsSeeking(true);
//                           setPositionSeconds(val);
//                         }}
//                         onChangeEnd={async (val) => {
//                           if (
//                             playerRef.current &&
//                             playerReady &&
//                             membership.capabilities.includes('PLAYBACK_CONTROL')
//                           ) {
//                             try {
//                               // Seek locally first (twice to reduce snap-back)
//                               playerRef.current.seekTo(val, true);
//                               playerRef.current.seekTo(val, true);
//                               playerRef.current.playVideo();
//                               setPositionSeconds(val);
//                               // Sync backend
//                               await playbackApi.seek(
//                                 roomCode,
//                                 membership!.token,
//                                 Math.floor(val * 1000),
//                               );
//                               await playbackApi.play(
//                                 roomCode,
//                                 membership!.token,
//                                 {
//                                   queueItemId: nowPlaying?.id ?? '',
//                                   positionMs: Math.floor(val * 1000),
//                                 },
//                               );
//                             } catch {
//                               playbackQuery.refetch().catch(() => {});
//                             }
//                           }
//                           if (seekTimeoutRef.current) {
//                             clearTimeout(seekTimeoutRef.current);
//                           }
//                           // delay resuming polling to avoid snap-back
//                           seekTimeoutRef.current = setTimeout(() => {
//                             setIsSeeking(false);
//                           }, 2000);
//                         }}
//                         label={(value) => formatDuration(Math.floor(value))}
//                         disabled={!membership.capabilities.includes('PLAYBACK_CONTROL')}
//                       />
//                       <Group justify="space-between">
//                         <Text size="sm" c="dimmed">
//                           {formatDuration(Math.floor(positionSeconds))}
//                         </Text>
//                         <Text size="sm" c="dimmed">
//                           {formatDuration(Math.floor(durationSeconds))}
//                         </Text>
//                       </Group>
//                     </Stack>
//                     <Group>
//                       <Button
//                         leftSection={<IconPlayerPlay size={18} />}
//                         onClick={() => handlePlayback('play')}
//                         disabled={
//                           !membership.capabilities.includes('PLAYBACK_CONTROL')
//                         }
//                       >
//                         Play
//                       </Button>
//                       <Button
//                         leftSection={<IconPlayerPause size={18} />}
//                         onClick={() => handlePlayback('pause')}
//                         disabled={
//                           !membership.capabilities.includes('PLAYBACK_CONTROL')
//                         }
//                       >
//                         Pause
//                       </Button>
//                     </Group>
//                   </Stack>
//                 ) : (
//                   <Text c="dimmed">No track queued yet. Add one below!</Text>
//                 )}
//               </Stack>
//             </Card>

//             {/* Manual add panel removed */}
//           </Stack>
//         </Grid.Col>

//         <Grid.Col span={{ base: 12, xl: 4 }}>
//           <Card withBorder padding="lg" radius="lg" mb="lg">
//             <Stack gap="sm">
//               <Title order={4}>Search YouTube</Title>
//               <TextInput
//                 placeholder="Search for songs or artists"
//                 value={searchTerm}
//                 onChange={(event) => setSearchTerm(event.currentTarget.value)}
//               />
//               <Button onClick={handleSearch} loading={searching}>
//                 Search
//               </Button>
//               <ScrollArea h={200}>
//                 <Stack gap="sm">
//                   {results.map((result) => (
//                     <Paper key={result.videoId} withBorder radius="md" p="sm">
//                       <Group gap="sm" align="flex-start">
//                         {result.thumbUrl ? (
//                           <img
//                             src={result.thumbUrl}
//                             alt={result.title}
//                             width={80}
//                             style={{ borderRadius: '8px' }}
//                           />
//                         ) : null}
//                         <div style={{ flex: 1 }}>
//                           <Text fw={600} size="sm">
//                             {result.title}
//                           </Text>
//                           <Text c="dimmed" size="xs">
//                             {formatDuration(result.durationSeconds)}
//                           </Text>
//                         </div>
//                         <Button size="xs" onClick={() => handleAddResult(result)}>
//                           Queue
//                         </Button>
//                       </Group>
//                     </Paper>
//                   ))}
//                   {!results.length && (
//                     <Text c="dimmed" size="sm">
//                       No results yet. Try a search.
//                     </Text>
//                   )}
//                 </Stack>
//               </ScrollArea>
//             </Stack>
//           </Card>

//           <Card withBorder padding="lg" radius="lg" h="100%">
//             <Title order={4} mb="md">
//               Queue
//             </Title>
//             <ScrollArea h="70vh" type="auto">
//               <Stack gap="sm">
//                 {queueQuery.data?.items.length ? (
//                   queueQuery.data.items.map((item) => (
//                     <Paper key={item.id} withBorder radius="md" p="md">
//                       <Group justify="space-between" align="flex-start">
//                         <div>
//                           <Text fw={600}>{item.title}</Text>
//                           <Text c="dimmed" size="sm">
//                             {formatDuration(item.durationSeconds)} •{' '}
//                             {item.addedBy ?? 'Unknown'}
//                           </Text>
//                           <Badge mt="xs" color="blue">
//                             {item.status.toLowerCase()}
//                           </Badge>
//                         </div>
//                         <Group gap="xs">
//                           <ActionIcon
//                             variant="subtle"
//                             color="teal"
//                             aria-label="Vote skip"
//                             onClick={() => handleVote(item.id, 'skip')}
//                           >
//                             <IconThumbUp size={18} />
//                           </ActionIcon>
//                           <ActionIcon
//                             variant="subtle"
//                             color="red"
//                             aria-label="Vote remove"
//                             onClick={() => handleVote(item.id, 'remove')}
//                           >
//                             <IconTrash size={18} />
//                           </ActionIcon>
//                         </Group>
//                       </Group>
//                     </Paper>
//                   ))
//                 ) : (
//                   <Text c="dimmed">No songs queued yet.</Text>
//                 )}
//               </Stack>
//             </ScrollArea>
//           </Card>
//         </Grid.Col>
//       </Grid>

//       <Divider />
//       <Card withBorder radius="lg" padding="lg">
//         <Title order={5} mb="sm">
//           Need help?
//         </Title>
//         <Text c="dimmed">
//           Hosts can grant playback control to guests from the backend UI. All
//           members can vote to skip or remove a song, and once a majority is
//           reached the queue updates in real time for every device.
//         </Text>
//       </Card>
//     </Stack>
//   );
// };

// export default RoomPage;
