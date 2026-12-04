import { describe, expect, it } from 'vitest';
import { DEFAULT_BUDGETS } from '../src/core/budgets.js';
import { generateFiles, laneHome } from '../src/core/generate.js';
import { blockBody } from '../src/core/markers.js';
import { DEFAULT_SETTINGS, type FileSource, type Lane, type Team } from '../src/core/team.js';
import { estimateTokens } from '../src/core/text.js';

function memorySource(files: Record<string, string>): FileSource {
  return {
    async read(path) {
      return files[path] ?? null;
    },
    async list() {
      return [];
    },
  };
}

function makeTeam(agents: string[], lanes: Lane[] = []): Team {
  return {
    config: {
      version: 1,
      project: 'Demo',
      lanes,
      shared: [],
      settings: { ...DEFAULT_SETTINGS, agents },
    },
    members: [{ id: 'riya', name: 'Riya', role: 'member', emails: [] }],
    contracts: [],
  };
}

const authLane: Lane = {
  id: 'auth',
  owners: ['riya'],
  paths: ['src/auth/**'],
  rules: [],
  notes: 'Use the useAuth() hook.',
};

describe('generateFiles', () => {
  it('writes the AGENTS.md block within its token budget', async () => {
    const changes = await generateFiles(makeTeam([]), memorySource({}), []);
    const agents = changes.get('AGENTS.md') ?? '';
    expect(agents).toContain('Run `npx stayinlane brief` and follow it.');
    expect(estimateTokens(blockBody(agents, 'html') ?? '')).toBeLessThanOrEqual(
      DEFAULT_BUDGETS.agentsBlock,
    );
    expect(changes.has('CLAUDE.md')).toBe(false);
  });

  it('adds pointer files only for tools that need them', async () => {
    const changes = await generateFiles(makeTeam(['claude', 'gemini']), memorySource({}), []);
    expect(blockBody(changes.get('CLAUDE.md') ?? '', 'html')).toBe('@AGENTS.md\n');
    expect(JSON.parse(changes.get('.gemini/settings.json') ?? '{}')).toEqual({
      context: { fileName: ['AGENTS.md', 'GEMINI.md'] },
    });
  });

  it("keeps the user's own Gemini settings", async () => {
    const existing = JSON.stringify({ theme: 'dark', context: { fileName: ['NOTES.md'] } });
    const changes = await generateFiles(
      makeTeam(['gemini']),
      memorySource({ '.gemini/settings.json': existing }),
      [],
    );
    expect(JSON.parse(changes.get('.gemini/settings.json') ?? '{}')).toEqual({
      theme: 'dark',
      context: { fileName: ['AGENTS.md', 'NOTES.md'] },
    });
  });

  it('writes a tiny AGENTS.md (and pointer) in the home folder of lanes with notes', async () => {
    const changes = await generateFiles(makeTeam(['claude'], [authLane]), memorySource({}), []);
    const laneFile = changes.get('src/auth/AGENTS.md') ?? '';
    expect(blockBody(laneFile, 'html')).toBe('Lane: auth (owner: Riya). Use the useAuth() hook.\n');
    expect(estimateTokens(laneFile)).toBeLessThanOrEqual(DEFAULT_BUDGETS.laneAgents);
    expect(changes.has('src/auth/CLAUDE.md')).toBe(true);
  });

  it('returns nothing when every file is already up to date', async () => {
    const team = makeTeam(['claude'], [authLane]);
    const first = await generateFiles(team, memorySource({}), []);
    const second = await generateFiles(
      team,
      memorySource(Object.fromEntries(first) as Record<string, string>),
      [],
    );
    expect(second.size).toBe(0);
  });

  it('removes blocks that are no longer wanted', async () => {
    const team = makeTeam([], [authLane]);
    const first = await generateFiles(team, memorySource({ 'src/auth/AGENTS.md': '# mine\n' }), []);
    const files = Object.fromEntries(first) as Record<string, string>;

    const withoutNotes = makeTeam([], [{ ...authLane, notes: undefined } as Lane]);
    const second = await generateFiles(withoutNotes, memorySource(files), ['src/auth/AGENTS.md']);
    expect(second.get('src/auth/AGENTS.md')).toBe('# mine\n');
  });
});

describe('laneHome', () => {
  it.each([
    [['src/auth/**'], 'src/auth'],
    [['src/pages/login/*.tsx', 'server/**'], 'src/pages/login'],
    [['src/router.tsx'], 'src'],
    [['**/*.test.ts'], null],
  ])('%j -> %j', (paths, expected) => {
    expect(laneHome({ id: 'x', owners: [], paths, rules: [] })).toBe(expected);
  });
});
