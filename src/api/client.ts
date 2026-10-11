import axios from 'axios';
import { getApiBaseUrl } from '../utils/env';
import type {
  CreateRoomPayload,
  JoinRoomPayload,
  MembershipResponse,
  QueueResponse,
  QueueAddPayload,
  PlayRequestPayload,
  PlaybackStateResponse,
} from '../types/api';

const client = axios.create({
  baseURL: getApiBaseUrl(),
});

const authHeaders = (token: string) => ({
  Authorization: `Bearer ${token}`,
});

export const roomsApi = {
  createRoom: (payload: CreateRoomPayload) =>
    client.post<MembershipResponse>('/rooms', payload).then((res) => res.data),
  joinRoom: (code: string, payload: JoinRoomPayload) =>
    client
      .post<MembershipResponse>(`/rooms/${code}/join`, payload)
      .then((res) => res.data),
  leave: (code: string, token: string) =>
    client
      .post(
        `/rooms/${code}/leave`,
        {},
        {
          headers: authHeaders(token),
        },
      )
      .then((res) => res.data),
};

export const queueApi = {
  getQueue: (code: string, token: string) =>
    client
      .get<QueueResponse>(`/rooms/${code}/queue`, {
        headers: authHeaders(token),
      })
      .then((res) => res.data),
  addItem: (code: string, token: string, payload: QueueAddPayload) =>
    client
      .post(`/rooms/${code}/queue`, payload, {
        headers: authHeaders(token),
      })
      .then((res) => res.data),
  removeItem: (code: string, token: string, itemId: string) =>
    client.delete(`/rooms/${code}/queue/${itemId}`, {
      headers: authHeaders(token),
    }),
};

export const playbackApi = {
  getState: (code: string, token: string) =>
    client
      .get<PlaybackStateResponse | null>(`/rooms/${code}/playback`, {
        headers: authHeaders(token),
      })
      // axios coerces an empty 200 body to '' — normalize falsy to null.
      .then((res) => (res.data ? res.data : null)),
  play: (code: string, token: string, payload: PlayRequestPayload) =>
    client
      .post(`/rooms/${code}/playback/play`, payload, {
        headers: authHeaders(token),
      })
      .then((res) => res.data),
  pause: (code: string, token: string) =>
    client
      .post(
        `/rooms/${code}/playback/pause`,
        {},
        {
          headers: authHeaders(token),
        },
      )
      .then((res) => res.data),
  resume: (code: string, token: string) =>
    client
      .post(
        `/rooms/${code}/playback/resume`,
        {},
        {
          headers: authHeaders(token),
        },
      )
      .then((res) => res.data),
  seek: (code: string, token: string, positionMs: number, queueItemId: string) =>
    client
      .post(
        `/rooms/${code}/playback/seek`,
        // queueItemId tells the server which track this position was computed
        // for; a stale client gets a 409 instead of repositioning the live one.
        { positionMs, queueItemId },
        {
          headers: authHeaders(token),
        },
      )
      .then((res) => res.data),
  next: (code: string, token: string, currentQueueItemId: string) =>
    client
      .post(
        `/rooms/${code}/playback/next`,
        { currentQueueItemId },
        {
          headers: authHeaders(token),
        },
      )
      .then((res) => res.data),
};

export const voteApi = {
  voteSkip: (code: string, token: string, itemId: string) =>
    client.post(
      `/rooms/${code}/queue/${itemId}/vote-skip`,
      {},
      {
        headers: authHeaders(token),
      },
    ),
  voteRemove: (code: string, token: string, itemId: string) =>
    client.post(
      `/rooms/${code}/queue/${itemId}/vote-remove`,
      {},
      {
        headers: authHeaders(token),
      },
    ),
};

export default client;
