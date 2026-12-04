// Per-clone state in <git common dir>/stayinlane/state.json. It lives inside
// .git/, so it's never committed and each person (each clone) has their own.
// `sync` writes what changed; `brief` prints it without running git diff.

import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import type { Repo } from './repo.js';

export interface LocalState {
  /** Short lines describing what changed at the last sync, e.g. "new task T-015 for you". */
  lastSyncChanges: string[];
}

const EMPTY_STATE: LocalState = { lastSyncChanges: [] };

function statePath(repo: Repo): string {
  return path.join(repo.commonDir, 'stayinlane', 'state.json');
}

/** Reads the state. A missing or damaged file just means "nothing saved yet". */
export async function readState(repo: Repo): Promise<LocalState> {
  try {
    const raw = JSON.parse(await readFile(statePath(repo), 'utf8')) as Partial<LocalState>;
    const changes = Array.isArray(raw.lastSyncChanges) ? raw.lastSyncChanges : [];
    return { lastSyncChanges: changes.filter((line) => typeof line === 'string') };
  } catch {
    return { ...EMPTY_STATE };
  }
}

export async function writeState(repo: Repo, state: LocalState): Promise<void> {
  const file = statePath(repo);
  await mkdir(path.dirname(file), { recursive: true });
  await writeFile(file, `${JSON.stringify(state, null, 2)}\n`);
}
