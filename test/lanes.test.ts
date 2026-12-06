import { describe, expect, it } from 'vitest';
import { expandBraces, globsMayOverlap, lanesForPath, literalPrefix } from '../src/core/lanes.js';
import { DEFAULT_SETTINGS, type Team } from '../src/core/team.js';

describe('literalPrefix', () => {
  it.each([
    ['src/auth/**', 'src/auth/'],
    ['src/*.ts', 'src/'],
    ['package.json', 'package.json'],
    ['**/*.test.ts', ''],
  ])('%j -> %j', (glob, prefix) => {
    expect(literalPrefix(glob)).toBe(prefix);
  });
});

describe('globsMayOverlap', () => {
  it('spots nested folders', () => {
    expect(globsMayOverlap('src/**', 'src/auth/**')).toBe(true);
    expect(globsMayOverlap('src/auth/**', 'src/ui/**')).toBe(false);
    expect(globsMayOverlap('**/*.test.ts', 'src/ui/**')).toBe(true);
  });
});

describe('lanesForPath', () => {
  const team: Team = {
    config: {
      version: 1,
      project: 'Demo',
      lanes: [
        { id: 'auth', owners: ['riya'], paths: ['src/auth/**'], rules: [] },
        {
          id: 'ui',
          owners: ['arjun'],
          paths: ['src/ui/**', 'src/{layout,theme}/*.css'],
          rules: [],
        },
      ],
      shared: [],
      settings: DEFAULT_SETTINGS,
    },
    members: [],
    contracts: [],
  };

  it('matches files to lanes with globs', () => {
    expect(lanesForPath(team, 'src/auth/login/form.tsx').map((lane) => lane.id)).toEqual(['auth']);
    expect(lanesForPath(team, 'src/theme/dark.css').map((lane) => lane.id)).toEqual(['ui']);
    expect(lanesForPath(team, 'README.md')).toEqual([]);
  });
});

describe('expandBraces', () => {
  it.each([
    ['src/auth/**', ['src/auth/**']],
    ['src/{pages,components}/**', ['src/pages/**', 'src/components/**']],
    ['{a,b}/{c,d}', ['a/c', 'a/d', 'b/c', 'b/d']],
    ['src/{x,{y,z}}.ts', ['src/x.ts', 'src/y.ts', 'src/z.ts']],
    ['src/{only}.ts', ['src/{only}.ts']],
    ['src/{open.ts', ['src/{open.ts']],
  ])('%s', (glob, expected) => {
    expect(expandBraces(glob)).toEqual(expected);
  });
});
