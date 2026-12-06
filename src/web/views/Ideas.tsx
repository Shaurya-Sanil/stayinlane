// "Ideas" (docs/SPEC.md section 14.7): the ideas inbox. Anyone can suggest
// an idea, or ask another lane for a change instead of editing its files; a
// leader or the lane's owner turns each one into a task, or declines it. In
// many student groups the others' ideas go nowhere; here every one is seen.

import { useState } from 'react';
import type { Snapshot, SnapshotInboxItem } from '../../core/snapshot-types.js';
import { canPropose } from '../lib/actions.js';
import { decidersOf } from '../lib/attention.js';
import { memberName, nameList } from '../lib/board-view.js';
import { useActions } from '../components/Actions.js';
import { Command, LaneChip, Person } from '../components/bits.js';
import { AcceptDialog, DeclineDialog, ProposeDialog } from '../components/InboxForms.js';

export function Ideas({ snapshot }: { snapshot: Snapshot }) {
  return (
    <div className="report">
      <Inbox snapshot={snapshot} />
    </div>
  );
}

type Open =
  { dialog: 'propose' } | { dialog: 'accept' | 'decline'; item: SnapshotInboxItem } | null;

function Inbox({ snapshot }: { snapshot: Snapshot }) {
  const [open, setOpen] = useState<Open>(null);
  const { running } = useActions();
  const close = () => setOpen(null);
  const items = snapshot.inbox;

  return (
    <section aria-labelledby="inbox-title">
      {open?.dialog === 'propose' && <ProposeDialog snapshot={snapshot} onClose={close} />}
      {open?.dialog === 'accept' && (
        <AcceptDialog snapshot={snapshot} item={open.item} onClose={close} />
      )}
      {open?.dialog === 'decline' && (
        <DeclineDialog snapshot={snapshot} item={open.item} onClose={close} />
      )}
      <header className="page-header section-head">
        <div>
          <h1 id="inbox-title">
            Ideas and requests
            {items.length > 0 && <span className="title-count">{items.length}</span>}
          </h1>
          <p className="muted">
            Anyone can suggest an idea, or ask another lane for a change instead of editing its
            files. A leader or the lane's owner makes each one a task, or declines it.
          </p>
        </div>
        {canPropose(snapshot) && (
          <button
            type="button"
            className="button"
            disabled={running !== null}
            onClick={() => setOpen({ dialog: 'propose' })}
          >
            Propose an idea
          </button>
        )}
      </header>
      {items.length === 0 ? (
        <div className="card-section">
          <p className="muted">Nothing is waiting for a decision.</p>
          {!canPropose(snapshot) && <Command>{`${snapshot.command} propose "<idea>"`}</Command>}
        </div>
      ) : (
        <ul className="inbox-list">
          {items.map((item) => (
            <li key={item.id} className="inbox-item">
              <p className="inbox-title">{item.title}</p>
              <div className="inbox-meta">
                <span className={`kind-badge kind-${item.kind}`}>
                  {item.kind === 'idea' ? 'Idea' : 'Request'}
                </span>
                {item.lane !== null && <LaneChip snapshot={snapshot} lane={item.lane} />}
                <span className="muted small">from</span>
                <Person snapshot={snapshot} id={item.from} />
              </div>
              {item.details !== '' && <p className="inbox-details">{item.details}</p>}
              <div className="inbox-actions">
                {item.canAccept && (
                  <button
                    type="button"
                    className="button button-primary"
                    disabled={running !== null}
                    onClick={() => setOpen({ dialog: 'accept', item })}
                  >
                    Make it a task
                  </button>
                )}
                {item.canDecline && (
                  <button
                    type="button"
                    className="button button-quiet"
                    disabled={running !== null}
                    onClick={() => setOpen({ dialog: 'decline', item })}
                  >
                    {item.canAccept ? 'Decline' : 'Withdraw'}
                  </button>
                )}
                {!item.canAccept && (
                  <span className="muted small">{deciders(snapshot, item)} decides</span>
                )}
                <code className="inbox-id" title="Its id, for the terminal">
                  {item.id}
                </code>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

/** "Shaurya or Riya": who may turn this item into a task. */
function deciders(snapshot: Snapshot, item: SnapshotInboxItem): string {
  const names = decidersOf(snapshot, item).map((id) => memberName(snapshot, id));
  return names.length > 0 ? nameList(names) : 'A leader';
}
