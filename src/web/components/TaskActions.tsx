// What you can do with a task, at the top of its details: Start (or switch
// back to it), Done, and for leaders, Assign. A button only shows when its
// command would work (src/web/lib/actions.ts).

import { useState } from 'react';
import type { Snapshot, SnapshotTask } from '../../core/snapshot-types.js';
import {
  assignNeedsForce,
  canAssign,
  canFinish,
  isRunning,
  sameAs,
  startKind,
  type ActionRequest,
} from '../lib/actions.js';
import { memberName } from '../lib/board-view.js';
import { useActions } from './Actions.js';
import { PathCode, SameAs } from './bits.js';

interface Props {
  snapshot: Snapshot;
  task: SnapshotTask;
}

export function TaskActions({ snapshot, task }: Props) {
  const start = startKind(snapshot, task);
  const finish = canFinish(snapshot, task);
  const assign = canAssign(snapshot, task);
  if (start === null && !finish && !assign) {
    return null;
  }
  return (
    <section className="panel-section task-actions" aria-label="Actions">
      {start !== null && <StartAction snapshot={snapshot} task={task} kind={start} />}
      {finish && <DoneAction snapshot={snapshot} task={task} />}
      {/* The key starts the form fresh for each task, and when its owner changes. */}
      {assign && <AssignAction key={`${task.id}:${task.owner}`} snapshot={snapshot} task={task} />}
    </section>
  );
}

function StartAction({ snapshot, task, kind }: Props & { kind: 'start' | 'switch' }) {
  const request: ActionRequest = { kind: 'start', taskId: task.id };
  // The branch start uses: the task's file name, without .md (core's start.ts).
  const branch = task.branch ?? `lanes/${(task.file.split('/').pop() ?? '').replace(/\.md$/, '')}`;
  return (
    <div className="action">
      <p>
        {kind === 'start' ? 'Claims it for you and switches' : 'Switches'} this folder to branch{' '}
        <PathCode path={branch} />. Your editor will show that branch's files, and uncommitted
        changes come along.
      </p>
      <ActionButton
        request={request}
        label={kind === 'start' ? `Start ${task.id}` : 'Switch to its branch'}
        primary
      />
      <SameAs command={sameAs(snapshot.command, request)} />
    </div>
  );
}

function DoneAction({ snapshot, task }: Props) {
  const request: ActionRequest = { kind: 'done', taskId: task.id };
  return (
    <div className="action">
      <p>
        Marks it done, pushes the branch and gives you the pull request. Commit all your work first.
      </p>
      <ActionButton request={request} label="Done" primary />
      <SameAs command={sameAs(snapshot.command, request)} />
    </div>
  );
}

function AssignAction({ snapshot, task }: Props) {
  const [member, setMember] = useState(task.owner ?? '');
  const [force, setForce] = useState(false);
  const needsForce = member !== '' && assignNeedsForce(task, member);
  const request: ActionRequest = {
    kind: 'assign',
    taskId: task.id,
    body: { member, ...(needsForce && force && { force: true }) },
  };
  const unchanged = member === '' || member === task.owner;

  return (
    <div className="action">
      <label className="assign">
        <span>Assign to</span>
        <select value={member} onChange={(event) => setMember(event.target.value)}>
          {task.owner === null && <option value="">Choose a member</option>}
          {snapshot.members.map((option) => (
            <option key={option.id} value={option.id}>
              {option.name}
            </option>
          ))}
        </select>
        <ActionButton
          request={request}
          label="Assign"
          disabled={unchanged || (needsForce && !force)}
        />
      </label>
      {needsForce && task.owner !== null && (
        <label className="check">
          <input
            type="checkbox"
            checked={force}
            onChange={(event) => setForce(event.target.checked)}
          />
          {memberName(snapshot, task.owner)} has already started it. Reassign anyway (talk to them
          first).
        </label>
      )}
      {!unchanged && <SameAs command={sameAs(snapshot.command, request)} />}
    </div>
  );
}

/** A button that runs one action, and says "Working..." while it runs. */
export function ActionButton({
  request,
  label,
  primary = false,
  disabled = false,
}: {
  request: ActionRequest;
  label: string;
  primary?: boolean;
  disabled?: boolean;
}) {
  const { run, running } = useActions();
  return (
    <button
      type="button"
      className={primary ? 'button button-primary' : 'button'}
      disabled={disabled || running !== null}
      onClick={() => void run(request)}
    >
      {isRunning(running, request) ? 'Working...' : label}
    </button>
  );
}
