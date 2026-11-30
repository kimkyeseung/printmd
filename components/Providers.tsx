'use client';

import { ThemeProvider } from 'next-themes';
import { Toaster } from 'sonner';

export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <ThemeProvider
      attribute="class"
      defaultTheme="system"
      enableSystem
      disableTransitionOnChange
    >
      {/* Before the page: sonner only listens once the Toaster's effect has
          run, and effects run in tree order, so a toast the page fires on
          mount (e.g. a shared style link applied) would otherwise be lost. */}
      <Toaster position="bottom-center" richColors />
      {children}
    </ThemeProvider>
  );
}
