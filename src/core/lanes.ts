// Lanes are defined by path globs like "src/auth/**" (docs/SPEC.md section 9).

import path from 'node:path';
import type { Lane, Team } from './team.js';

/** The part of a glob before any wildcard: "src/auth/**" -> "src/auth/". */
export function literalPrefix(glob: string): string {
  const wildcard = glob.search(/[*?[{]/);
  return wildcard === -1 ? glob : glob.slice(0, wildcard);
}

/**
 * True if two globs could match the same file. We compare their fixed
 * prefixes: if one is inside the other, they may overlap. It can be cautious
 * (warn when they don't really overlap), which is fine for a warning.
 */
export function globsMayOverlap(a: string, b: string): boolean {
  const prefixA = literalPrefix(a);
  const prefixB = literalPrefix(b);
  return prefixA.startsWith(prefixB) || prefixB.startsWith(prefixA);
}

/** Existing lanes whose paths may overlap with `paths`. */
export function overlappingLanes(lanes: Lane[], paths: string[]): Lane[] {
  return lanes.filter((lane) =>
    lane.paths.some((existing) => paths.some((candidate) => globsMayOverlap(existing, candidate))),
  );
}

/** Every lane whose globs match a repo path (POSIX, relative to the root). */
export function lanesForPath(team: Team, file: string): Lane[] {
  return team.config.lanes.filter((lane) =>
    lane.paths.some((glob) => path.posix.matchesGlob(file, glob)),
  );
}
