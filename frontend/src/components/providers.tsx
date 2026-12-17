"use client";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
// QueryClient is a class that provides a way to cache query data.
// QueryClientProvider is a React component that provides a QueryClient instance to its children.
import { useState, type ReactNode } from "react";
import { AuthBootstrap } from "@/components/auth-bootstrap";
import { Toaster } from "@/components/ui/sonner";
// Toaster is a React component that displays toast notifications.

export function Providers({ children }: { children: ReactNode }) {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: 30 * 1000,
            retry: 1,
          },
        },
      }),
  );

  return (
    <QueryClientProvider client={queryClient}>
      <AuthBootstrap />
      {children}
      <Toaster />
    </QueryClientProvider>
  );
}
