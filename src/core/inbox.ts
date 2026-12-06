// The ideas inbox (docs/SPEC.md section 14.5): ideas anyone can propose, and
// requests one lane makes of another. In many student groups one person
// decides everything and the others' ideas never land anywhere. Here any
// member can put an idea in writing, and when it becomes a task, the task
// remembers whose idea it was (`from`).
//
// Each item is its own file, `.team/inbox/<member>-<slug>.md`, so two people
// adding items at the same time never touch the same file.

import { LanesError } from './errors.js';
import { parseFrontmatter, stringifyFrontmatter } from './frontmatter.js';
import { INBOX_DIR } from './paths.js';
import { leaders, type FileSource, type Lane, type Member, type Team } from './team.js';
import { clipText, plainStyle, slugify, type TextStyle } from './text.js';
import { optionalString, requireString, type FieldContext } from './yaml-io.js';

export const INBOX_KINDS = ['idea', 'request'] as const;
export type InboxKind = (typeof INBOX_KINDS)[number];

export interface InboxItem {
  /** The file name without ".md", e.g. "riya-dark-mode-toggle". People type this. */
  id: string;
  kind: InboxKind;
  /** The member who made it. */
  from: string;
  /** Which lane it's for. Required for a request, optional for an idea. */
  lane?: string;
  title: string;
  /** The markdown under the header: more detail, if they gave any. */
  details: string;
}

export const MAX_TITLE_LENGTH = 80;

export function inboxPath(id: string): string {
  return `${INBOX_DIR}/${id}.md`;
}

export function parseInboxItem(text: string, fileName: string): InboxItem {
  const file = `${INBOX_DIR}/${fileName}`;
  const { data, body } = parseFrontmatter(text, file);
  const context: FieldContext = { file };
  const kind = requireString(data, 'kind', context, 'kind: idea');
  if (!(INBOX_KINDS as readonly string[]).includes(kind)) {
    throw new LanesError(
      `${file}: kind "${kind}" isn't one of ${INBOX_KINDS.join(', ')}.`,
      'set it like: kind: idea',
    );
  }
  const item: InboxItem = {
    id: fileName.replace(/\.md$/, ''),
    kind: kind as InboxKind,
    from: requireString(data, 'from', context, 'from: riya'),
    title: requireString(data, 'title', context, 'title: Dark mode toggle'),
    details: body,
  };
  const lane = optionalString(data, 'lane', context, 'lane: web');
  if (lane !== undefined) {
    item.lane = lane;
  }
  return item;
}

/** Writes an item file. The field order matches SPEC section 14.5. */
export function serializeInboxItem(item: InboxItem): string {
  return stringifyFrontmatter(
    { kind: item.kind, from: item.from, lane: item.lane, title: item.title },
    item.details,
  );
}

/** Every item, in file-name order (stable, so the list doesn't jump around). */
export async function readInbox(source: FileSource): Promise<InboxItem[]> {
  const names = (await source.list(INBOX_DIR)).filter((name) => name.endsWith('.md'));
  const items: InboxItem[] = [];
  for (const name of names.sort()) {
    const text = await source.read(`${INBOX_DIR}/${name}`);
    if (text !== null) {
      items.push(parseInboxItem(text, name));
    }
  }
  return items;
}

/**
 * A new item's id: "<member>-<slug of the title>", with "-2", "-3"... added if
 * that member already has an item with the same start.
 */
export function newInboxId(from: string, title: string, taken: string[]): string {
  const base = `${from}-${slugify(title, 40, 'idea')}`;
  let id = base;
  for (let n = 2; taken.includes(id); n++) {
    id = `${base}-${n}`;
  }
  return id;
}

/**
 * Finds the item someone typed. The full id works, and so does any unique
 * start of it ("riya-dark"), since ids are long to type.
 */
export function findInboxItem(items: InboxItem[], typed: string, command: string): InboxItem {
  const wanted = typed.trim().replace(/\.md$/, '').toLowerCase();
  const exact = items.find((item) => item.id === wanted);
  if (exact !== undefined) {
    return exact;
  }
  const matches = items.filter((item) => item.id.startsWith(wanted));
  const [only] = matches;
  if (matches.length === 1 && only !== undefined) {
    return only;
  }
  if (matches.length > 1) {
    throw new LanesError(
      `"${typed}" matches more than one item: ${matches.map((item) => item.id).join(', ')}.`,
      'type more of the id, e.g. the whole thing',
    );
  }
  throw new LanesError(
    `there's no inbox item "${typed}".`,
    `${command} inbox   (to see the items and their ids)`,
  );
}

/** Leaders decide every item. The owners of an item's lane decide it too. */
export function canAccept(team: Team, me: Member, item: InboxItem): boolean {
  return me.role === 'leader' || laneOwners(team, item.lane).includes(me.id);
}

/** Whoever can accept an item can decline it, and so can the person who made it. */
export function canDecline(team: Team, me: Member, item: InboxItem): boolean {
  return canAccept(team, me, item) || item.from === me.id;
}

/**
 * "Shaurya or Riya": who can accept an item (the leaders, then the lane's
 * owners), leaving out `except` (you, when you're one of them).
 */
export function deciders(team: Team, item: InboxItem, except?: string): string {
  const ids = [
    ...new Set([...leaders(team).map((leader) => leader.id), ...laneOwners(team, item.lane)]),
  ].filter((id) => id !== except);
  const names = ids.map((id) => team.members.find((member) => member.id === id)?.name ?? id);
  return names.length > 0 ? names.join(' or ') : 'a leader';
}

function laneOwners(team: Team, laneId: string | undefined): string[] {
  if (laneId === undefined) {
    return [];
  }
  const lane: Lane | undefined = team.config.lanes.find((candidate) => candidate.id === laneId);
  return lane?.owners ?? [];
}

/** "idea from Riya", "request from Arjun to lane auth": one line describing where it came from. */
export function describeOrigin(team: Team, item: InboxItem): string {
  const name = team.members.find((member) => member.id === item.from)?.name ?? item.from;
  if (item.kind === 'request') {
    return `request from ${name} to lane ${item.lane ?? '?'}`;
  }
  return `idea from ${name}${item.lane !== undefined ? `, for lane ${item.lane}` : ''}`;
}

// ---------------------------------------------------------------------------
// The list, as `inbox` prints it

export interface InboxListInput {
  team: Team;
  /** You, or null if your email isn't linked yet. */
  me: Member | null;
  items: InboxItem[];
  /** "as of last fetch: 2h ago; refresh: npx stayinlane sync" */
  fetchNote: string;
  style?: TextStyle;
}

const DETAILS_SHOWN = 160;

/**
 * Each item with its id (what you type to accept it), where it came from, and
 * who decides. Items you can act on say so, and only then is there a Next line.
 */
export function renderInbox({
  team,
  me,
  items,
  fetchNote,
  style = plainStyle,
}: InboxListInput): string {
  const { command } = team.config.settings;
  if (items.length === 0) {
    return [
      `The inbox is empty (${fetchNote}).`,
      `Have an idea? ${command} propose "<idea>"   (or ask another lane: ${command} request <lane> "<what>")`,
    ].join('\n');
  }
  const lines = [
    style.heading(`Inbox: ${items.length} ${items.length === 1 ? 'item' : 'items'}`) +
      ` (${fetchNote})`,
    '',
  ];
  let actionable = 0;
  for (const item of items) {
    let who: string;
    if (me !== null && canAccept(team, me, item)) {
      actionable++;
      who = 'you can accept or decline it';
    } else if (me !== null && item.from === me.id) {
      who = `waiting for ${deciders(team, item)}`;
    } else {
      who = `${deciders(team, item)} decides`;
    }
    lines.push(`${style.heading(item.id)}: ${item.title}`);
    lines.push(`  ${describeOrigin(team, item)}; ${who}`);
    if (item.details !== '') {
      lines.push(style.dim(`  ${clipText(item.details.replace(/\s+/g, ' '), DETAILS_SHOWN)}`));
    }
  }
  if (actionable > 0) {
    lines.push(
      '',
      `Next: ${command} inbox accept <item>   (it becomes a task; add --owner <id> to choose who builds it)`,
      `Or: ${command} inbox decline <item> --reason "<why>"`,
    );
  }
  return lines.join('\n');
}

/**
 * "Riya builds it; it was Riya's idea." or "It's open for lane auth to start;
 * it came from Arjun." The line after "Accepted ...", in the CLI and the page.
 */
export function describeAccepted(
  team: Team,
  item: InboxItem,
  owner: string | undefined,
  lane: string,
): string {
  const name = (id: string) => team.members.find((member) => member.id === id)?.name ?? id;
  return owner !== undefined
    ? `${name(owner)} builds it; it was ${name(item.from)}'s idea.`
    : `It's open for lane ${lane} to start; it came from ${name(item.from)}.`;
}
