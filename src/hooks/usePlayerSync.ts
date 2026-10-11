import { useEffect, useRef } from 'react';
import type { RefObject } from 'react';
import type { PlaybackStateResponse } from '../types/api';

export interface PlaybackSnapshot {
  state: PlaybackStateResponse;
  /** Date.now() captured when this state arrived (WS message or GET resolve). */
  receivedAt: number;
  /**
   * Locally-applied echo of a control action (seek/pause/resume), bridging the
   * REST -> broadcast round-trip. Any authoritative server state replaces it.
   */
  optimistic?: boolean;
}

interface UsePlayerSyncArgs {
  // react-youtube's event.target — a promisified youtube-player wrapper.
  playerRef: RefObject<any>;
  playerReady: boolean;
  snapshot: PlaybackSnapshot | null;
  suppressWhileDragging: boolean;
}

// YouTube IFrame PlayerState constants.
const ENDED = 0;
const PLAYING = 1;
const BUFFERING = 3;

// Reconcile cadence + how far the local player may drift before we correct it.
const RECONCILE_INTERVAL_MS = 750;
const DRIFT_THRESHOLD_SECONDS = 1.5;

/**
 * Where playback *should* be right now, given a snapshot:
 *   base position
 *   + staleness baked in at fetch time (serverTime - lastUpdateTs)
 *   + wall-clock elapsed since we received it (only while playing).
 */
export const computeExpectedSeconds = (
  state: PlaybackStateResponse,
  receivedAt: number,
): number => {
  const base = state.positionMs / 1000;
  // Both the fetch-time staleness gap and the wall-clock elapsed since receive
  // only advance playback while it's actually playing. A paused snapshot holds
  // its position no matter how long ago it was captured.
  const staleness = state.playing
    ? Math.max(0, Date.parse(state.serverTime) - Date.parse(state.lastUpdateTs)) /
      1000
    : 0;
  const sinceReceived = state.playing
    ? Math.max(0, Date.now() - receivedAt) / 1000
    : 0;
  return base + staleness + sinceReceived;
};

/**
 * The sync engine: drives the local YouTube player toward the shared playback
 * state on a fixed interval. This is the ONLY place that issues seek/play/pause
 * against the player based on remote state.
 */
export const usePlayerSync = ({
  playerRef,
  playerReady,
  snapshot,
  suppressWhileDragging,
}: UsePlayerSyncArgs): void => {
  const snapshotRef = useRef<PlaybackSnapshot | null>(snapshot);
  const suppressRef = useRef(suppressWhileDragging);
  // Guards against overlapping async reconciles (player methods are promises).
  const inFlightRef = useRef(false);

  snapshotRef.current = snapshot;
  suppressRef.current = suppressWhileDragging;

  useEffect(() => {
    if (!playerReady) return;

    const reconcile = async () => {
      if (inFlightRef.current) return;
      const snap = snapshotRef.current;
      const player = playerRef.current;
      if (suppressRef.current || !snap || !player) return;

      inFlightRef.current = true;
      try {
        const { state } = snap;
        const playerState: number = await player.getPlayerState();

        // Correct the player's position toward the expected position in BOTH
        // the playing and paused cases. A late joiner / reload cues the iframe
        // at 0:00, and while paused nothing else would ever move it to the
        // shared paused position without this seek.
        const duration: number = await player.getDuration();
        const expected = computeExpectedSeconds(state, snap.receivedAt);
        const current: number = await player.getCurrentTime();

        // An ENDED player is terminal: advancement happens via POST /next and
        // arrives as a new videoId. Seeking or playing an ended video here
        // would replay its tail in a loop and mask the genuine track-end.
        // Only re-engage if the shared state points well before the end
        // (e.g. the controller sought backwards after the video finished).
        if (playerState === ENDED) {
          if (!(duration > 0 && expected < duration - 2)) return;
        }

        if (
          typeof current === 'number' &&
          !Number.isNaN(current) &&
          Math.abs(current - expected) > DRIFT_THRESHOLD_SECONDS
        ) {
          // QUIRK: seekTo at/past duration fires ENDED and snaps to 0.
          // Clamp to duration - 1 whenever duration is known.
          const target =
            typeof duration === 'number' && duration > 0
              ? Math.min(expected, duration - 1)
              : expected;
          await player.seekTo(Math.max(0, target), true);
        }

        if (state.playing) {
          if (playerState !== PLAYING && playerState !== BUFFERING) {
            await player.playVideo();
          }
        } else if (playerState === PLAYING) {
          await player.pauseVideo();
        }
      } catch {
        // Player not ready / transient API error — try again next tick.
      } finally {
        inFlightRef.current = false;
      }
    };

    const id = setInterval(reconcile, RECONCILE_INTERVAL_MS);
    // Kick once immediately so a fresh state applies without waiting a full tick.
    void reconcile();

    return () => clearInterval(id);
  }, [playerReady, playerRef]);
};
