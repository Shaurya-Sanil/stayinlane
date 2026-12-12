// Per-clone state in <git common dir>/stayonlane/state.json. It lives inside
// .git/, so it's never committed and each person (each clone) has their own.
// `sync` writes what changed; `brief` prints it without running git diff.
// `update` keeps when you last gave your update, so the next one starts there.

import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import type { Repo } from './repo.js';

export interface LocalState {
  /** Short lines describing what changed at the last sync, e.g. "new task T-015 for you". */
  lastSyncChanges: string[];
  /** When `update` last ran here (ISO time), or null if never. */
  lastUpdateAt: string | null;
}

const EMPTY_STATE: LocalState = { lastSyncChanges: [], lastUpdateAt: null };

function statePath(repo: Repo): string {
  return path.join(repo.commonDir, 'stayonlane', 'state.json');
}

/** Reads the state. A missing or damaged file just means "nothing saved yet". */
export async function readState(repo: Repo): Promise<LocalState> {
  try {
    const raw = JSON.parse(await readFile(statePath(repo), 'utf8')) as Partial<LocalState>;
    const changes = Array.isArray(raw.lastSyncChanges) ? raw.lastSyncChanges : [];
    const updateAt =
      typeof raw.lastUpdateAt === 'string' && !Number.isNaN(Date.parse(raw.lastUpdateAt))
        ? raw.lastUpdateAt
        : null;
    return {
      lastSyncChanges: changes.filter((line) => typeof line === 'string'),
      lastUpdateAt: updateAt,
    };
  } catch {
    return { ...EMPTY_STATE };
  }
}

/** Saves the given fields and keeps the rest: sync and update each own one field. */
export async function writeState(repo: Repo, changes: Partial<LocalState>): Promise<void> {
  const file = statePath(repo);
  const state = { ...(await readState(repo)), ...changes };
  await mkdir(path.dirname(file), { recursive: true });
  await writeFile(file, `${JSON.stringify(state, null, 2)}\n`);
}
