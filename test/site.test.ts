// `stayinlane site` (docs/SPEC.md section 12.5): the pages plus the team's
// data in one folder, read-only, with no emails, and never written over
// someone's own files.

import { mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { openRepo } from '../src/core/repo.js';
import type { Snapshot } from '../src/core/snapshot-types.js';
import { SITE_MARKER, exportSite, withSnapshot } from '../src/site/export.js';
import { SNAPSHOT_ELEMENT_ID } from '../src/site/inline-data.js';
import { makeTempDir, removeDir, runCli } from './helpers/sandbox.js';
import { createWorld, type World } from './helpers/team-world.js';

let world: World;
let outside: string;

/** The data the page will read: the text of its JSON <script>, parsed. */
function dataIn(html: string): Snapshot {
  const start = html.indexOf(`<script type="application/json" id="${SNAPSHOT_ELEMENT_ID}">`);
  expect(start).toBeGreaterThan(-1);
  const text = html.slice(html.indexOf('>', start) + 1, html.indexOf('</script>', start));
  return JSON.parse(text) as Snapshot;
}

beforeAll(async () => {
  world = await createWorld();
  outside = await makeTempDir();
  const L = world.leader;
  for (const args of [
    ['init', '--yes', '--project', 'Demo', '--member', 'shaurya', '--name', 'Shaurya'],
    ['member', 'add', 'riya', '--name', 'Riya', '--email', 'riya@example.com'],
    ['lane', 'add', 'auth', '--paths', 'src/auth/**', '--owner', 'riya'],
    ['task', 'new', '</script><script>alert(1)</script> $& page', '--lane', 'auth'],
  ]) {
    const result = await runCli(L, ...args);
    expect(result.code, result.stderr).toBe(0);
  }
});

afterAll(async () => {
  await world.cleanup();
  await removeDir(outside);
});

describe('site export', () => {
  it('writes the pages with the data inside, for anyone to read', async () => {
    const out = path.join(outside, 'public');
    const { files } = await exportSite(await openRepo(world.leader), { out, cwd: outside });

    // Asset names carry a hash of their content, so their order varies.
    expect(files).toHaveLength(4);
    expect(files).toEqual(
      expect.arrayContaining([
        SITE_MARKER,
        expect.stringMatching(/^assets\/index-[\w-]+\.css$/),
        expect.stringMatching(/^assets\/index-[\w-]+\.js$/),
        'index.html',
      ]),
    );
    const html = await readFile(path.join(out, 'index.html'), 'utf8');
    // Relative paths: it works under any GitHub Pages sub-path.
    expect(html).toContain('src="./assets/');
    expect(html).not.toContain('stayinlane-token');

    const data = dataIn(html);
    expect(data).toMatchObject({ project: 'Demo', mode: 'site', me: null, brief: null });
    expect(data.branch).toBeNull();
    expect(data.members.map((member) => member.id)).toEqual(['riya', 'shaurya']);
    // Public, so no emails anywhere in it.
    expect(html).not.toContain('@example.com');
  });

  it('keeps the data inside its tag, whatever the tasks say', async () => {
    const html = await readFile(path.join(outside, 'public', 'index.html'), 'utf8');
    expect(html).not.toContain('<script>alert(1)');
    expect(dataIn(html).tasks[0]?.title).toBe('</script><script>alert(1)</script> $& page');

    // "$&" in the data is text, not a replace() pattern.
    const page = withSnapshot('<head></head>', { title: '$&' } as unknown as Snapshot);
    expect(page).toContain('{"title":"$&"}');
  });

  it("refuses a folder with files it didn't write, and leaves them alone", async () => {
    const theirs = path.join(outside, 'my-stuff');
    await mkdir(theirs);
    await writeFile(path.join(theirs, 'notes.txt'), 'mine');

    await expect(
      exportSite(await openRepo(world.leader), { out: 'my-stuff', cwd: outside }),
    ).rejects.toThrow("my-stuff/ already has files that stayinlane didn't write");
    expect(await readdir(theirs)).toEqual(['notes.txt']);

    await expect(
      exportSite(await openRepo(world.leader), { out: 'my-stuff/notes.txt', cwd: outside }),
    ).rejects.toThrow('my-stuff/notes.txt is a file, not a folder.');
  });

  it('replaces its own folder, old files included', async () => {
    const out = path.join(outside, 'public');
    await writeFile(path.join(out, 'assets', 'index-old.js'), '// an older build');

    const { files } = await exportSite(await openRepo(world.leader), { out, cwd: outside });
    expect(files).not.toContain('assets/index-old.js');
    expect(files).toHaveLength(4);
  });
});

describe('stayinlane site', () => {
  it('writes _site by default and says what it did', async () => {
    const result = await runCli(world.leader, 'site');
    expect(result.code, result.stderr).toBe(0);
    expect(result.stdout).toContain('Wrote the board for Demo to _site/ (4 files, 1 task).');
    expect(await readdir(path.join(world.leader, '_site'))).toContain('index.html');
    // Inside the repo: say how to keep it out of git, until it is.
    expect(result.stderr).toContain('_site/ is inside your repo, so git sees it as new files');
    expect(result.stderr).toContain('add the line "_site/" to .gitignore');
    await writeFile(path.join(world.leader, '.gitignore'), '_site/\n');
    expect((await runCli(world.leader, 'site')).stderr).toBe('');

    const extra = await runCli(world.leader, 'site', 'public');
    expect(extra.code).toBe(2);
  });
});
