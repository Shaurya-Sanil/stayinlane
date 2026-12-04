// Node.js version check. main.ts loads this before anything else, so this
// file must not import anything and must stick to plain JavaScript that old
// Node versions understand (no `??`, no `?.`): its whole job is to run on an
// old Node and explain the problem politely.

/** Oldest Node we support: `path.matchesGlob`, which we use for lanes, became stable in 22.20. */
export const MIN_NODE_VERSION = '22.20.0';

type Version = [major: number, minor: number, patch: number];

/** Turns "v22.20.0" or "24.1.0-nightly..." into [22, 20, 0], or null if it isn't a version. */
function parseVersion(text: string): Version | null {
  const match = /^v?(\d+)\.(\d+)\.(\d+)/.exec(text.trim());
  if (match === null) {
    return null;
  }
  return [Number(match[1]), Number(match[2]), Number(match[3])];
}

/** Negative if a is older than b, 0 if equal, positive if a is newer. */
function compareVersions(a: Version, b: Version): number {
  if (a[0] !== b[0]) {
    return a[0] - b[0];
  }
  if (a[1] !== b[1]) {
    return a[1] - b[1];
  }
  return a[2] - b[2];
}

/**
 * True when `version` is MIN_NODE_VERSION or newer.
 * Numbers are compared as numbers, so 22.2 counts as older than 22.20.
 * If the version can't be read at all, we let it run: better to try than
 * to block someone because of our own parsing.
 */
export function isNodeSupported(version: string): boolean {
  const actual = parseVersion(version);
  const minimum = parseVersion(MIN_NODE_VERSION);
  if (actual === null || minimum === null) {
    return true;
  }
  return compareVersions(actual, minimum) >= 0;
}

/** The two-line message shown on an old Node (format from docs/SPEC.md section 7). */
export function nodeVersionError(version: string): string {
  return (
    `Error: stayinlane needs Node.js ${MIN_NODE_VERSION} or newer, but this computer has ${version}.\n` +
    'Fix: install the LTS version from https://nodejs.org, then open a new terminal.\n'
  );
}
