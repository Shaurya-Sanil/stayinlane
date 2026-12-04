// React hooks: loading the team's data, and following the address bar.

import { useCallback, useEffect, useState, useSyncExternalStore } from 'react';
import type { Snapshot } from '../../core/snapshot-types.js';
import { ApiError, fetchSnapshot } from './api.js';
import { parseRoute, routeToHash, type Route } from './route.js';

export type Loading =
  | { status: 'loading' }
  | { status: 'ready'; snapshot: Snapshot }
  | { status: 'failed'; error: string; fix: string };

/**
 * The team's data, loaded from the server. It loads again when you come
 * back to the window (say, after running a command in the terminal) and
 * when you call reload(). There's no polling: nothing runs in the background.
 * After an action, replace() shows the snapshot the server sent back.
 */
export function useSnapshot(): {
  loading: Loading;
  reload: () => void;
  replace: (snapshot: Snapshot) => void;
} {
  const [loading, setLoading] = useState<Loading>({ status: 'loading' });
  // Changing this number is how we ask the effect below to load again.
  const [version, setVersion] = useState(0);

  useEffect(() => {
    // If a newer load starts before this one answers, ignore this answer.
    let cancelled = false;
    fetchSnapshot().then(
      (snapshot) => {
        if (!cancelled) setLoading({ status: 'ready', snapshot });
      },
      (error: unknown) => {
        if (!cancelled) setLoading(failure(error));
      },
    );
    return () => {
      cancelled = true;
    };
  }, [version]);

  const reload = useCallback(() => setVersion((current) => current + 1), []);
  const replace = useCallback(
    (snapshot: Snapshot) => setLoading({ status: 'ready', snapshot }),
    [],
  );

  useEffect(() => {
    window.addEventListener('focus', reload);
    return () => window.removeEventListener('focus', reload);
  }, [reload]);

  return { loading, reload, replace };
}

function failure(error: unknown): Loading {
  if (error instanceof ApiError) {
    return { status: 'failed', error: error.message, fix: error.fix };
  }
  return { status: 'failed', error: String(error), fix: 'reload the page' };
}

function subscribeToHash(onChange: () => void): () => void {
  window.addEventListener('hashchange', onChange);
  return () => window.removeEventListener('hashchange', onChange);
}

/** The current page (from the "#/..." part of the address) and a way to go elsewhere. */
export function useRoute(): [Route, (route: Route) => void] {
  const hash = useSyncExternalStore(subscribeToHash, () => window.location.hash);
  const navigate = useCallback((route: Route) => {
    window.location.hash = routeToHash(route);
  }, []);
  return [parseRoute(hash), navigate];
}
