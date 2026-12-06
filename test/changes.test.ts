import { describe, expect, it } from 'vitest';
import type { Board, BoardTask, TaskState } from '../src/core/board.js';
import { capLines, changedSections, describeTaskChanges } from '../src/core/changes.js';
import { DEFAULT_SETTINGS, type Member, type Team } from '../src/core/team.js';

const riya: Member = { id: 'riya', name: 'Riya', role: 'member', emails: [] };
const team: Team = {
  config: { version: 1, project: 'Demo', lanes: [], shared: [], settings: DEFAULT_SETTINGS },
  members: [riya, { id: 'arjun', name: 'Arjun', role: 'member', emails: [] }],
  contracts: [],
};

function entry(id: string, title: string, state: TaskState, owner?: string): BoardTask {
  return {
    task: {
      id,
      title,
      lane: 'ui',
      status: state === 'in-review' ? 'done' : state,
      dependsOn: [],
      contracts: [],
      body: '',
      ...(owner !== undefined && { owner }),
    },
    state,
    fileName: `${id}.md`,
    branch: null,
    onMain: null,
    lastCommitAt: null,
    lastCommitSubject: null,
  };
}

const board = (tasks: BoardTask[]): Board => ({
  tasks,
  mainRev: null,
  fetchedAt: null,
  warnings: [],
});

describe('describeTaskChanges', () => {
  it('describes new tasks, claims, reviews, merges and reassignments', () => {
    const before = board([
      entry('T-001', 'Login', 'todo', 'arjun'),
      entry('T-002', 'Navbar', 'in-progress', 'arjun'),
      entry('T-003', 'Footer', 'in-review', 'arjun'),
      entry('T-004', 'Theme', 'todo', 'arjun'),
      entry('T-005', 'Search', 'in-progress', 'arjun'),
      entry('T-006', 'Same', 'todo'),
    ]);
    const after = board([
      entry('T-001', 'Login', 'in-progress', 'arjun'),
      entry('T-002', 'Navbar', 'in-review', 'arjun'),
      entry('T-003', 'Footer', 'done', 'arjun'),
      entry('T-004', 'Theme', 'todo', 'riya'),
      entry('T-005', 'Search', 'todo', 'arjun'),
      entry('T-006', 'Same', 'todo'),
      entry('T-007', 'Profile', 'todo', 'riya'),
      entry('T-008', 'Old', 'done', 'riya'),
    ]);
    expect(describeTaskChanges(before, after, riya, team)).toEqual([
      'Arjun started T-001 Login',
      'T-002 Navbar is in review (Arjun)',
      'T-003 Footer is done',
      'T-004 Theme is now yours',
      'T-005 Search is open again',
      'new task T-007 Profile for you',
    ]);
  });
});

describe('changedSections', () => {
  it('names added, changed and removed sections', () => {
    const before = '# Rules\n## Naming\ncamelCase\n## Git\nsmall commits\n## Old\nx\n';
    const after = '# Rules\n## Naming\nkebab-case\n## Git\nsmall commits\n## New\ny\n';
    expect(changedSections(before, after)).toEqual(['Naming', 'Old', 'New']);
    expect(changedSections(before, before.replace(/\n/g, '\r\n'))).toEqual([]);
  });
});

describe('capLines', () => {
  it('keeps at most 10 lines', () => {
    const lines = Array.from({ length: 14 }, (_, i) => `line ${i}`);
    const capped = capLines(lines, 'npx stayonlane status');
    expect(capped).toHaveLength(10);
    expect(capped[9]).toBe('...and 5 more (npx stayonlane status)');
    expect(capLines(['a'], 'x')).toEqual(['a']);
  });
});
