import { Grid, Stack } from '@mantine/core';
import { notifications } from '@mantine/notifications';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { queueApi, playbackApi, voteApi, roomsApi } from '../api/client';
import { useMembershipStore } from '../store/membership';
import type { PlaybackStateResponse, QueueResponse } from '../types/api';
import { useRoomSockets } from '../hooks/useRoomSockets';
import {
  usePlayerSync,
  computeExpectedSeconds,
  type PlaybackSnapshot,
} from '../hooks/usePlayerSync';
import { getYoutubeApiKey } from '../utils/env';
import { useRoomHeader } from '../components/RoomHeaderContext';
import PlayerCard from '../components/PlayerCard';
import QueuePanel from '../components/QueuePanel';
import SearchPanel from '../components/SearchPanel';

// YouTube IFrame ENDED state.
const YT_ENDED = 0;

const RoomPage = () => {
  const { roomCode = '' } = useParams();
  const membership = useMembershipStore((state) => state.memberships[roomCode]);
  const clearMembership = useMembershipStore((state) => state.clearMembership);
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { setData: setRoomHeader } = useRoomHeader();

  const [searchTerm, setSearchTerm] = useState('');
  const [searching, setSearching] = useState(false);
  const [results, setResults] = useState<
    { videoId: string; title: string; thumbUrl?: string; durationSeconds: number }[]
  >([]);

  const playerRef = useRef<any>(null);
  const [playerReady, setPlayerReady] = useState(false);

  // The single source of truth for playback: state + when we received it.
  const [snapshot, setSnapshot] = useState<PlaybackSnapshot | null>(null);
  const snapshotRef = useRef<PlaybackSnapshot | null>(null);
  snapshotRef.current = snapshot;

  // Slider drag state — while dragging we show the drag value and pause the
  // sync engine so it doesn't fight the user.
  const [isDragging, setIsDragging] = useState(false);
  const draggingRef = useRef(false);
  const [dragSeconds, setDragSeconds] = useState(0);
  const [displaySeconds, setDisplaySeconds] = useState(0);

  const hasControl = !!membership?.capabilities.includes('PLAYBACK_CONTROL');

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

  // Merge an incoming playback state into the snapshot, keeping the newest by
  // lastUpdateTs so a late REST refetch can't clobber a fresher socket message.
  const applyPlaybackState = useCallback(
    (incoming: PlaybackStateResponse | null) => {
      const receivedAt = Date.now();
      setSnapshot((prev) => {
        if (!incoming) {
          // Never overwrite a live state with a null GET body.
          return prev ?? null;
        }
        // A server state always replaces a local optimistic echo; the
        // newest-wins guard only applies between two server states.
        if (
          prev &&
          !prev.optimistic &&
          Date.parse(incoming.lastUpdateTs) < Date.parse(prev.state.lastUpdateTs)
        ) {
          return prev;
        }
        return { state: incoming, receivedAt };
      });
    },
    [],
  );
  const applyPlaybackStateRef = useRef(applyPlaybackState);
  applyPlaybackStateRef.current = applyPlaybackState;

  // Locally echo a control action (seek/pause/resume) so the slider and the
  // sync engine track the new target during the REST -> broadcast round-trip
  // instead of snapping back to the previous server state.
  const applyOptimistic = useCallback((patch: Partial<PlaybackStateResponse>) => {
    setSnapshot((prev) => {
      if (!prev) return prev;
      const nowIso = new Date().toISOString();
      return {
        state: { ...prev.state, ...patch, lastUpdateTs: nowIso, serverTime: nowIso },
        receivedAt: Date.now(),
        optimistic: true,
      };
    });
  }, []);

  // Feed the initial GET (and any refetch) into the snapshot.
  useEffect(() => {
    if (playbackQuery.isSuccess) {
      applyPlaybackState(playbackQuery.data ?? null);
    }
    // dataUpdatedAt changes on every successful fetch, incl. refetch of same data.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playbackQuery.dataUpdatedAt, playbackQuery.isSuccess]);

  const { status: connectionStatus } = useRoomSockets({
    roomCode,
    token: membership?.token ?? '',
    onQueueMessage: (payload) => {
      queryClient.setQueryData(['queue', roomCode], payload);
    },
    onPlaybackMessage: (payload) => {
      applyPlaybackStateRef.current(payload);
    },
    onConnected: () => {
      // Pick up anything missed while the socket was down.
      queueQuery.refetch().catch(() => {});
      playbackQuery.refetch().catch(() => {});
    },
  });

  const playbackState = snapshot?.state ?? null;
  const items = queueQuery.data?.items ?? [];

  // nowPlaying comes ONLY from the playback state's nowPlayingQueueItemId —
  // never fall back to the first queue item (that would show a video that was
  // never actually started).
  const nowPlaying = useMemo(() => {
    const currentId = playbackState?.nowPlayingQueueItemId;
    if (!currentId) return undefined;
    return items.find((item) => item.id === currentId);
  }, [playbackState?.nowPlayingQueueItemId, items]);

  const upNext = useMemo(() => {
    if (nowPlaying) return undefined;
    return items.find((item) => item.status === 'QUEUED') ?? items[0];
  }, [nowPlaying, items]);

  const durationSeconds = nowPlaying?.durationSeconds ?? 0;

  usePlayerSync({
    playerRef,
    playerReady,
    snapshot,
    suppressWhileDragging: isDragging,
  });

  // Derive the displayed slider position from the same expected-position
  // formula the sync engine uses, so the UI matches what everyone hears.
  useEffect(() => {
    const id = setInterval(() => {
      if (draggingRef.current) return;
      const snap = snapshotRef.current;
      if (!snap || !snap.state.nowPlayingQueueItemId) {
        setDisplaySeconds(0);
        return;
      }
      setDisplaySeconds(computeExpectedSeconds(snap.state, snap.receivedAt));
    }, 500);
    return () => clearInterval(id);
  }, []);

  const handlePlay = async () => {
    if (!hasControl) {
      notifications.show({
        title: 'No playback permission',
        message: 'Host or granted users can control playback.',
        color: 'yellow',
      });
      return;
    }
    try {
      if (nowPlaying && playbackState && !playbackState.playing) {
        applyOptimistic({ playing: true });
        await playbackApi.resume(roomCode, membership!.token);
      } else if (!nowPlaying) {
        const first = items.find((item) => item.status === 'QUEUED') ?? items[0];
        if (!first) {
          notifications.show({
            title: 'Queue empty',
            message: 'Add a track before starting playback.',
            color: 'yellow',
          });
          return;
        }
        await playbackApi.play(roomCode, membership!.token, {
          queueItemId: first.id,
          positionMs: 0,
        });
      }
      // Already playing -> no-op. The broadcast drives the player, not us.
    } catch (error: any) {
      playbackQuery.refetch().catch(() => {});
      notifications.show({
        title: 'Playback error',
        message: error?.response?.data?.message ?? 'Unexpected error',
        color: 'red',
      });
    }
  };

  const handlePause = async () => {
    if (!hasControl) {
      notifications.show({
        title: 'No playback permission',
        message: 'Host or granted users can control playback.',
        color: 'yellow',
      });
      return;
    }
    try {
      const snap = snapshotRef.current;
      if (snap) {
        // Freeze the position at "now" locally; the server does the same math.
        applyOptimistic({
          playing: false,
          positionMs: Math.max(
            0,
            Math.floor(computeExpectedSeconds(snap.state, snap.receivedAt) * 1000),
          ),
        });
      }
      await playbackApi.pause(roomCode, membership!.token);
    } catch (error: any) {
      playbackQuery.refetch().catch(() => {});
      notifications.show({
        title: 'Playback error',
        message: error?.response?.data?.message ?? 'Unexpected error',
        color: 'red',
      });
    }
  };

  const handleSeekEnd = async (val: number) => {
    draggingRef.current = false;
    setIsDragging(false);
    if (!hasControl || !nowPlaying) return;
    // Clamp away from the exact end to avoid the seek-past-end ENDED quirk.
    const clampedSeconds =
      durationSeconds > 0 ? Math.min(val, durationSeconds - 1) : val;
    const positionMs = Math.max(0, Math.floor(clampedSeconds * 1000));
    // Show the sought position immediately — the display interval and sync
    // engine follow the optimistic snapshot until the broadcast confirms it.
    setDisplaySeconds(clampedSeconds);
    applyOptimistic({ positionMs });
    try {
      await playbackApi.seek(roomCode, membership!.token, positionMs, nowPlaying.id);
    } catch (error: any) {
      // Covers the 409 stale-track case too: refetch replaces the optimistic
      // echo with the real state, and the queue refetch restores the track list.
      playbackQuery.refetch().catch(() => {});
      queueQuery.refetch().catch(() => {});
      notifications.show({
        title: 'Seek failed',
        message: error?.response?.data?.message ?? 'Unexpected error',
        color: 'red',
      });
    }
  };

  const handleSliderChange = (val: number) => {
    if (!hasControl) return;
    draggingRef.current = true;
    if (!isDragging) setIsDragging(true);
    setDragSeconds(val);
  };

  const handleTrackEnded = () => {
    // Only controllers advance the queue. ENDED fires either at a genuine end
    // or on a seek-to-end — advancing is correct in both cases, and the
    // server's /next idempotency guard absorbs duplicate calls.
    if (!hasControl || !nowPlaying) return;
    const endedItemId = nowPlaying.id;
    const advance = () => playbackApi.next(roomCode, membership!.token, endedItemId);
    advance().catch(() => {
      // One retry — a transient failure here would otherwise stall the room.
      setTimeout(() => advance().catch(() => {}), 1000);
    });
  };

  const handlePlayerReady = (event: { target: any }) => {
    playerRef.current = event.target;
    // Sound on by default. Browsers allow unmuted programmatic playback once
    // the page has been interacted with (which joining/creating a room is);
    // after a cold reload with zero interaction, the first click anywhere
    // unblocks it and the sync engine picks playback up on its next tick.
    setPlayerReady(true);
  };

  const handleStateChange = (event: { data: number }) => {
    if (event.data === YT_ENDED) {
      handleTrackEnded();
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

  const handleLeave = async () => {
    // Fire-and-forget: mark the membership left server-side, ignore errors.
    try {
      await roomsApi.leave(roomCode, membership!.token);
    } catch {
      // ignore
    }
    clearMembership(roomCode);
    navigate('/');
  };

  // Keep the latest leave handler in a ref so publishing the header controls
  // below doesn't churn on every render.
  const handleLeaveRef = useRef(handleLeave);
  handleLeaveRef.current = handleLeave;

  // Publish room controls (code, role, live status, leave) into the app header.
  useEffect(() => {
    if (!membership) {
      setRoomHeader(null);
      return;
    }
    setRoomHeader({
      roomCode,
      role: membership.role,
      connectionStatus,
      onLeave: () => handleLeaveRef.current(),
    });
    return () => setRoomHeader(null);
  }, [roomCode, membership, connectionStatus, setRoomHeader]);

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
      const ids: string[] = (searchJson.items || []).map(
        (item: any) => item.id.videoId,
      );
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
          durationSeconds: parseIsoDurationToSeconds(
            item.contentDetails?.duration ?? 'PT0S',
          ),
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

  const sliderValue = isDragging
    ? dragSeconds
    : Math.min(displaySeconds, durationSeconds || displaySeconds);

  return (
    <Grid gutter="xl" align="flex-start">
      <Grid.Col span={{ base: 12, lg: 8 }}>
        <PlayerCard
          nowPlaying={nowPlaying}
          upNext={upNext}
          playing={playbackState?.playing ?? false}
          hasControl={hasControl}
          sliderValue={sliderValue}
          durationSeconds={durationSeconds}
          onPlayerReady={handlePlayerReady}
          onStateChange={handleStateChange}
          onSliderChange={handleSliderChange}
          onSliderChangeEnd={handleSeekEnd}
          onPlay={handlePlay}
          onPause={handlePause}
        />
      </Grid.Col>

      <Grid.Col span={{ base: 12, lg: 4 }}>
        <Stack gap="lg">
          <SearchPanel
            searchTerm={searchTerm}
            onSearchTermChange={setSearchTerm}
            onSearch={handleSearch}
            searching={searching}
            results={results}
            onAdd={handleAddResult}
          />
          <QueuePanel
            items={items}
            nowPlayingId={nowPlaying?.id}
            playing={playbackState?.playing ?? false}
            isLoading={queueQuery.isLoading}
            onVote={handleVote}
          />
        </Stack>
      </Grid.Col>
    </Grid>
  );
};

export default RoomPage;
