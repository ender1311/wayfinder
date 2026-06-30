import { create } from "zustand";
import type { TeamsWebhook } from "@/types/notifications";

interface NotificationsState {
  webhooks: TeamsWebhook[];
  loading: boolean;
  error: string | null;
}

interface NotificationsActions {
  setWebhooks: (webhooks: TeamsWebhook[]) => void;
  setLoading: (loading: boolean) => void;
  setError: (error: string | null) => void;
  reset: () => void;
}

const initialState: NotificationsState = {
  webhooks: [],
  loading: false,
  error: null,
};

export const useNotificationsStore = create<
  NotificationsState & NotificationsActions
>((set) => ({
  ...initialState,

  setWebhooks(webhooks: TeamsWebhook[]) {
    set({ webhooks });
  },

  setLoading(loading: boolean) {
    set({ loading });
  },

  setError(error: string | null) {
    set({ error });
  },

  reset() {
    set(initialState);
  },
}));
