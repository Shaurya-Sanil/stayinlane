// `stayinlane site`: the same pages as `ui`, as a read-only website in a
// folder (docs/SPEC.md section 12.5). The team's data goes inside
// index.html, so the folder works on GitHub Pages under any sub-path, or on
// any other static host, with no server code.

import { cp, mkdir, readFile, readdir, rm, stat, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { LanesError } from '../core/errors.js';
import { git } from '../core/git.js';
import type { Repo } from '../core/repo.js';
import { loadSnapshot } from '../core/snapshot.js';
import type { Snapshot } from '../core/snapshot-types.js';
import { WEB_DIR, requireBuiltPages } from '../ui/server.js';
import { SNAPSHOT_ELEMENT_ID } from './inline-data.js';

/** The file that marks a folder as ours: we may replace what's in it. */
export const SITE_MARKER = '.stayinlane-site';

const MARKER_TEXT =
  'This folder was made by `stayinlane site`. Each run replaces everything in it,\n' +
  'so keep your own files somewhere else.\n';

export interface SiteOptions {
  /** The folder to write, absolute or relative to `cwd`. */
  out: string;
  /** Where `out` is relative to (the folder the command runs in). */
  cwd: string;
  /** Where the built pages are (tests may point elsewhere). */
  webDir?: string;
  now?: Date;
}

export interface SiteResult {
  snapshot: Snapshot;
  /** The files written, relative to the folder, POSIX style, sorted. */
  files: string[];
  /**
   * The folder as a repo path (e.g. "_site/") if it's inside the repo and
   * not in .gitignore: git then sees it as new files. Otherwise null.
   */
  notIgnored: string | null;
}

export async function exportSite(repo: Repo, options: SiteOptions): Promise<SiteResult> {
  const webDir = options.webDir ?? WEB_DIR;
  await requireBuiltPages(webDir);
  const snapshot = await loadSnapshot(repo, 'site', options.now);
  const out = path.resolve(options.cwd, options.out);
  // For messages: the folder as you'd type it, e.g. "_site/".
  const shown = `${path.relative(options.cwd, out).split(path.sep).join('/') || '.'}/`;

  await prepareFolder(out, shown, snapshot.command);
  await cp(webDir, out, { recursive: true });
  const html = await readFile(path.join(webDir, 'index.html'), 'utf8');
  await writeFile(path.join(out, 'index.html'), withSnapshot(html, snapshot));
  await writeFile(path.join(out, SITE_MARKER), MARKER_TEXT);

  return {
    snapshot,
    files: (await listFiles(out)).sort(),
    notIgnored: await notIgnored(repo, out),
  };
}

/** The folder as a repo path, if git would see its files as new (inside the repo, not ignored). */
async function notIgnored(repo: Repo, out: string): Promise<string | null> {
  const relative = path.relative(repo.root, out);
  if (relative === '' || relative.startsWith('..') || path.isAbsolute(relative)) {
    return null;
  }
  const folder = `${relative.split(path.sep).join('/')}/`;
  // Exit code 0: a .gitignore rule covers it.
  const check = await git(repo.root, ['check-ignore', '-q', folder], { allowFailure: true });
  return check.code === 0 ? null : folder;
}

/**
 * Makes sure we may write into `out`: it's new, empty, or made by us (it has
 * the marker). We never write into a folder holding someone's own files.
 */
async function prepareFolder(out: string, shown: string, command: string): Promise<void> {
  let entries: string[];
  try {
    if (!(await stat(out)).isDirectory()) {
      throw new LanesError(
        `${shown.slice(0, -1)} is a file, not a folder.`,
        `${command} site --out <a new folder>`,
      );
    }
    entries = await readdir(out);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') {
      await mkdir(out, { recursive: true });
      return;
    }
    throw error;
  }
  if (entries.length > 0 && !entries.includes(SITE_MARKER)) {
    throw new LanesError(
      `${shown} already has files that stayinlane didn't write, so it won't touch them.`,
      `${command} site --out <a new or empty folder>   (e.g. _site)`,
    );
  }
  // Ours: empty it, so files from an older build (assets get new names) don't pile up.
  await Promise.all(
    entries.map((entry) => rm(path.join(out, entry), { recursive: true, force: true })),
  );
}

/**
 * Puts the data into the page, where the page's JavaScript looks for it.
 * Every "<" in the JSON becomes "<" (the same character, as JSON reads
 * it), so a task titled "</script>" can't end the tag early.
 */
export function withSnapshot(html: string, snapshot: Snapshot): string {
  const json = JSON.stringify(snapshot).replace(/</g, '\\u003c');
  const tag = `<script type="application/json" id="${SNAPSHOT_ELEMENT_ID}">${json}</script>`;
  if (!html.includes('</head>')) {
    throw new Error('the built index.html has no </head>');
  }
  // A function, not a string: a "$" in the data must not be read as a pattern.
  return html.replace('</head>', () => `  ${tag}\n  </head>`);
}

async function listFiles(folder: string, prefix = ''): Promise<string[]> {
  const files: string[] = [];
  for (const entry of await readdir(folder, { withFileTypes: true })) {
    const relative = prefix === '' ? entry.name : `${prefix}/${entry.name}`;
    if (entry.isDirectory()) {
      files.push(...(await listFiles(path.join(folder, entry.name), relative)));
    } else {
      files.push(relative);
    }
  }
  return files;
}
