import { storage } from '@/utils/storage';

const TOKENS_KEY = 'tokens';

/** JWT tokenlar (access + refresh) — prod bilan bir xil kalitda saqlanadi. */
export const tokenStorage = {
  get() {
    return storage.getJSON(TOKENS_KEY);
  },

  getAccess() {
    return this.get()?.access ?? null;
  },

  set(tokens) {
    storage.setJSON(TOKENS_KEY, tokens);
  },

  clear() {
    storage.remove(TOKENS_KEY);
  },
};
