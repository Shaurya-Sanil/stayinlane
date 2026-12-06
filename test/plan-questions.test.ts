// `stayonlane plan` (docs/SPEC.md sections 13.1-13.3): the questions, and the
// two drafts they become. A script plays the leader at the keyboard.

import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { askPlanQuestions, type QuestionIo } from '../src/cli/commands/plan.js';
import { checkPlanDraft, folderOutline, writePlanDraft } from '../src/core/ops/plan.js';
import { PLAN_FILE, PLAN_REQUEST_FILE } from '../src/core/paths.js';
import { openRepo } from '../src/core/repo.js';
import type { Member, Team } from '../src/core/team.js';
import { DEFAULT_SETTINGS } from '../src/core/team.js';
import { gitIn, runCli, writeRepoFile } from './helpers/sandbox.js';
import { createWorld, type World } from './helpers/team-world.js';

/** Answers questions from a list, in order, and records everything said. */
function scripted(answers: string[]): QuestionIo & { transcript: string[] } {
  const transcript: string[] = [];
  return {
    transcript,
    async ask(question, fallback = '') {
      const answer = answers.shift();
      if (answer === undefined) {
        throw new Error(`no answer left for: ${question}`);
      }
      transcript.push(`? ${question}${fallback ? ` [${fallback}]` : ''} > ${answer}`);
      return answer === '' ? fallback : answer;
    },
    say(line = '') {
      transcript.push(line);
    },
  };
}

const shaurya: Member = { id: 'shaurya', name: 'Shaurya', role: 'leader', emails: [] };
const team: Team = {
  config: { version: 1, project: 'Campus Eats', lanes: [], shared: [], settings: DEFAULT_SETTINGS },
  members: [shaurya],
  contracts: [],
};

describe('the plan questions', () => {
  it('asks until each answer is usable, and suggests ids', async () => {
    const io = scripted([
      '', // an empty idea is asked again
      'A food ordering app for our campus canteen.',
      'backend',
      'Riya Sharma',
      '', // takes the suggested id, riya
      'riya-s',
      'frontend, design',
      'Arjun',
      'Arjun!', // not an id
      'shaurya', // taken
      'arjun-m',
      '',
      'x'.repeat(81), // too long
      'testing',
      '', // no more teammates
    ]);
    const answers = await askPlanQuestions(io, team, shaurya);

    expect(answers).toEqual({
      idea: 'A food ordering app for our campus canteen.',
      members: [
        { id: 'shaurya', name: 'Shaurya', work: 'backend' },
        { id: 'riya', name: 'Riya Sharma', github: 'riya-s', work: 'frontend, design' },
        { id: 'arjun-m', name: 'Arjun', work: 'testing' },
      ],
    });
    expect(io.transcript).toContain(
      '? What kind of work suits you, Shaurya? (e.g. frontend, backend, design, testing; Enter to skip) > backend',
    );
    expect(io.transcript).toContain('?   Member id [riya] > ');
    expect(io.transcript).toContain(
      '  An id uses lowercase letters, digits and dashes, e.g. riya or riya-s.',
    );
    expect(io.transcript).toContain('  "shaurya" is taken; pick another.');
    expect(io.transcript).toContain('  Please keep it under 80 characters (that was 81).');
  });
});

describe('folderOutline', () => {
  it('lists folders two levels deep, then top-level files, without .team/', () => {
    const files = [
      '.team/team.yml',
      'README.md',
      'package.json',
      'src/main.tsx',
      'src/pages/login/Login.tsx',
      'src/components/Button.tsx',
      'server/index.js',
      ...['a', 'b', 'c', 'd', 'e'].map((name) => `docs/${name}.md`),
    ];
    expect(folderOutline(files)).toBe(
      [
        '- docs/ (5 files)',
        '- server/ (index.js)',
        '- src/ (main.tsx)',
        '  - src/components/',
        '  - src/pages/',
        '- README.md',
        '- package.json',
      ].join('\n'),
    );
    expect(folderOutline(['.team/team.yml'])).toBe(
      'No code yet: choose folders that fit the stack.',
    );
    expect(folderOutline(['a', 'b', 'c'], 2)).toBe('- a\n- b\n- ...and 1 more');
  });
});

describe('the drafts', () => {
  let world: World;

  beforeAll(async () => {
    world = await createWorld();
    const init = await runCli(
      world.leader,
      ...['init', '--yes', '--project', 'Campus Eats', '--member', 'shaurya', '--name', 'Shaurya'],
    );
    expect(init.code, init.stderr).toBe(0);
    await writeRepoFile(world.leader, 'src/pages/home.tsx', 'export {};\n');
    await gitIn(world.leader, 'add', '-A');
    await gitIn(world.leader, 'commit', '-q', '-m', 'a page');
  });

  afterAll(async () => {
    await world.cleanup();
  });

  it('writes plan.yml for the AI to fill in, and the request it follows', async () => {
    const repo = await openRepo(world.leader);
    await writePlanDraft(repo, {
      idea: 'A food ordering app: order ahead, pick up.',
      members: [
        { id: 'shaurya', name: 'Shaurya', work: 'backend' },
        { id: 'riya', name: 'Riya Sharma', github: 'riya-s', work: 'frontend, design' },
        { id: 'arjun', name: 'Arjun' },
      ],
    });

    expect(await readFile(path.join(world.leader, PLAN_FILE), 'utf8')).toBe(
      '# Written by "npx stayonlane plan". Your AI fills in the rest, following .team/plan-request.md.\n' +
        '# Check it with: npx stayonlane plan check. Nothing is shared until: npx stayonlane plan apply\n' +
        '\n' +
        'version: 1\n' +
        'idea: "A food ordering app: order ahead, pick up."\n' +
        'stack: ""\n' +
        'members:\n' +
        '  - { id: shaurya, name: Shaurya, work: backend }\n' +
        '  - { id: riya, name: Riya Sharma, github: riya-s, work: "frontend, design" }\n' +
        '  - { id: arjun, name: Arjun }\n' +
        'lanes: []\n' +
        'shared: []\n' +
        'contracts: []\n' +
        'tasks: []\n',
    );

    const request = await readFile(path.join(world.leader, PLAN_REQUEST_FILE), 'utf8');
    expect(request).toContain('# Plan the work for Campus Eats');
    expect(request).toContain('A food ordering app: order ahead, pick up.');
    expect(request).toContain(
      '- shaurya (Shaurya, the leader): backend\n' +
        '- riya (Riya Sharma): frontend, design\n' +
        '- arjun (Arjun): no preference given',
    );
    expect(request).toContain('- src/\n  - src/pages/\n');
    expect(request).toContain('Nothing yet: this is a new team.');
    expect(request).toContain('Run `npx stayonlane plan check`');
    expect(request).not.toContain('{{');
  });

  it('writes a draft that reads, and says the AI has not filled it in yet', async () => {
    await expect(checkPlanDraft(await openRepo(world.leader))).rejects.toThrow(
      "the plan has no lanes and no tasks yet: your AI hasn't filled it in",
    );
  });

  it('needs a person at a terminal to answer', async () => {
    const result = await runCli(world.leader, 'plan');
    expect(result.code).toBe(2);
    expect(result.stderr).toBe(
      'Error: plan asks you questions, so it needs a terminal.\n' +
        'Fix: run "npx stayonlane plan" yourself in a terminal (or write .team/plan.yml by hand: docs/SPEC.md section 13.3)\n',
    );
  });

  it('refuses someone who is not on the team', async () => {
    await gitIn(world.riya, 'pull', '-q');
    const result = await runCli(world.riya, 'plan');
    expect(result.code).toBe(1);
    expect(result.stderr).toContain("isn't linked to a team member");
  });
});
