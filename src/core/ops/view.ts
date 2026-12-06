// Loads what `brief` and `status` show. Read-only and offline: the team from
// the files on disk, the board from git refs already on this computer. The
// git processes run side by side, because on Windows each one costs ~20 ms
// just to start.

import { loadBoard, type Board } from '../board.js';
import { gitEmail, resolveMe } from '../identity.js';
import { readInbox, type InboxItem } from '../inbox.js';
import { workingTree, type Repo } from '../repo.js';
import { readState, type LocalState } from '../state.js';
import { loadTeam, type Member, type Team } from '../team.js';

export interface View {
  team: Team;
  /** You, or null if your git email isn't linked (status still works then). */
  me: Member | null;
  email: string | null;
  board: Board;
  state: LocalState;
  /** The ideas inbox as it is on disk (empty if a file there doesn't parse: check reports it). */
  inbox: InboxItem[];
}

export async function loadView(repo: Repo): Promise<View> {
  const team = await loadTeam(workingTree(repo));
  const [email, board, state, inbox] = await Promise.all([
    gitEmail(repo),
    loadBoard(repo, team.config.settings),
    readState(repo),
    readInbox(workingTree(repo)).catch(() => []),
  ]);
  const me = email === null ? null : (team.members.find((m) => m.emails.includes(email)) ?? null);
  return { team, me, email, board, state, inbox };
}

/** You, or the friendly "run join" error. */
export function requireMe(view: View): Member {
  return view.me ?? resolveMe(view.team, view.email);
}
