import { QueryClientProvider } from '@tanstack/react-query';

import { Toaster } from '@/components/ui/Toaster';

import { queryClient } from '../queryClient';
import { ThemeProvider } from './ThemeProvider';

export function AppProviders({ children }) {
  return (
    <QueryClientProvider client={queryClient}>
      <ThemeProvider>
        {children}
        <Toaster />
      </ThemeProvider>
    </QueryClientProvider>
  );
}
