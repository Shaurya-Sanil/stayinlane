// What the page sends to `stayinlane ui` and what it gets back for each
// action (docs/SPEC.md section 12.3). The server and the browser both use
// these, so this file has no imports: nothing from Node can reach the page.

/** POST /api/tasks: like `task new "<title>" --lane <lane> [--owner] [--goal] [--depends]`. */
export interface NewTaskBody {
  title: string;
  lane: string;
  owner?: string;
  goal?: string;
  dependsOn?: string[];
}

/** POST /api/tasks/<id>/assign: like `assign <id> <member> [--force]`. */
export interface AssignBody {
  member: string;
  force?: boolean;
}

/** POST /api/members: like `member add <id> --name "<name>" [--github] [--leader]`. */
export interface AddMemberBody {
  id: string;
  name: string;
  github?: string;
  leader?: boolean;
}

/** POST /api/lanes: like `lane add <id> --paths <globs> --owner <ids> [--notes]`. */
export interface AddLaneBody {
  id: string;
  paths: string[];
  owners: string[];
  notes?: string;
}

/** Something that needs attention, with how to sort it out (like the CLI's Fix:). */
export interface ActionNote {
  message: string;
  fix: string | null;
}

/** What an action did, in the same words the CLI would print. */
export interface ActionResult {
  /** One sentence: what happened. */
  message: string;
  /** More lines worth reading, e.g. what changed at a sync. */
  details: string[];
  warnings: ActionNote[];
  /** A page worth opening next, e.g. the pull request. */
  link: { url: string; label: string } | null;
}
