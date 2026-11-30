"use client";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useState } from "react";
import { NotesRail } from "@/components/ui/notes-rail";

export function Providers({ children }: { children: React.ReactNode }) {
  // Built per mount so one visitor's cache can never be served to another during server rendering.
  const [client] = useState(() => new QueryClient({ defaultOptions: { queries: { staleTime: 30_000, retry: 1 } } }));
  return (
    <QueryClientProvider client={client}>
      {children}
      <NotesRail />
    </QueryClientProvider>
  );
}
