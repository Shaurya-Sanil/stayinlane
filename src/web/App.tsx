// The web UI: loads the team's data, then shows the page the address bar
// points at (docs/SPEC.md section 12.2).

import { useCallback } from 'react';
import type { Snapshot } from '../core/snapshot-types.js';
import { ActionsProvider } from './components/Actions.js';
import { Command, Fix } from './components/bits.js';
import { Header, pagesFor } from './components/Header.js';
import { TaskPanel } from './components/TaskPanel.js';
import { capitalize } from './lib/board-view.js';
import { useRoute, useSnapshot } from './lib/hooks.js';
import { Board } from './views/Board.js';
import { Ideas } from './views/Ideas.js';
import { Lanes } from './views/Lanes.js';
import { MyWork } from './views/MyWork.js';
import { Report } from './views/Report.js';
import { Team } from './views/Team.js';

export function App() {
  const { loading, reload, replace } = useSnapshot();

  if (loading.status === 'loading') {
    return <p className="loading">Loading your team...</p>;
  }
  if (loading.status === 'failed') {
    return (
      <main className="problem" role="alert">
        <h1>Something went wrong</h1>
        <p>{capitalize(loading.error)}</p>
        <Fix fix={loading.fix} />
      </main>
    );
  }
  return (
    // Buttons anywhere on the page run their actions through this.
    <ActionsProvider onSnapshot={replace} onReload={reload}>
      <Shell snapshot={loading.snapshot} />
    </ActionsProvider>
  );
}

function Shell({ snapshot }: { snapshot: Snapshot }) {
  const [route, navigate] = useRoute();
  // A page this snapshot doesn't have (My work on the public site) shows the lanes.
  const page = pagesFor(snapshot).some((tab) => tab.page === route.page) ? route.page : 'lanes';
  // Task details open over whichever page you're on.
  const openTask = useCallback((taskId: string) => navigate({ page, taskId }), [navigate, page]);
  const closeTask = useCallback(() => navigate({ page, taskId: null }), [navigate, page]);
  const openedTask = snapshot.tasks.find((task) => task.id === route.taskId);

  return (
    <div className="app">
      <Header snapshot={snapshot} page={page} />
      <main className="page">
        <Notices snapshot={snapshot} />
        {page === 'lanes' && <Lanes snapshot={snapshot} onOpen={openTask} />}
        {page === 'board' && <Board snapshot={snapshot} onOpen={openTask} />}
        {page === 'work' && <MyWork snapshot={snapshot} onOpen={openTask} />}
        {page === 'ideas' && <Ideas snapshot={snapshot} />}
        {page === 'team' && <Team snapshot={snapshot} onOpen={openTask} />}
        {page === 'report' && <Report snapshot={snapshot} onOpen={openTask} />}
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
