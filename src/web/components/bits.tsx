// Small pieces used all over the UI.

import { Fragment } from 'react';
import type { Snapshot, TaskState } from '../../core/snapshot-types.js';
import { STATE_LABELS, initials, laneColor, memberName } from '../lib/board-view.js';

/** A colored label with a lane's name. */
export function LaneChip({ snapshot, lane }: { snapshot: Snapshot; lane: string }) {
  return <span className={`lane-chip lane-${laneColor(snapshot, lane)}`}>{lane}</span>;
}

/** A dot and a word for a task's state. */
export function StateBadge({ state }: { state: TaskState }) {
  return <span className={`state-badge state-${state}`}>{STATE_LABELS[state]}</span>;
}

/** A member's initials in a circle, plus their name; "(you)" for you. */
export function Person({ snapshot, id }: { snapshot: Snapshot; id: string | null }) {
  if (id === null) {
    return <span className="person person-none">Unassigned</span>;
  }
  const name = memberName(snapshot, id);
  return (
    <span className="person">
      <span className="avatar" aria-hidden="true">
        {initials(name)}
      </span>
      {name}
      {snapshot.me?.id === id && <span className="muted"> (you)</span>}
    </span>
  );
}

/** A command to type in the terminal. */
export function Command({ children }: { children: string }) {
  return <code className="command">{children}</code>;
}

/**
 * A file path or branch name that may wrap after a "/" when it doesn't fit
 * (<wbr> marks those spots), instead of in the middle of a word.
 */
export function PathCode({ path }: { path: string }) {
  const parts = path.split('/');
  return (
    <code>
      {parts.map((part, index) => (
        <Fragment key={index}>
          {part}
          {index < parts.length - 1 && (
            <>
              /<wbr />
            </>
          )}
        </Fragment>
      ))}
    </code>
  );
}
