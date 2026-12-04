// The web UI: loads the team's data, then shows the page the address bar
// points at (docs/SPEC.md section 12.2).

import { useCallback } from 'react';
import type { Snapshot } from '../core/snapshot-types.js';
import { Command } from './components/bits.js';
import { Header } from './components/Header.js';
import { TaskPanel } from './components/TaskPanel.js';
import { useRoute, useSnapshot } from './lib/hooks.js';
import { Board } from './views/Board.js';

export function App() {
  const { loading, reload } = useSnapshot();

  if (loading.status === 'loading') {
    return <p className="loading">Loading your team...</p>;
  }
  if (loading.status === 'failed') {
    return (
      <main className="problem" role="alert">
        <h1>Something went wrong</h1>
        <p>{capitalize(loading.error)}</p>
        <p>To fix it:</p>
        <Command>{loading.fix}</Command>
      </main>
    );
  }
  return <Shell snapshot={loading.snapshot} onReload={reload} />;
}

function Shell({ snapshot, onReload }: { snapshot: Snapshot; onReload(): void }) {
  const [route, navigate] = useRoute();
  const openTask = useCallback((taskId: string) => navigate({ page: 'board', taskId }), [navigate]);
  const closeTask = useCallback(() => navigate({ page: 'board', taskId: null }), [navigate]);
  const openedTask = snapshot.tasks.find((task) => task.id === route.taskId);

  return (
    <div className="app">
      <Header snapshot={snapshot} onReload={onReload} />
      <main className="page">
        <Notices snapshot={snapshot} />
        <Board snapshot={snapshot} onOpen={openTask} />
      </main>
      {openedTask && (
        <TaskPanel snapshot={snapshot} task={openedTask} onOpen={openTask} onClose={closeTask} />
      )}
    </div>
  );
}

/** Things worth knowing before reading the board. */
function Notices({ snapshot }: { snapshot: Snapshot }) {
  return (
    <>
      {snapshot.mode === 'local' && snapshot.me === null && (
        <div className="notice notice-info">
          Your git email isn't linked to a team member yet, so nothing here is marked as yours. In
          the terminal, run <Command>{`${snapshot.command} join`}</Command>
        </div>
      )}
      {snapshot.warnings.map((warning) => (
        <div key={warning} className="notice notice-warning">
          {warning}
        </div>
      ))}
    </>
  );
}

function capitalize(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}
