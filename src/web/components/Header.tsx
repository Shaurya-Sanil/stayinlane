// The bar at the top: the project, the pages, and how fresh the data is,
// with the Sync button.

import { formatAge } from '../../core/staleness.js';
import type { Snapshot } from '../../core/snapshot-types.js';
import { isRunning, sameAs, type ActionRequest } from '../lib/actions.js';
import type { Page } from '../lib/route.js';
import { useActions } from './Actions.js';

interface Props {
  snapshot: Snapshot;
}

/** "My work" needs a "you", so the public site doesn't have it. */
export function pagesFor(snapshot: Snapshot): { page: Page; label: string }[] {
  return [
    { page: 'board', label: 'Board' },
    ...(snapshot.mode === 'local' ? [{ page: 'work' as const, label: 'My work' }] : []),
    { page: 'team', label: 'Team' },
  ];
}

export function Header({ snapshot, page }: Props & { page: Page }) {
  return (
    <header className="topbar">
      <div className="brand">
        {/* Three lanes side by side: the logo. */}
        <span className="logo" aria-hidden="true">
          <i />
          <i />
          <i />
        </span>
        <span className="project">{snapshot.project}</span>
        {snapshot.mode === 'site' && <span className="read-only">Read-only</span>}
      </div>
      <nav className="tabs" aria-label="Pages">
        {pagesFor(snapshot).map((tab) => (
          <a
            key={tab.page}
            href={`#/${tab.page}`}
            className="tab"
            aria-current={tab.page === page ? 'page' : undefined}
          >
            {tab.label}
          </a>
        ))}
      </nav>
      <Freshness snapshot={snapshot} />
    </header>
  );
}

/**
 * The board only knows teammates' work as of the last download from GitHub
 * (docs/SPEC.md section 5.4), so we always say how old that is.
 */
function Freshness({ snapshot }: Props) {
  const { run, running } = useActions();
  const now = new Date();
  if (snapshot.mode === 'site') {
    return (
      <p className="freshness">Snapshot from {new Date(snapshot.generatedAt).toLocaleString()}</p>
    );
  }
  const sync: ActionRequest = { kind: 'sync' };
  const age =
    snapshot.fetchedAt === null
      ? 'never downloaded'
      : `as of ${formatAge(new Date(snapshot.fetchedAt), now)}`;
  return (
    <div className="freshness">
      <span>Teammates' work: {age}</span>
      <button
        type="button"
        className="button"
        title={`Download your team's latest work. Same as: ${sameAs(snapshot.command, sync)}`}
        disabled={running !== null}
        onClick={() => void run(sync)}
      >
        {isRunning(running, sync) ? 'Syncing...' : 'Sync'}
      </button>
    </div>
  );
}
