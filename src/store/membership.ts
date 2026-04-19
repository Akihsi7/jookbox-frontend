import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { MembershipResponse } from '../types/api';

type MembershipMap = Record<string, MembershipResponse>;

interface MembershipState {
  memberships: MembershipMap;
  setMembership: (membership: MembershipResponse) => void;
  clearMembership: (roomCode: string) => void;
}

export const useMembershipStore = create<MembershipState>()(
  persist(
    (set) => ({
      memberships: {},
      setMembership: (membership) =>
        set((state) => ({
          memberships: {
            ...state.memberships,
            [membership.roomCode]: membership,
          },
        })),
      clearMembership: (roomCode) =>
        set((state) => {
          const { [roomCode]: _, ...rest } = state.memberships;
          return { memberships: rest };
        }),
    }),
    {
      name: 'jookbox-memberships',
    },
  ),
);
