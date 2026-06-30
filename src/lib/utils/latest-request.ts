/**
 * Tracks the most recently started async request so superseded ones can bail
 * out before writing stale results.
 *
 * Each `start()` marks a new request as the latest and returns an `isCurrent`
 * predicate. After every `await`, call `isCurrent()` before committing any
 * side effect (e.g. setState): if a newer request has since started, the
 * predicate returns false and the stale write should be skipped.
 */
export interface LatestRequestGuard {
  start: () => () => boolean;
}

export function createLatestRequestGuard(): LatestRequestGuard {
  let latest = 0;

  return {
    start() {
      const id = ++latest;
      return () => id === latest;
    },
  };
}
