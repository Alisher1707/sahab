import { QueryClient } from '@tanstack/react-query';

/** Yagona QueryClient: komponentlar ham, router loader'lari ham shu keshdan foydalanadi. */
export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      refetchOnWindowFocus: false,
    },
  },
});
