import {
  createContext,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import type { Role } from '../types/api';
import type { ConnectionStatus } from '../hooks/useRoomSockets';

export interface RoomHeaderData {
  roomCode: string;
  role: Role;
  connectionStatus: ConnectionStatus;
  onLeave: () => void;
}

interface RoomHeaderContextValue {
  data: RoomHeaderData | null;
  /** Stable setter — publish room controls into the app header (null to clear). */
  setData: (data: RoomHeaderData | null) => void;
}

const RoomHeaderContext = createContext<RoomHeaderContextValue | null>(null);

/**
 * Presentational plumbing only: RoomPage owns the room state (code, role, live
 * connection status, leave handler) and publishes it here so the persistent
 * AppLayout header can render room controls. No API/sync logic lives here.
 */
export const RoomHeaderProvider = ({ children }: { children: ReactNode }) => {
  const [data, setData] = useState<RoomHeaderData | null>(null);
  const value = useMemo(() => ({ data, setData }), [data]);
  return (
    <RoomHeaderContext.Provider value={value}>
      {children}
    </RoomHeaderContext.Provider>
  );
};

export const useRoomHeader = () => {
  const ctx = useContext(RoomHeaderContext);
  if (!ctx) {
    throw new Error('useRoomHeader must be used within a RoomHeaderProvider');
  }
  return ctx;
};
