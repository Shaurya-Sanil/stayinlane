// How old is what we know about teammates? (docs/SPEC.md section 5.4)
// brief and status read fetched branches without a network call, so they
// always say when that data was downloaded.

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

/** "4 days", "1 day", "7 hours", "1 hour": for "no commits for ...". */
export function formatDuration(since: Date, now: Date): string {
  const hours = Math.max(0, Math.floor((now.getTime() - since.getTime()) / HOUR));
  if (hours >= 24) {
    const days = Math.floor(hours / 24);
    return `${days} day${days === 1 ? '' : 's'}`;
  }
  return `${hours} hour${hours === 1 ? '' : 's'}`;
}

/** "just now", "5m ago", "2h ago", "3d ago". */
export function formatAge(then: Date, now: Date): string {
  const elapsed = Math.max(0, now.getTime() - then.getTime());
  if (elapsed < MINUTE) {
    return 'just now';
  }
  if (elapsed < HOUR) {
    return `${Math.floor(elapsed / MINUTE)}m ago`;
  }
  if (elapsed < DAY) {
    return `${Math.floor(elapsed / HOUR)}h ago`;
  }
  return `${Math.floor(elapsed / DAY)}d ago`;
}

/** e.g. "as of last fetch: 2h ago; refresh: npx stayonlane sync" */
export function fetchNote(fetchedAt: Date | null, now: Date, command: string): string {
  const age =
    fetchedAt === null ? 'never fetched' : `as of last fetch: ${formatAge(fetchedAt, now)}`;
  return `${age}; refresh: ${command} sync`;
}
