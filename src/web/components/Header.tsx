// The bar at the top: the project, the pages, and how fresh the data is.

import { formatAge } from '../../core/staleness.js';
import type { Snapshot } from '../../core/snapshot-types.js';

interface Props {
  snapshot: Snapshot;
  onReload(): void;
}

export function Header({ snapshot, onReload }: Props) {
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
        <a href="#/board" className="tab" aria-current="page">
          Board
        </a>
      </nav>
      <Freshness snapshot={snapshot} onReload={onReload} />
    </header>
  );
}

/**
 * The board only knows teammates' work as of the last download from GitHub
 * (docs/SPEC.md section 5.4), so we always say how old that is.
 */
function Freshness({ snapshot, onReload }: Props) {
  const now = new Date();
  if (snapshot.mode === 'site') {
    return (
      <p className="freshness">Snapshot from {new Date(snapshot.generatedAt).toLocaleString()}</p>
    );
  }
  const age =
    snapshot.fetchedAt === null
      ? 'never downloaded'
      : `as of ${formatAge(new Date(snapshot.fetchedAt), now)}`;
  return (
    <div className="freshness">
      <span title={`To download the latest, run: ${snapshot.command} sync`}>
        Teammates' work: {age}
      </span>
      <button type="button" className="button button-quiet" onClick={onReload}>
        Reload
      </button>
    </div>
  );
}
