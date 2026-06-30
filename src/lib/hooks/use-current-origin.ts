'use client';

import { useSyncExternalStore } from 'react';

function subscribe() {
  return () => {};
}

export function useCurrentOrigin(fallback: string): string {
  return useSyncExternalStore(
    subscribe,
    () => window.location.origin,
    () => fallback,
  );
}
