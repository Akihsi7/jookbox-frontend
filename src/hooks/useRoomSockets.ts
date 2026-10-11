import { useEffect, useRef, useState } from 'react';
import { Client } from '@stomp/stompjs';
import { getWsBaseUrl } from '../utils/env';
import type { QueueResponse, PlaybackStateResponse } from '../types/api';

export type ConnectionStatus = 'connecting' | 'connected' | 'disconnected';

interface UseRoomSocketsArgs {
  roomCode: string;
  token: string;
  onQueueMessage?: (queue: QueueResponse) => void;
  onPlaybackMessage?: (state: PlaybackStateResponse) => void;
  /**
   * Fired on every successful (re)connect. Use it to refetch queue + playback
   * state so anything broadcast while the socket was down is picked back up.
   */
  onConnected?: () => void;
}

/**
 * STOMP subscription to a room's queue + playback topics.
 *
 * The client is (re)created ONLY when roomCode/token change — the callbacks
 * are kept in refs and read at message time, so passing fresh inline arrows
 * every render no longer churns the connection.
 */
export const useRoomSockets = ({
  roomCode,
  token,
  onQueueMessage,
  onPlaybackMessage,
  onConnected,
}: UseRoomSocketsArgs): { status: ConnectionStatus } => {
  const clientRef = useRef<Client | null>(null);
  const [status, setStatus] = useState<ConnectionStatus>('disconnected');

  // Keep the latest callbacks in refs so the effect never has to depend on them.
  const onQueueMessageRef = useRef(onQueueMessage);
  const onPlaybackMessageRef = useRef(onPlaybackMessage);
  const onConnectedRef = useRef(onConnected);

  onQueueMessageRef.current = onQueueMessage;
  onPlaybackMessageRef.current = onPlaybackMessage;
  onConnectedRef.current = onConnected;

  useEffect(() => {
    if (!roomCode || !token) {
      setStatus('disconnected');
      return;
    }

    setStatus('connecting');

    const client = new Client({
      brokerURL: getWsBaseUrl(),
      connectHeaders: {
        Authorization: `Bearer ${token}`,
      },
      reconnectDelay: 5000,
      debug: () => {},
    });

    client.onConnect = () => {
      setStatus('connected');

      client.subscribe(`/topic/rooms/${roomCode}/queue`, (message) => {
        try {
          const payload = JSON.parse(message.body) as QueueResponse;
          onQueueMessageRef.current?.(payload);
        } catch (err) {
          console.error('Failed to parse queue payload', err);
        }
      });

      client.subscribe(`/topic/rooms/${roomCode}/playback`, (message) => {
        try {
          const payload = JSON.parse(message.body) as PlaybackStateResponse;
          onPlaybackMessageRef.current?.(payload);
        } catch (err) {
          console.error('Failed to parse playback payload', err);
        }
      });

      // Fired on the initial connect AND every automatic reconnect.
      onConnectedRef.current?.();
    };

    client.onWebSocketClose = () => {
      setStatus('connecting');
    };

    client.onDisconnect = () => {
      setStatus('disconnected');
    };

    client.activate();
    clientRef.current = client;

    return () => {
      setStatus('disconnected');
      client.deactivate();
      clientRef.current = null;
    };
  }, [roomCode, token]);

  return { status };
};
