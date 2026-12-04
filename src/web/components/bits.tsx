// Small pieces used all over the UI.

import { Fragment } from 'react';
import type { Snapshot, TaskState } from '../../core/snapshot-types.js';
import {
  STATE_LABELS,
  initials,
  laneColor,
  looksLikeCommand,
  memberName,
  splitCode,
} from '../lib/board-view.js';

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

/** CLI text such as 'run `stayinlane done`', with the commands in a code font. */
export function CliText({ text }: { text: string }) {
  return (
    <>
      {splitCode(text).map((part, index) =>
        part.code ? <code key={index}>{part.text}</code> : <span key={index}>{part.text}</span>,
      )}
    </>
  );
}

/** A task as a link that opens its details, with its state. */
export function TaskLink({
  task,
  onOpen,
}: {
  task: { id: string; title: string; state: TaskState };
  onOpen(taskId: string): void;
}) {
  return (
    <span className="task-link">
      <button type="button" className="link" onClick={() => onOpen(task.id)}>
        <span className="task-id">{task.id}</span> {task.title}
      </button>
      <StateBadge state={task.state} />
    </span>
  );
}

/**
 * How to sort out a problem, after the CLI's "Fix:". A command shows in a
 * code font; advice shows as text (with any `commands` in it in code).
 */
export function Fix({ fix }: { fix: string }) {
  return (
    <p className="fix">
      <span className="fix-label">To fix it:</span>{' '}
      {looksLikeCommand(fix) ? <Command>{fix}</Command> : <CliText text={fix} />}
    </p>
  );
}

/** The terminal command that does what a button does, so the page teaches the CLI. */
export function SameAs({ command }: { command: string }) {
  return (
    <p className="same-as">
      <span className="muted">Same as:</span> <code>{command}</code>
    </p>
  );
}
