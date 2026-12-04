// The board: every task in a column for its state, with filters.

import { useState } from 'react';
import type { Snapshot } from '../../core/snapshot-types.js';
import {
  COLUMNS,
  NO_FILTER,
  UNASSIGNED,
  count,
  filterTasks,
  groupByState,
  type BoardFilter,
} from '../lib/board-view.js';
import { Command } from '../components/bits.js';
import { TaskCard } from '../components/TaskCard.js';

interface Props {
  snapshot: Snapshot;
  onOpen(taskId: string): void;
}

/** Done can grow long; show the latest few unless asked. */
const DONE_SHOWN = 5;

export function Board({ snapshot, onOpen }: Props) {
  const [filter, setFilter] = useState<BoardFilter>(NO_FILTER);
  const [showAllDone, setShowAllDone] = useState(false);

  if (snapshot.tasks.length === 0) {
    return (
      <div className="empty-state">
        <h2>No tasks yet</h2>
        <p>A leader adds the first one in the terminal:</p>
        <Command>{`${snapshot.command} task new "Login page" --lane <lane>`}</Command>
      </div>
    );
  }

  const visible = filterTasks(snapshot.tasks, filter);
  const columns = groupByState(visible);
  const filtered = filter.lane !== null || filter.person !== null;
  const others = snapshot.members.filter((member) => member.id !== snapshot.me?.id);

  return (
    <>
      <div className="toolbar" role="search">
        <label>
          Lane
          <select
            value={filter.lane ?? ''}
            onChange={(event) => setFilter({ ...filter, lane: event.target.value || null })}
          >
            <option value="">All lanes</option>
            {snapshot.lanes.map((lane) => (
              <option key={lane.id} value={lane.id}>
                {lane.id}
              </option>
            ))}
          </select>
        </label>
        <label>
          Person
          <select
            value={filter.person ?? ''}
            onChange={(event) => setFilter({ ...filter, person: event.target.value || null })}
          >
            <option value="">Everyone</option>
            {snapshot.me && <option value={snapshot.me.id}>You ({snapshot.me.name})</option>}
            {others.map((member) => (
              <option key={member.id} value={member.id}>
                {member.name}
              </option>
            ))}
            <option value={UNASSIGNED}>Unassigned</option>
          </select>
        </label>
        {filtered && (
          <>
            <span className="muted">
              Showing {visible.length} of {count(snapshot.tasks.length, 'task')}
            </span>
            <button type="button" className="link" onClick={() => setFilter(NO_FILTER)}>
              Clear filters
            </button>
          </>
        )}
      </div>

      <div className="board">
        {COLUMNS.map((column) => {
          const all = columns[column.state];
          const tasks = column.state === 'done' && !showAllDone ? all.slice(0, DONE_SHOWN) : all;
          return (
            <section
              key={column.state}
              className={`column column-${column.state}`}
              aria-labelledby={`column-${column.state}`}
            >
              <h2 id={`column-${column.state}`} className="column-title">
                {column.title}
                <span className="column-count">{all.length}</span>
              </h2>
              {all.length === 0 ? (
                <p className="column-empty">{column.empty}</p>
              ) : (
                <ul className="cards">
                  {tasks.map((task) => (
                    <li key={task.id}>
                      <TaskCard snapshot={snapshot} task={task} onOpen={onOpen} />
                    </li>
                  ))}
                </ul>
              )}
              {all.length > tasks.length && (
                <button type="button" className="link" onClick={() => setShowAllDone(true)}>
                  Show all {all.length}
                </button>
              )}
            </section>
          );
        })}
      </div>
    </>
  );
}
