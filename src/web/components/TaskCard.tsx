// One task on the board. The whole card is a button: click (or Enter) opens
// its details.

import type { Snapshot, SnapshotTask } from '../../core/snapshot-types.js';
import { waitingOn } from '../lib/board-view.js';
import { LastCommit, LaneChip, Person } from './bits.js';

interface Props {
  snapshot: Snapshot;
  task: SnapshotTask;
  onOpen(taskId: string): void;
}

export function TaskCard({ snapshot, task, onOpen }: Props) {
  // Only worth saying while the task hasn't started.
  const waiting = task.state === 'todo' ? waitingOn(task, snapshot.tasks) : [];
  const mine = snapshot.me !== null && task.owner === snapshot.me.id;

  return (
    <button type="button" className={mine ? 'card mine' : 'card'} onClick={() => onOpen(task.id)}>
      <span className="card-top">
        <span className="task-id">{task.id}</span>
        {waiting.length > 0 && (
          <span className="waiting" title={`Starts after ${waiting.join(', ')} is done`}>
            waits for {waiting.join(', ')}
          </span>
        )}
      </span>
      <span className="card-title">{task.title}</span>
      <span className="card-meta">
        <LaneChip snapshot={snapshot} lane={task.lane} />
        <Person snapshot={snapshot} id={task.owner} />
      </span>
      {task.state === 'in-progress' && <LastCommit task={task} />}
    </button>
  );
}
