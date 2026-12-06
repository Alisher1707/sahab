import { QueryClientProvider } from '@tanstack/react-query';

import { queryClient } from '../queryClient';
import { ThemeProvider } from './ThemeProvider';

export function AppProviders({ children }) {
  return (
    <QueryClientProvider client={queryClient}>
      <ThemeProvider>{children}</ThemeProvider>
    </QueryClientProvider>
  );
}
