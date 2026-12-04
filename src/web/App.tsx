// The web UI. For now it loads the team's data and shows a summary, which
// proves the page, the server and the token work together. The board and the
// other pages come in the next tasks (docs/PLAN.md, Phase 2).

import { useEffect, useState } from 'react';
import type { Snapshot } from '../core/snapshot-types';
import { ApiError, fetchSnapshot } from './lib/api';

type Loading =
  | { status: 'loading' }
  | { status: 'ready'; snapshot: Snapshot }
  | { status: 'failed'; error: string; fix: string };

export function App() {
  const [loading, setLoading] = useState<Loading>({ status: 'loading' });

  useEffect(() => {
    // If the page goes away before the answer arrives, ignore the answer.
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
  }, []);

  if (loading.status === 'loading') {
    return <main className="hello">Loading your team...</main>;
  }
  if (loading.status === 'failed') {
    return (
      <main className="hello">
        <h1>Something went wrong</h1>
        <p>Error: {loading.error}</p>
        <p>Fix: {loading.fix}</p>
      </main>
    );
  }

  const { snapshot } = loading;
  return (
    <main className="hello">
      <h1>{snapshot.project}</h1>
      <p>
        {snapshot.tasks.length} tasks, {snapshot.members.length} members, {snapshot.lanes.length}{' '}
        lanes.
      </p>
      <p>{snapshot.me ? `You are ${snapshot.me.name}.` : "You haven't joined this team yet."}</p>
      <p>The board comes next.</p>
    </main>
  );
}

function failure(error: unknown): Loading {
  if (error instanceof ApiError) {
    return { status: 'failed', error: error.message, fix: error.fix };
  }
  return { status: 'failed', error: String(error), fix: 'reload the page' };
}
