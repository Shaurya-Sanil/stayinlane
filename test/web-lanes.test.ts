// The Lanes page's logic (src/web/lib/lane-view.ts), tested without a
// browser: what each lane shows now and next, what needs a look, and the
// small labels the lines and tiles use.

import { describe, expect, it } from 'vitest';
import {
  NEXT_SHOWN,
  RECENT_DAYS,
  bulletLabels,
  commitMessage,
  laneStatus,
  lastCommitWords,
  lanesView,
  parseLaneView,
  tileGrid,
  waitsOn,
} from '../src/web/lib/lane-view.js';
import { NOW, campusEats, hoursAgo, task } from './helpers/campus-eats.js';

describe('lanes view', () => {
  const tasks = [
    task('T-001', { state: 'done', owner: 'riya' }),
    task('T-002', {
      state: 'in-progress',
      owner: 'riya',
      lastCommitSubject: 'T-002: add menu grid',
    }),
    task('T-003', { state: 'in-review', owner: 'riya' }),
    task('T-004', { lane: 'api', state: 'in-progress', owner: 'arjun', quiet: true }),
    ...['T-005', 'T-006', 'T-007', 'T-008', 'T-009'].map((id) => task(id, { lane: 'api' })),
    task('T-010', { lane: 'gone' }),
  ];
  const view = lanesView(campusEats(tasks), NOW);
  const [web, api] = view.lanes;

  it('has one row per lane, in team order, with what is current and next', () => {
    expect(view.lanes.map((lane) => lane.id)).toEqual(['web', 'api']);
    // In review comes before in progress: it's further along the line.
    expect(web?.current.map((t) => t.id)).toEqual(['T-003', 'T-002']);
    expect(web?.counts).toEqual({ todo: 0, 'in-progress': 1, 'in-review': 1, done: 1 });
    expect(web?.total).toBe(3);
    expect(web?.mine).toBe(true);
    expect(api?.mine).toBe(false);
  });

  it('shows only the first few tasks to do, and counts the rest', () => {
    expect(api?.next.map((t) => t.id)).toEqual(['T-005', 'T-006', 'T-007']);
    expect(api?.next).toHaveLength(NEXT_SHOWN);
    expect(api?.moreToDo).toBe(2);
    expect(web?.moreToDo).toBe(0);
  });

  it('knows what needs a look: crossings, contracts and requests', () => {
    expect(web?.crossings).toEqual([expect.objectContaining({ author: 'arjun', lane: 'web' })]);
    expect(api?.crossings).toEqual([]);
    expect(api?.gives).toEqual([{ name: 'menu-api', lanes: ['web'] }]);
    expect(web?.uses).toEqual([{ name: 'menu-api', lanes: ['api'] }]);
    expect(web?.requests.map((item) => item.title)).toEqual(['Show the error message']);
    expect(api?.requests).toEqual([]);
  });

  it('keeps tasks of a lane that is gone, shared files, and people without a lane', () => {
    expect(view.strays.map((t) => t.id)).toEqual(['T-010']);
    expect(view.shared).toEqual(['package.json']);
    expect(view.withoutLane.map((member) => member.id)).toEqual(['shaurya']);
  });

  it('works without a report (it could not be read)', () => {
    const snapshot = { ...campusEats(tasks), report: null };
    expect(lanesView(snapshot, NOW).lanes[0]?.crossings).toEqual([]);
  });

  it(`flags changes in someone else's lane for ${RECENT_DAYS} days, then leaves them to the report`, () => {
    const snapshot = campusEats(tasks);
    const crossing = snapshot.report?.outOfLane[0];
    if (crossing === undefined) {
      throw new Error('the fixture has a crossing');
    }
    crossing.at = hoursAgo(RECENT_DAYS * 24 - 1);
    expect(lanesView(snapshot, NOW).lanes[0]?.crossings).toHaveLength(1);
    crossing.at = hoursAgo(RECENT_DAYS * 24 + 1);
    expect(lanesView(snapshot, NOW).lanes[0]?.crossings).toEqual([]);
  });
});

describe('lane status', () => {
  /** The status of the web lane with these tasks. */
  const status = (...tasks: Parameters<typeof campusEats>[0]) => {
    const lane = lanesView(campusEats(tasks), NOW).lanes[0];
    if (lane === undefined) {
      throw new Error('web is the first lane');
    }
    return laneStatus(lane, NOW);
  };
  const working = (id: string, hours: number) =>
    task(id, { state: 'in-progress', owner: 'riya', lastCommitAt: hoursAgo(hours) });

  it('says who is working on what, and how recently', () => {
    expect(status(working('T-002', 4), task('T-003', { state: 'in-review' }))).toEqual({
      tone: 'working',
      text: 'Working on Task T-002 · 4h ago',
      taskId: 'T-002',
    });
    expect(status(working('T-002', 4), working('T-003', 1)).text).toBe(
      'Working on Task T-002 and 1 more task · 4h ago',
    );
  });

  it('says how long a quiet task has gone without commits', () => {
    const quiet = { ...working('T-002', 96), quiet: true };
    expect(status(quiet)).toEqual({
      tone: 'quiet',
      text: 'No commits for 4 days on Task T-002',
      taskId: 'T-002',
    });
    // Someone else in the lane is still committing: the lane is working.
    expect(status(quiet, working('T-003', 2)).tone).toBe('working');
  });

  it('says what waits when nothing is in progress', () => {
    expect(status(task('T-003', { state: 'in-review' })).text).toBe(
      'Waiting for review: Task T-003',
    );
    expect(status(task('T-005'), task('T-006')).text).toBe(
      'Nothing in progress · next: Task T-005',
    );
    expect(status().text).toBe('No tasks yet');
    expect(status(task('T-001', { state: 'done' })).text).toBe('All done');
  });

  it('says when the next task still waits on another, instead of calling it next up', () => {
    const api = task('T-004', { lane: 'api', owner: 'arjun', state: 'in-progress' });
    const emails = task('T-005', { dependsOn: ['T-004', 'T-001'] });
    const done = task('T-001', { lane: 'api', state: 'done' });
    expect(status(emails, api, done).text).toBe(
      'Nothing in progress · next: Task T-005 (waits on T-004)',
    );
    const snapshot = campusEats([emails, api, done]);
    expect(waitsOn(snapshot, emails)).toEqual(['T-004']);
    // In review counts as finished, as in update and done; an unknown id doesn't.
    expect(waitsOn(campusEats([emails, { ...api, state: 'in-review' }, done]), emails)).toEqual([]);
    expect(waitsOn(campusEats([emails]), emails)).toEqual(['T-004', 'T-001']);
  });
});

describe('lane labels', () => {
  it('gives each lane a short bullet that no other lane shares', () => {
    expect(bulletLabels(['web', 'api'])).toEqual(
      new Map([
        ['web', 'W'],
        ['api', 'A'],
      ]),
    );
    expect(bulletLabels(['api', 'auth', 'web'])).toEqual(
      new Map([
        ['api', 'AP'],
        ['auth', 'AU'],
        ['web', 'W'],
      ]),
    );
    expect(bulletLabels(['ui-kit'])).toEqual(new Map([['ui-kit', 'U']]));
  });

  it("says what a task's newest commit says, in words for start and done", () => {
    const message = (subject: string | null) =>
      commitMessage({ id: 'T-012', lastCommitSubject: subject });
    expect(message('T-012: add password check')).toBe('add password check');
    expect(message('fix typo')).toBe('fix typo');
    expect(message('T-012: start')).toBe('Started the task');
    expect(message('T-012: start (taking over from riya)')).toBe('Took it over from riya');
    expect(message('T-012: done')).toBe('Marked it done');
    expect(message(null)).toBeNull();
    expect(message('T-012:')).toBeNull();
  });

  it('quotes a commit message, so it never reads like a state', () => {
    const words = (subject: string | null) =>
      lastCommitWords({ id: 'T-012', lastCommitSubject: subject });
    expect(words('T-012: wip')).toBe('last commit “wip”');
    expect(words('T-012: start')).toBe('started the task');
    expect(words('T-012: start (taking over from riya)')).toBe('took it over from riya');
    expect(words(null)).toBeNull();
  });

  it('remembers Lines or Tiles, and falls back to Lines', () => {
    expect(parseLaneView('tiles')).toBe('tiles');
    expect(parseLaneView('lines')).toBe('lines');
    expect(parseLaneView(null)).toBe('lines');
    expect(parseLaneView('kanban')).toBe('lines');
  });
});

describe('tile grid', () => {
  it('fills one screen: up to three side by side, then two rows', () => {
    expect([1, 2, 3, 4, 5, 6, 8].map((lanes) => tileGrid(lanes))).toEqual([
      { columns: 1, rows: 1 },
      { columns: 2, rows: 1 },
      { columns: 3, rows: 1 },
      { columns: 2, rows: 2 },
      { columns: 3, rows: 2 },
      { columns: 3, rows: 2 },
      { columns: 4, rows: 2 },
    ]);
    expect(tileGrid(0)).toEqual({ columns: 1, rows: 1 });
  });
});
