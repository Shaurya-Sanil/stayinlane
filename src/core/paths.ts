// Where things live. Paths in our data are always POSIX ("a/b/c") and
// relative to the repo root, exactly as git prints them. We only convert
// to the OS format (backslashes on Windows) at the moment we touch the disk.

import path from 'node:path';

export const TEAM_DIR = '.team';
export const TEAM_FILE = '.team/team.yml';
export const MEMBERS_DIR = '.team/members';
export const TASKS_DIR = '.team/tasks';
export const ARCHIVE_DIR = '.team/archive';
export const CONTRACTS_DIR = '.team/contracts';
export const RULES_FILE = '.team/RULES.md';

/** Turns a repo path like ".team/team.yml" into a full path on this computer. */
export function toDiskPath(repoRoot: string, repoPath: string): string {
  return path.join(repoRoot, ...repoPath.split('/'));
}

/** The member file for a member id, e.g. ".team/members/riya.yml". */
export function memberFile(memberId: string): string {
  return `${MEMBERS_DIR}/${memberId}.yml`;
}
