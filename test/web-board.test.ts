// The web board's logic (src/web/lib), tested without a browser: columns,
// filters, labels, and reading the page from the address bar.

import { describe, expect, it } from 'vitest';
import type { Snapshot, SnapshotTask } from '../src/core/snapshot-types.js';
import {
  NO_FILTER,
  UNASSIGNED,
  count,
  filterTasks,
  groupByState,
  initials,
  laneColor,
  memberName,
  waitingOn,
} from '../src/web/lib/board-view.js';
import { parseRoute, routeToHash } from '../src/web/lib/route.js';

function task(id: string, fields: Partial<SnapshotTask> = {}): SnapshotTask {
  return {
    id,
    title: `Task ${id}`,
    lane: 'auth',
    owner: null,
    state: 'todo',
    branch: null,
    file: `.team/tasks/${id}-x.md`,
    goal: null,
    acceptance: [],
    dependsOn: [],
    contracts: [],
    ...fields,
  };
}

const tasks = [
  task('T-001', { state: 'done', owner: 'riya' }),
  task('T-002', { state: 'in-progress', owner: 'arjun', lane: 'ui' }),
  task('T-003', { dependsOn: ['T-001', 'T-002'] }),
  task('T-004', { state: 'done', owner: 'riya' }),
  task('T-005', { state: 'in-review', owner: 'riya' }),
];

const snapshot = {
  lanes: [{ id: 'auth' }, { id: 'ui' }],
  members: [{ id: 'riya', name: 'Riya Sharma' }],
} as unknown as Snapshot;

describe('board view', () => {
  it('puts each task in its column, newest done first', () => {
    const columns = groupByState(tasks);
    const ids = (state: keyof typeof columns) => columns[state].map((t) => t.id);

    expect(ids('todo')).toEqual(['T-003']);
    expect(ids('in-progress')).toEqual(['T-002']);
    expect(ids('in-review')).toEqual(['T-005']);
    expect(ids('done')).toEqual(['T-004', 'T-001']);
  });

  it('filters by lane and person', () => {
    const ids = (filter: typeof NO_FILTER) => filterTasks(tasks, filter).map((t) => t.id);

    expect(ids(NO_FILTER)).toHaveLength(5);
    expect(ids({ lane: 'ui', person: null })).toEqual(['T-002']);
    expect(ids({ lane: null, person: 'riya' })).toEqual(['T-001', 'T-004', 'T-005']);
    expect(ids({ lane: 'auth', person: UNASSIGNED })).toEqual(['T-003']);
  });

  it('lists the dependencies that are not done yet', () => {
    expect(waitingOn(tasks[2] as SnapshotTask, tasks)).toEqual(['T-002']);
    expect(waitingOn(task('T-009', { dependsOn: ['T-404'] }), tasks)).toEqual(['T-404']);
  });

  it('makes short labels', () => {
    expect(initials('Riya Sharma')).toBe('RS');
    expect(initials('  arjun ')).toBe('A');
    expect(initials('Meera Devi Iyer')).toBe('MI');
    expect(memberName(snapshot, 'riya')).toBe('Riya Sharma');
    expect(memberName(snapshot, 'gone')).toBe('gone');
    expect(memberName(snapshot, null)).toBe('Unassigned');
    expect(count(1, 'task')).toBe('1 task');
    expect(count(3, 'member')).toBe('3 members');
  });

  it('gives each lane a stable color from its place in team.yml', () => {
    expect(laneColor(snapshot, 'auth')).toBe(0);
    expect(laneColor(snapshot, 'ui')).toBe(1);
    expect(laneColor(snapshot, 'removed-lane')).toBe(7);
  });
});

describe('route', () => {
  it('reads the page and the open task from the address', () => {
    expect(parseRoute('')).toEqual({ page: 'board', taskId: null });
    expect(parseRoute('#/board')).toEqual({ page: 'board', taskId: null });
    expect(parseRoute('#/board/T-012')).toEqual({ page: 'board', taskId: 'T-012' });
    expect(parseRoute('#/board/not-a-task')).toEqual({ page: 'board', taskId: null });
    expect(parseRoute('#/somewhere/else')).toEqual({ page: 'board', taskId: null });
  });

  it('writes addresses that read back the same', () => {
    for (const route of [
      { page: 'board' as const, taskId: null },
      { page: 'board' as const, taskId: 'T-004' },
    ]) {
      expect(parseRoute(routeToHash(route))).toEqual(route);
    }
  });
});
