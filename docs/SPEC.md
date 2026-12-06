# stayinlane spec

> Status: **draft v0.1 for approval** (Phase 0, 2026-12-04).
> The *why* is in [BRIEF.md](BRIEF.md). This file is the *what*: data format, commands, errors, budgets.
> Decisions that refine the brief are marked **[refines brief]**.

## 1. Glossary

| Term | Meaning |
|---|---|
| Member | A person on the team. Identified by one or more git emails. |
| Leader | A member with `role: leader`. Creates lanes, tasks and contracts. A team may have several. |
| Lane | A named part of the codebase (path globs) owned by one or more members. |
| Task | One unit of work inside one lane. One file in `.team/tasks/`. |
| Contract | An agreement between lanes (API shape, shared type, component props). One file in `.team/contracts/`. |
| Shared file | A file every lane may need to touch (`package.json`, lockfile, router). Listed in `team.yml`. Edited using the shared-file protocol (§9). |
| Board | All tasks with their live status: main's files with the teammates' task branches laid over them (§5.3). |

## 2. Data format

### 2.1 Layout

```
.team/
  team.yml                    project, lanes, shared files, settings   (leaders edit)
  members/<id>.yml            one file per member                      [refines brief]
  PROJECT.md                  what we're building, stack, goals (short prose)
  ARCHITECTURE.md             Mermaid diagram + folder map
  RULES.md                    conventions, one "## Section" per topic
  contracts/<name>.md         agreements between lanes
  tasks/T-012-login-page.md   one file per open task
  archive/T-009-signup.md     finished tasks; agents never read these
  inbox/                      requests and proposals (Phase 4)
  plan.yml, plan-request.md   drafts from `plan`, never committed (§13)
AGENTS.md                     generated block between markers + your own text
<lane home>/AGENTS.md         tiny generated lane block (lanes with `notes` only)
```

Per-clone state lives in `<git common dir>/stayinlane/state.json` and is never committed **[refines brief: replaces `.team/state/`]**.

### 2.2 `team.yml`

```yaml
version: 1
project: Campus Eats
lanes:
  - id: auth
    owners: [riya]
    paths: [src/pages/login/**, src/components/auth/**]
    home: src/components/auth   # optional; where the lane AGENTS.md goes
    rules: [Frontend, Naming]   # optional; RULES.md sections brief points to
    notes: Use the useAuth() hook for all session access.
  - id: layout
    owners: [arjun]
    paths: [src/components/layout/**]
shared: [package.json, package-lock.json, src/router.tsx]
settings:
  mainBranch: main
  remote: origin
  strict: false                 # true: lane violations block instead of warn
  command: npx stayinlane       # how generated files tell agents to run us
  agents: [claude]              # tools that need pointer files (§3.3)
  budgets: {}                   # override any limit in §8, e.g. { brief: 600 }
```

| Field | Required | Rules |
|---|---|---|
| `version` | yes | `1` |
| `project` | yes | 1-60 characters |
| `lanes[].id` | yes | `a-z0-9-`, unique |
| `lanes[].owners` | yes | 1 or more member ids |
| `lanes[].paths` | yes | 1 or more POSIX globs, relative to repo root |
| `lanes[].home` | no | folder; default = literal folder prefix of the first path; no lane AGENTS.md if that is the repo root |
| `lanes[].rules` | no | names of `## ` sections in RULES.md |
| `lanes[].notes` | no | max 150 tokens (§8) |
| `shared` | no | globs |
| `settings.*` | no | defaults as shown above |

Lane ownership lives **only** here (`owners`). It is never copied into member files, so there is one place to change it.

### 2.3 `members/<id>.yml` [refines brief]

One file per member, so `join` and `member add` never touch the same file as anyone else, and two people joining at once can't conflict.

```yaml
name: Riya Sharma
role: member          # leader | member
emails: [riya@example.com, 1234+riya@users.noreply.github.com]
github: riya-s        # GitHub username, used for CODEOWNERS (Phase 4)
```

- The file name is the member id: `a-z0-9-`.
- Emails are compared in lowercase. One email belongs to at most one member.

### 2.4 Task files

The file name is `tasks/<id>-<slug>.md`. The slug is the title in lowercase, with runs of non-alphanumerics turned into `-`, capped at 40 characters.

```markdown
---
id: T-012
title: Login page
lane: auth
owner: riya
status: in-progress
depends_on: [T-009]
contracts: [api-auth]
---
Goal: Email + password login form that calls POST /api/login.
Acceptance:
- Shows validation errors inline
- Stores token per contracts/api-auth.md
```

| Field | Required | Rules |
|---|---|---|
| `id` | yes | `T-` followed by 3 or more digits. Unique across `tasks/`, `archive/` and task branches. New id = highest seen + 1 (on collision, `check` reports it). |
| `title` | yes | 1-80 characters |
| `lane` | yes | an existing lane id |
| `owner` | no | member id. Empty means unassigned. |
| `status` | yes | `todo`, `in-progress` or `done` **[refines brief]**. "In review" is *shown*, not stored (§5.3). |
| `depends_on` | no | task ids |
| `contracts` | no | contract names |

The whole file must stay within 300 tokens. There are no dates or authors in it, because git records those.

### 2.5 Contracts and RULES.md

A contract is `contracts/<name>.md`, with frontmatter fields `name`, `provider` (lane id), `consumers` (lane ids) and `summary` (at most 80 characters, which `brief` prints), followed by a short body. Leaders edit contracts. Everyone else proposes changes (Phase 4).

`RULES.md` uses one `## ` heading per topic, each at most 400 tokens. `brief` refers to sections by heading (`RULES.md sections Frontend, Naming`), so agents read one section, not the whole file.

### 2.6 Determinism (no merge conflicts, no noise)

- **Writing:** UTF-8 without BOM, LF line endings, exactly one trailing newline. YAML keys in the order shown above. Generated lists sorted by id. No timestamps in any committed file.
- **Reading:** CRLF and BOM are accepted, so Windows edits never break parsing.
- **Rewriting** a YAML file keeps the human's comments (`yaml` Document API).
- **Paths** in data are POSIX (`src/a/b.ts`) and relative to the repo root. They are converted with `node:path` only when touching the disk.
- **Line endings:** a generated `.gitattributes` block pins `.team/**`, `AGENTS.md` and `CLAUDE.md` to `eol=lf`.

## 3. Generated files

Generated files come from `.team/` only, so the same input always gives the same bytes. stayinlane only writes between its markers, and everything outside them belongs to the user. `init` and `generate` write them, as does any command that changes their inputs. `check` reports generated files that are out of date.

### 3.1 Root `AGENTS.md` block (max 600 tokens)

The block only mentions commands that exist in the installed version. This is the full Phase 4 version, at about 210 tokens:

```markdown
<!-- stayinlane:start (generated: edit .team/ instead) -->
# Team workflow
This repo is built by a team. Each person and their AI owns a lane.
Before any coding task:
1. Run `npx stayinlane brief` and follow it. Don't read the whole .team/ folder.
2. Only edit files in your lane (brief lists them). Need a change elsewhere?
   Stop and ask the user to run `npx stayinlane request "<what>"`.
3. Never edit .team/contracts/ or .team/RULES.md. Propose changes with `npx stayinlane propose`.
4. Shared files (brief lists them): smallest possible edit, append instead of reordering,
   and add "shared: <file>" to the commit message.
5. Start every commit message with the task ID, e.g. `T-012: add login form`.
6. When the task is finished, run `npx stayinlane done`.
Rules: .team/RULES.md. Read only the sections brief names.
<!-- stayinlane:end -->
```

`npx stayinlane` comes from `settings.command`. (Claude Code strips HTML comments before loading, so the markers cost it nothing.)

### 3.2 Lane `AGENTS.md` (max 150 tokens)

This is written to `<lane home>/AGENTS.md` for each lane that has `notes`. Agents read the nearest `AGENTS.md`, so these rules load only while the agent works in that folder.

```markdown
<!-- stayinlane:start (generated: edit .team/team.yml instead) -->
Lane: auth (owner: Riya). Use the useAuth() hook for all session access.
<!-- stayinlane:end -->
```

### 3.3 Pointer files (only for tools listed in `settings.agents`)

Pointers are one-line imports, never copies, so nothing is loaded twice. See §11 for the evidence.

| `agents` value | File | Content |
|---|---|---|
| `claude` | `CLAUDE.md` at the root, plus next to every lane `AGENTS.md` | a marker block containing `@AGENTS.md` (inserted at the top if the file already exists) |
| `gemini` | `.gemini/settings.json` | sets `context.fileName` to `["AGENTS.md", "GEMINI.md"]` and keeps every other key |
| anything else | nothing | the tool reads `AGENTS.md` natively |

### 3.4 `.gitattributes` block

```
# stayinlane:start (generated)
.team/** text eol=lf
AGENTS.md text eol=lf
CLAUDE.md text eol=lf
# stayinlane:end
```

Phase 4 adds `.github/CODEOWNERS`, generated from lanes and shared files (shared files belong to leaders), and `.github/pull_request_template.md`, which asks for the task ID.

## 4. Identity

`git config user.email` is lowercased and matched against the `emails` in `members/*.yml`. Once `join` has stored your email, every command knows who you are and never asks again.

| Situation | Message |
|---|---|
| git has no email | `Error: git doesn't know your email yet.` / `Fix: git config --global user.email "you@example.com"` |
| email not linked | `Error: your git email (x@y.com) isn't linked to a team member.` / `Fix: npx stayinlane join` |
| email on 2 members | `Error: x@y.com is listed for both riya and arjun.` / `Fix: remove it from one of .team/members/riya.yml or arjun.yml` |

## 5. Git model

### 5.1 Branches

Each task gets one branch, `lanes/<id>-<slug>` (e.g. `lanes/T-012-login-page`), created from the tip of `<remote>/<mainBranch>`.

### 5.2 Who commits where

**Team changes** (`init`, `member add`, `lane add`, `task new`, `assign`, `join`) produce one commit that contains only the `.team/` and generated files they changed. The commit message starts with `team:`.

1. The commit is built on top of the latest main (fetched first) with git plumbing and a temporary index, so your working files, staged work and current branch are never touched. If main is checked out, it then fast-forwards to the new commit.
2. It is pushed to main. If someone pushed first (or at the same moment: git reports a failed ref lock or "incorrect old value", and whatever the wording, a refused push is retried if main moved on the remote meanwhile), the change is recomputed on the new main and pushed again, up to 3 times. If main is protected, the same commit is pushed to `lanes/team-<what>` instead and the PR link is printed. Your local main never diverges, because it only moves forward to what the remote accepted.
3. With no remote or no network, the commit stays local and the next `sync` pushes it.

`join` reads the team from the freshly fetched main, not from your files, so it works in a clone made before `init` or before the leader added you. Without an id and with no terminal to ask in, it exits with code 2 and lists the members not linked yet.

**Task progress** (`start`, `done`) is a normal commit of the task file on the task branch, followed by `git push -u`. This is how teammates see claims without anything being pushed to main **[refines brief]**.

### 5.3 The board: main plus task branches

`status` and `brief` work out each task's live state with no network call. The first matching source in this list wins:

1. The task is in `archive/` on main: **done**.
2. A task branch `lanes/<id>-*` exists, either local or fetched from the remote. Its copy of the task file is the live state. If it says `done`, the board shows **in review**, because the PR isn't merged yet.
3. The task file on main.

Some consequences:

- Merging the PR archives the task. No follow-up commit is needed **[refines brief]**.
- If a PR is closed and its branch deleted, the task goes back to `todo` on its own.
- Two different members' branches for one task are shown as a warning on the board.

Reads take three rounds of git processes: `rev-parse`; then `config`, `for-each-ref` and an `ls-tree` of each copy of main, side by side; then one `cat-file --batch` for every file content. A `merge-base` is added only when the local and remote main differ. On Windows each git process costs about 30-40 ms to start, so rounds matter more than the process count. `npm run bench` measures it.

### 5.4 Staleness

Teammate data is only as fresh as the last fetch. `brief` and `status` always print its age, for example `as of last fetch: 2h ago; refresh: npx stayinlane sync`, or `never fetched`. The age is the modification time of `FETCH_HEAD` in the git common dir. That's one `fs.stat` with no git process, and it also counts fetches done by your IDE.

### 5.5 Safety rules

- stayinlane never force-pushes, rebases, amends, runs `reset`, deletes branches, or discards uncommitted changes.
- Pulls are `--ff-only`. When one fails, the tool explains why and prints a safe fix (a merge, never a rebase).
- A commit contains only the files the command changed.
- `--dry-run` on any command that writes prints the files it would change and the git commands it would run, then stops.

## 6. Commands

The general form is `stayinlane <command> [args] [--dry-run] [--json] [-h|--help]`, plus `stayinlane -v|--version`. Interactive questions use `node:readline`, and every one of them has a flag so tests and scripts can skip the question. Rows marked "L" are for leaders.

### 6.1 Phase 1: the collaboration loop

| Command | Who | What it does | Commits / pushes |
|---|---|---|---|
| `init [--yes] [--project X] [--member id --name N] [--github G] [--agents a,b] [--main B]` | L | Creates `.team/` (team.yml, your leader member file, PROJECT/ARCHITECTURE/RULES starter files, empty contracts/tasks/archive) and the generated files. Asks for the project, you, and your AI tools. It doesn't ask about lanes: lanes need owners, so the flow is `init`, then `member add`, then `lane add`, and `init` prints those next commands. Shared files default to the package/lock files that exist. | team change |
| `member add <id> --name N [--email E] [--github G] [--leader]` | L | Writes `members/<id>.yml`. | team change |
| `lane add <id> --paths "a/**,b/**" --owner riya [--notes T] [--rules A,B]` | L | Adds the lane to team.yml, warns if it overlaps another lane, then regenerates. | team change |
| `task new "<title>" --lane L [--owner M] [--goal T] [--depends T-009] [--contracts C]` | L | Writes `tasks/T-NNN-slug.md` with a Goal/Acceptance template and prints its path. | team change |
| `assign <task> <member> [--force]` | L | Sets `owner`. Fetches task branches first, then refuses if the task is in progress on someone else's branch, unless `--force`. Warns if the member doesn't own the lane. | team change |
| `join [<member-id>] [--new --name N]` | all | Links your git email to a member: picks from a list, or creates your own member file with `--new`. Running it again does nothing and is safe. Prints your lanes, your tasks, and the next command. | team change |
| `start <task>` | all | Fetches (`--prune`). Checks the task is yours or unassigned and isn't claimed by anyone else. Creates the task branch from the newest main, sets `in-progress` and `owner`, then commits `T-012: start` (only the task file) and pushes with `-u`. If the branch is already yours, it switches to it. If someone else claimed it but the leader has since assigned it to you (`assign --force`), it continues their branch with `T-012: start (taking over from <id>)`. Uncommitted changes come along when git allows it, and it says so. Warns about unfinished `depends_on`, a lane that isn't yours, and an offline start. Accepts `T-012`, `t-12` or `12`. | task branch |
| `brief [--json]` | all, mainly AIs | Prints this person's context in at most 500 tokens (§6.2). Read-only, no network. | none |
| `status [--all] [--json]` | all | Prints the board grouped as todo / in progress / in review, plus a done count, the staleness line, and warnings. | none |
| `sync` | all | Runs `git fetch --prune`. On main it fast-forwards. On a task branch it only fast-forwards your local main, and tells you if main changed something your task depends on (`Fix: git merge origin/main`). Prints at most 10 lines of what changed, pushes any pending team commits, and saves state. If main changed on both sides, it changes nothing and prints the merge fix (`git pull --no-rebase && git push`). Being offline is an error (exit 1), since nothing was synced. | maybe pushes |
| `done [<task>] [--no-pr]` | task owner | Requires a clean working tree. Sets `status: done`, moves the file to `archive/`, commits `T-012: done` and pushes. Opens the PR with `gh` if it's installed and logged in (only tried for GitHub remotes); otherwise prints the compare URL, or for other hosts says to open a PR by hand. Untracked files count as uncommitted. Warns if the branch has no commits besides the claim. Running it again re-pushes and re-checks the PR. | task branch |
| `generate [--check]` | all | Rewrites the generated files from `.team/` and lists what changed. Doesn't commit. With `--check` it writes nothing and exits 1 if anything is out of date. **[refines brief: new command]** | none |

Phase 2 added two commands for the web UI, both specified in §12: `ui [--port N] [--no-open]` serves the pages on this computer, with buttons that make the same commits as the commands above, and `site [--out _site]` exports them as a read-only website.

Phase 3 adds `plan`, `plan check` and `plan apply [--yes]`, specified in §13: the leader describes the app and the group, their AI splits the work, and stayinlane checks the split and applies it.

### 6.2 `brief` output (target at most 500 tokens; this one is about 220)

```
You: Riya (riya) | lanes: auth | branch: lanes/T-012-login-page
Task T-012 Login page [in-progress]
  Goal: Email + password login form that calls POST /api/login.
  Acceptance: shows validation errors inline; stores token per api-auth
  Depends on: T-009 Signup API [done]
Your files: src/pages/login/**, src/components/auth/**
Shared files (minimal edits, add "shared: <file>" to commit): package.json, src/router.tsx
Contracts: api-auth (POST /api/login -> { token }) at .team/contracts/api-auth.md
Rules: .team/RULES.md sections Frontend, Naming. Lane notes: src/components/auth/AGENTS.md
Teammates (as of last fetch: 2h ago; refresh: npx stayinlane sync):
  Arjun T-010 Navbar [in-progress] | Meera T-014 Dashboard [in review]
Changed at your last sync: RULES.md (Naming); new task T-015 for you
Next: commit as "T-012: <what>"; when finished run `npx stayinlane done`.
```

How the current task is chosen: the task named by the current `lanes/<id>-*` branch; otherwise your only in-progress task; otherwise a list of your todo tasks with `Fix: npx stayinlane start T-013`. When you have no tasks, it lists the unassigned tasks in your lanes. The "Changed at your last sync" line is written into `state.json` by `sync`, so `brief` needs no `git diff`.

### 6.3 Later phases (specified in detail when each phase starts)

| Command | Purpose |
|---|---|
| `check [--staged] [--ci]` | Validates `.team/`, budgets (§8), out-of-date generated files, lane violations (§9), and duplicate task ids. |
| `hooks install` / `hooks uninstall` | Optional pre-commit hook through `core.hooksPath`. Runs `check --staged` in under 100 ms. |
| `report [--md]` | Per-member evidence from git and task files (§7 of the brief). |
| `request "<what>"`, `propose`, `inbox` | Cross-lane requests and contract/rule proposals, one file each in `.team/inbox/`. The leader reviews them with `inbox`. |

## 7. Errors and output

- Output is plain ASCII, which works in every Windows console and costs fewer tokens.
- An error is always two lines and exits with code 1:
  ```
  Error: T-012 is already in progress by Arjun (branch lanes/T-012-login-page).
  Fix: npx stayinlane status   (then pick another task, or ask your leader to reassign it)
  ```
- Warnings start with `Warning:` and exit with code 0. Bad usage prints the command's usage and exits with code 2.
- No stack traces, unless `STAYINLANE_DEBUG=1` is set.
- **Node version guard:** the entry file checks `process.versions.node` before loading anything else. On Node older than 22.20 it prints:
  ```
  Error: stayinlane needs Node.js 22.20.0 or newer, but this computer has 18.17.0.
  Fix: install the LTS version from https://nodejs.org, then open a new terminal.
  ```
- Core functions never print or exit. They return values or throw `LanesError { message, fix }`, and the CLI does the formatting.

## 8. Token budgets

Tokens are estimated as `ceil(characters / 4)`, measured on the exact file or output. `check` warns when a budget is exceeded (in strict mode it's an error). Every budget can be overridden in `settings.budgets`.

| Key | What | Default |
|---|---|---|
| `agentsBlock` | the root `AGENTS.md` block | 600 |
| `brief` | `brief` output | 500 |
| `task` | one task file | 300 |
| `laneAgents` | one lane `AGENTS.md` block | 150 |
| `rulesSection` | one `## ` section of RULES.md | 400 |
| `pointer` | one pointer file | 20 |

## 9. Lanes, shared files, enforcement

- **Matching:** `path.posix.matchesGlob(file, glob)` (built into Node 22.20+) runs on the repo-relative POSIX paths git reports. `**` matches any depth, `*` matches within one folder, and `{a,b}` is supported.
- **Ownership:** a file belongs to every lane whose globs match it. If two lanes overlap, `check` warns the leader.
- **Unowned files** match no lane and aren't shared. Anyone may edit them, and `check` lists them so the leader can assign them.
- **Violation:** a changed file belongs to a lane the committer doesn't own and isn't shared. By default this is a **warning**. With `strict: true`, `check` exits 1 and the hook blocks the commit.
- **Shared-file protocol:**
  1. Make the smallest possible edit.
  2. Append. Don't reorder or reformat existing lines.
  3. Never hand-merge lockfiles: take main's version, then rerun the install.
  4. Add `shared: <file>` to the commit message, so reviewers notice. `check` warns when it's missing.

  In CODEOWNERS, shared files belong to the leaders.

## 10. Core library API (sketch)

The CLI, the site builder and the local UI all call the same functions in `src/core/`. Core functions do no printing and call no `process.exit`.

```ts
loadTeam(repoRoot): Team                    // team.yml + members + validation
resolveMe(team, email): Member
loadBoard(repo, team): Board                // tasks with the §5.3 overlay + staleness
renderBrief(board, me): string
renderStatus(board): string
generateFiles(team): GeneratedFile[]        // pure: [{ path, content }]
lanesForPath(team, path): Lane[]
estimateTokens(text): number
buildSnapshot(view, mode): Snapshot          // everything the web UI shows, as plain JSON (§12)
checkPlan(plan, team): PlanCheck             // a plan.yml against the team: summary, warnings, problems (§13)
applyPlan(repo): TeamChangeOutcome           // the checked plan as one team change (§13)
```

## 11. Agent compatibility (verified 2026-12-04)

| Tool | Reads `AGENTS.md` natively | Nested `AGENTS.md` | Pointer needed |
|---|---|---|---|
| Codex | yes. Concatenates root to cwd; 32 KiB default cap | yes | no |
| GitHub Copilot (cloud agent, CLI, VS Code) | yes | yes, nearest file wins (VS Code marks nested support experimental) | no |
| Cursor | yes | yes, but forum reports say nested loading is unreliable, so `brief` also names the lane file | no |
| Windsurf / Devin Desktop | yes. Root is always on; subfolders are glob-scoped | yes | no |
| Cline, Jules, Amp, Zed, Aider, Junie, Factory, others on agents.md | yes | varies | no |
| Antigravity CLI (replaced Gemini CLI for individual users in June 2026) | yes (GEMINI.md also read) | - | no |
| Gemini CLI | **no**: GEMINI.md by default; configurable via `context.fileName` | yes, for configured names | yes, `gemini` |
| Claude Code | v2.1.277+, but **only when no CLAUDE.md** exists in cwd or above (default "Project instructions" setting) | loads on demand, only where no CLAUDE.md applies | yes, `claude` |

Notes for Claude Code (official memory docs):

- `@path` imports resolve relative to the importing file, nest at most 4 hops, and are ignored inside code spans and fences.
- A `CLAUDE.md` that imports `@AGENTS.md` never makes Claude read `AGENTS.md` twice.
- On Windows, the docs recommend the import over a symlink, since symlinks need admin rights or Developer Mode and git may check them out as plain text.
- The docs suggest keeping each CLAUDE.md under 200 lines.

Verified by hand (2026-12-04):

1. **The per-lane `CLAUDE.md` pointer is needed.** Test: Claude Code 2.1.118, a team made with `init` and `lane add --notes`, a root `CLAUDE.md` importing `@AGENTS.md`, and a different "secret word" in the root `AGENTS.md` and the lane notes. Claude was allowed one Read, of `src/auth/login.ts`, then asked which secret words were in its instructions. With `src/auth/CLAUDE.md` (the generated pointer) it named both words. Without it, only the root word: the lane `AGENTS.md` never loaded. This matches the docs: subfolder `CLAUDE.md` files load on demand when Claude touches a file there, and nested `AGENTS.md` files load only where no `CLAUDE.md` applies.
2. **Gemini CLI's project settings are `.gemini/settings.json` in the project root** (user settings: `~/.gemini/settings.json`). `context.fileName` takes a string or a list, as `generate` writes it. Checked in the docs only: Gemini CLI isn't installed on the test machine. The docs also say Gemini CLI was replaced by Antigravity CLI for unpaid-tier and Google One users on 2026-06-18.

Sources:
- [Claude Code memory docs](https://code.claude.com/docs/en/memory)
- [agents.md](https://agents.md/)
- [Codex AGENTS.md guide](https://learn.chatgpt.com/docs/agent-configuration/agents-md)
- [Copilot repository instructions](https://docs.github.com/en/copilot/how-tos/configure-custom-instructions/add-repository-instructions)
- [VS Code custom instructions](https://code.visualstudio.com/docs/agents/reference/custom-instructions-reference)
- [Gemini CLI context files](https://geminicli.com/docs/cli/gemini-md/)
- [Gemini CLI configuration](https://geminicli.com/docs/reference/configuration)
- [Devin Desktop AGENTS.md](https://docs.devin.ai/desktop/cascade/agents-md)
- [Cline rules](https://docs.cline.bot/customization/cline-rules.md)
- [Cursor forum: nested AGENTS.md](https://forum.cursor.com/t/nested-agents-md-files-not-being-loaded/138411)
- [Antigravity CLI](https://docs.flutter.dev/ai/antigravity-cli)
- [Node path.matchesGlob](https://nodejs.org/api/path.html)

## 12. Web UI (Phase 2) [refines brief §8]

One React app, built ahead of time with Vite into `dist/web/`. React and Vite are dev dependencies: people who install stayinlane still get only `yaml`. The brief planned a vanilla-JS site and a separate local UI. Instead, both are the same app:

| Command | What it does |
|---|---|
| `ui [--port N] [--no-open]` | Serves the app at `http://127.0.0.1:<port>` (4848, or a free port if that's taken), opens the browser, and runs until Ctrl+C. You can read and make changes. |
| `site [--out _site]` | Writes the app plus a snapshot of the data into one `index.html`, read-only. Open it from disk, or publish it with GitHub Pages or any static host. |

### 12.1 Snapshot

Everything the page shows comes from one JSON object, built by `buildSnapshot` in core: `version`, `project`, `mode` (`local` or `site`), `me`, `branch`, `members` (id, name, role, github, lanes), `lanes`, `shared`, `tasks` (id, title, lane, owner, state, branch, file, goal, acceptance, dependsOn, contracts), `brief` (the same data as `brief --json`), `fetchedAt`, `warnings` and `command`.

- It never contains emails, because the site is public.
- In `site` mode, `me` and `brief` are null and the page shows no buttons.
- The browser code imports the snapshot's types from a file with no imports of its own, so no Node code can end up in the page.

### 12.2 Pages

- **Board:** columns To do / In progress / In review / Done (§5.3), filters by lane, person and "mine", a staleness bar (§5.4) with a Sync button, and board warnings.
- **Task details:** goal, acceptance, depends-on with their states, contracts, branch and file.
- **My work** (`ui` only): your `brief` as a page.
- **Team:** members with their role, lanes and current task; lanes with owners and paths; shared files.

### 12.3 Actions (`ui` only)

| Button | Who sees it | Same as |
|---|---|---|
| New task | leaders | `task new` |
| Assign | leaders | `assign` (asks before using `--force`) |
| Add member | leaders | `member add` |
| Add lane | leaders | `lane add` |
| Start | when `start` would allow it | `start` (the page warns that it switches your folder's branch) |
| Done | the task's owner | `done` (needs a clean working tree) |
| Sync | everyone | `sync` |

- Each button calls the same core function as its command. So it makes the same commit, gives the same errors, and the page shows the error's message and its fix.
- Each action also shows the equivalent command, so the UI teaches the CLI.
- The forms cover the everyday options. The rarer ones (`task new --contracts`, `member add --email`, `lane add --rules` and `--home`) stay in the CLI.
- There's no free drag-and-drop yet [refines brief]: a card's column comes from git (a branch exists, the file is archived), so only some moves have a meaning.

### 12.4 Local server

- `node:http`, bound to 127.0.0.1 only. There's no file watching (P4): the page reloads the snapshot when the window gets focus, after every action, and on Sync.
- API: `GET /api/snapshot`, plus `POST` to `/api/tasks`, `/api/tasks/<id>/assign`, `/api/tasks/<id>/start`, `/api/tasks/<id>/done`, `/api/members`, `/api/lanes` and `/api/sync`.
  - JSON in and out.
  - Success returns `{ result, snapshot }`. `result` says what happened in the CLI's words: `message`, `details`, `warnings` (each with its fix) and a `link`, such as the pull request.
  - A `LanesError` returns 400 `{ error, fix }`, and anything else returns 500.
- Writes run one at a time. The repo is reopened for every request, because `start` switches branches.
- Safety, because this server can commit and push:
  - The `Host` header must be `127.0.0.1:<port>` or `localhost:<port>`. That blocks "DNS rebinding", where a website points its own name at your computer.
  - A random token, made fresh on every run and written into the served `index.html`, must come back as the `X-Stayinlane-Token` header on every `/api` request. Other websites can't read it. A custom header also makes the browser ask our server for permission first, and we never give it.
  - JSON bodies only, at most 64 KB.

### 12.5 Static export

- The output is one `index.html` with everything inside: the snapshot as `<script type="application/json">` (`<` is escaped, so the data can't end the tag early), and the JavaScript and CSS in `<script>` and `<style>` tags (with `</script` and `<!--` escaped the same way). It loads no other files, so it works opened from disk (`file://`) and under any GitHub Pages sub-path.
- `site` leaves a marker file, `.stayinlane-site`, and refuses to write into an existing folder without one, so it never overwrites your files.
- If the folder is inside the repo and not in `.gitignore`, `site` says so: git would see it as new files, and `done` would wait for them.
- The snapshot includes `fetchedAt`. It's build output and never committed, so the no-timestamps rule (§2.6) doesn't apply.

## 13. Plan the work with your AI (Phase 3) [refines brief §5: `init` asked for lanes]

The leader describes the app and the group. The leader's own AI (whichever one they use) splits the work into lanes and tasks, and stayinlane checks the split and applies it. stayinlane still calls no AI: it asks the questions, gives the AI an exact format, checks the answer, and makes the commit. A person can write the plan by hand just as well.

```
plan          the leader answers questions  -> .team/plan.yml (idea + people) and .team/plan-request.md
(your AI)     reads plan-request.md          -> fills in lanes, contracts and tasks in plan.yml
plan check    the AI runs it until it's OK   -> prints the summary or what's wrong; writes nothing
plan apply    the leader reads the summary   -> one team change: members, lanes, contracts, tasks
```

### 13.1 Commands

| Command | Who | What it does | Writes |
|---|---|---|---|
| `plan` | leader | Asks the questions in §13.2, then writes the two drafts. It needs a terminal: without one it exits 2, with the fix to run it in a terminal or to write `plan.yml` by hand. If a `plan.yml` draft exists already, it asks before starting over. | drafts only |
| `plan check` | all | Reads `.team/plan.yml` and checks it (§13.4) against main as last fetched: it downloads nothing, so it is quick to run after every fix. Prints the summary (§13.5) and any warnings, then `OK`, or the problems with their fix. Exit 0 or 1. | none |
| `plan apply [--yes]` | leader | Runs the check, prints the summary and asks `Apply this plan? (y/N)`. `--yes` skips the question; with no terminal, `--yes` is required (exit 2 without it). Then it makes one team change (§5.2) and deletes the two drafts. | main |

`init` ends by offering `Plan lanes and tasks for your group with your AI now? (y/N)` when it runs in a terminal; otherwise it prints `plan` as the first next step.

### 13.2 The questions

1. `What are you building? (a sentence or two)`. Required: asked again if empty.
2. For each member already on the team (at least the leader): `What kind of work suits <name>? (e.g. frontend, backend, design, testing; Enter to skip)`.
3. `Add a teammate (press Enter when everyone is in)`, repeated until the name is empty. For each one: name, member id (default: their first name as an id, e.g. `riya`, or the whole name if that is taken), GitHub username (optional), and the kind of work that suits them (optional). A bad or taken id is asked again.

"Kind of work" is what a person is good at or wants to practise. The AI uses it to give each person a lane that suits them. It's free text, at most 80 characters, and it isn't saved after `plan apply`: lane ownership shows who does what from then on.

### 13.3 The drafts

Both drafts live in `.team/` and are never committed: `plan apply` turns them into the real files and deletes them. Until then, git sees them as new files.

**`.team/plan-request.md`** is written from `templates/plan-request.md`. It tells the AI:

- what to do: fill in `stack`, `lanes`, `shared`, `contracts` and `tasks` in `.team/plan.yml`, and leave `idea` and `members` alone
- the idea, and each person with their kind of work
- the project's tracked folders and top-level files (from `git ls-files`: two levels deep, at most 60 lines), so lanes match real folders
- what the team already has (lanes, open tasks, contracts), so the plan only adds
- the format below, with a short example
- what makes a good split:
  - every person owns a lane that suits them
  - lanes don't overlap
  - files that every lane edits (package files, the router) go in `shared`
  - tasks take a day or two and have a goal and acceptance lines
  - the first tasks don't wait on each other
  - where two lanes meet (an API, a shared type), there's a contract that both follow
- the last step: run `<command> plan check` and fix `plan.yml` until it prints OK. Don't run `plan apply`: the leader does, after reading the summary.

**`.team/plan.yml`**, after the AI has filled it in:

```yaml
version: 1
idea: A food ordering app for our campus canteen. Students order ahead and pick up.
stack: React + Vite, Express, PostgreSQL
members:
  - { id: shaurya, name: Shaurya Sanil, work: backend }
  - { id: riya, name: Riya Sharma, github: riya-s, work: "frontend, design" }
lanes:
  - id: web
    owners: [riya]
    paths: [src/pages/**, src/components/**]
    notes: Call the API only through src/api/client.ts.
  - id: api
    owners: [shaurya]
    paths: [server/**]
shared: [package.json, package-lock.json]
contracts:
  - name: api-menu
    provider: api
    consumers: [web]
    summary: GET /api/menu returns the day's dishes
    body: |
      GET /api/menu -> 200 [{ id, name, price, available }]
tasks:
  - ref: menu-api
    title: Menu API
    lane: api
    owner: shaurya
    goal: GET /api/menu returns today's dishes from the database.
    acceptance: [Returns JSON as in contracts/api-menu.md, Has a test]
    contracts: [api-menu]
  - ref: menu-page
    title: Menu page
    lane: web
    owner: riya
    goal: A page that lists today's dishes with their prices.
    acceptance: [Shows a loading state, Shows the dishes from GET /api/menu]
    depends_on: [menu-api]
    contracts: [api-menu]
```

| Field | Required | Rules |
|---|---|---|
| `version` | yes | `1` |
| `idea` | yes | not empty. Written by `plan`. |
| `stack` | no | one line |
| `members[]` | yes | `id`, `name`, and optionally `github` and `work` (at most 80 characters). Ids follow §2.3. A member already on the team is left as it is; a new one is added with role `member` and no email (`join` links their email). |
| `lanes[]` | no | `id`, `owners`, `paths`, and optionally `home` and `notes`, with the rules of §2.2. The id must be new. |
| `shared` | no | globs, added to `team.yml` (ones already there are skipped) |
| `contracts[]` | no | `name` (`a-z0-9-`, new), `provider` (a lane), `consumers` (lanes), `summary` (at most 80 characters), `body` (text). Written as `contracts/<name>.md` (§2.5). |
| `tasks[]` | no | `ref` (`a-z0-9-`, unique in the plan), `title` (1-80 characters), `lane`, `goal`, `acceptance` (1 or more lines), and optionally `owner`, `depends_on` and `contracts`. |

Lanes, owners and contracts may be in the plan or already on the team. A task's `depends_on` names the `ref` of a task listed *above* it, or the id of a task that already exists, so dependencies can't go round in a circle. `plan apply` gives each task the next free id (§2.4) in the order listed, and turns refs into those ids.

### 13.4 Checks

`plan check` and `plan apply` find every problem, not just the first. Each one names its line in `plan.yml`, for example `line 34: task "Menu page": lane "webb" doesn't exist (lanes: api, web).` They're shown as one error [refines §7]:

```
Error: .team/plan.yml has 2 problems:
  line 12: lane "api": owner "arjun" isn't a member (members: riya, shaurya).
  line 34: task "Menu page": lane "webb" doesn't exist (lanes: api, web).
Fix: correct them in .team/plan.yml, then run: npx stayinlane plan check
```

- **Problems** (nothing is applied):
  - YAML that doesn't parse, a missing required field, a field of the wrong kind, or an unknown field (so a typo like `depends:` is never dropped quietly)
  - an id, name or ref that's badly formed, used twice, or (for lanes and contracts) already on the team
  - a lane with no owner or no paths, or a path that isn't a relative POSIX glob (no `\`, no leading `/`, no `..`)
  - an owner, lane or contract that doesn't exist
  - a `depends_on` that isn't a task above it or an existing task
  - text over its length limit
  - no lanes and no tasks at all ("your AI hasn't filled in the plan yet")
- **Warnings** (shown, and the plan can still be applied):
  - lanes that may overlap (§9)
  - someone in the plan who owns no lane, or who has no tasks
  - a task whose owner doesn't own its lane
  - a task file or lane notes over their token budget (§8)
  - `PROJECT.md` that has your own text already, so `plan apply` leaves it alone

### 13.5 Applying

The summary that `plan check` and `plan apply` print, in the plan's order (parts with nothing new are left out). Warnings follow it:

```
Plan for Campus Eats: 1 new member, 2 lanes, 1 contract, 2 tasks
New members
  riya   Riya Sharma
Lanes
  web   riya      src/pages/**, src/components/**
  api   shaurya   server/**
Shared: package-lock.json
Contracts
  api-menu   api -> web   GET /api/menu returns the day's dishes
Tasks
  T-001   Menu API    api   shaurya
  T-002   Menu page   web   riya      after T-001
```

`plan check` ends with `OK: the plan is ready. Your leader applies it with: <command> plan apply`. `plan apply` asks `Apply this plan? It's one commit, pushed to main. (y/N)`; after a yes it says where the commit went (as every team change does) and what's next: new teammates run `join`, otherwise everyone sees the tasks after `sync`. After a no, nothing changes and the plan stays in `.team/plan.yml`.

`plan apply` is one team change (§5.2), with the message `team: apply plan (1 new member, 2 lanes, 1 contract, 2 tasks)`. Inside it:

- the new member files
- the lanes and shared files in `team.yml`
- the contracts
- the task files, with status `todo`
- `PROJECT.md`, with the idea and the stack, but only if it's still the file `init` wrote
- the generated files

The plan is checked again against the freshly fetched main, so a lane or task that someone added in the meantime is caught. It uses the same steps as `member add`, `lane add` and `task new`, so the files come out exactly as those commands would write them. Then each teammate runs `join`, and their `brief` shows their first task.
