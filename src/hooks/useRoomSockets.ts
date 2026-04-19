import { useEffect, useRef } from 'react';
import { Client } from '@stomp/stompjs';
import { getWsBaseUrl } from '../utils/env';
import type { QueueResponse, PlaybackStateResponse } from '../types/api';

interface UseRoomSocketsArgs {
  roomCode: string;
  token: string;
  onQueueMessage?: (queue: QueueResponse) => void;
  onPlaybackMessage?: (state: PlaybackStateResponse) => void;
}

export const useRoomSockets = ({
  roomCode,
  token,
  onQueueMessage,
  onPlaybackMessage,
}: UseRoomSocketsArgs) => {
  const clientRef = useRef<Client | null>(null);

  useEffect(() => {
    if (!roomCode || !token) return;
    const client = new Client({
      brokerURL: getWsBaseUrl(),
      connectHeaders: {
        Authorization: `Bearer ${token}`,
      },
      reconnectDelay: 5000,
      debug: () => {},
    });

    client.onConnect = () => {
      if (onQueueMessage) {
        client.subscribe(`/topic/rooms/${roomCode}/queue`, (message) => {
          try {
            const payload = JSON.parse(message.body) as QueueResponse;
            onQueueMessage(payload);
          } catch (err) {
            console.error('Failed to parse queue payload', err);
          }
        });
      }
      if (onPlaybackMessage) {
        client.subscribe(`/topic/rooms/${roomCode}/playback`, (message) => {
          try {
            const payload = JSON.parse(message.body) as PlaybackStateResponse;
            onPlaybackMessage(payload);
          } catch (err) {
            console.error('Failed to parse playback payload', err);
          }
        });
      }
    };

    client.activate();
    clientRef.current = client;

    return () => {
      client.deactivate();
      clientRef.current = null;
    };
  }, [roomCode, token, onPlaybackMessage, onQueueMessage]);
};
