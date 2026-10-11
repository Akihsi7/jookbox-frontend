export type Role = 'HOST' | 'GUEST';

export interface MembershipResponse {
  roomCode: string;
  token: string;
  role: Role;
  capabilities: string[];
}

export interface QueueItem {
  id: string;
  videoId: string;
  title: string;
  durationSeconds: number;
  thumbUrl?: string | null;
  position: number;
  status: 'QUEUED' | 'PLAYING' | 'PLAYED' | 'REMOVED';
  enqueuedAt: string;
  addedBy?: string | null;
}

export interface QueueResponse {
  items: QueueItem[];
}

export interface PlaybackStateResponse {
  nowPlayingQueueItemId?: string | null;
  positionMs: number;
  playing: boolean;
  lastUpdateTs: string;
  serverTime: string;
}

export interface CreateRoomPayload {
  hostDisplayName: string;
}

export interface JoinRoomPayload {
  displayName: string;
}

export interface QueueAddPayload {
  videoId: string;
  title: string;
  durationSeconds: number;
  thumbUrl?: string;
}

export interface PlayRequestPayload {
  queueItemId: string;
  positionMs: number;
}
