# stayinlane plan

How we build it: one phase at a time, plan first, a commit after each working step, and an approval at the end of every phase. Each phase ends with:

- the team simulation test green
- this file updated
- a summary: what was built, the commands to try it, and the concepts to understand

The data format and commands are in [SPEC.md](SPEC.md). The reasons are in [BRIEF.md](BRIEF.md).

## Phase 0: spec and skeleton

- [x] Answer the open questions. Name: `stayinlane`. Lanes warn by default. Claims travel on task branches. `yaml` is the only runtime dependency.
- [x] Verify current facts: which agents read `AGENTS.md`, how nested files work, and how Claude Code loads `CLAUDE.md` and `AGENTS.md` (SPEC §11).
- [x] Write `docs/SPEC.md` and `docs/PLAN.md`.
- [x] Repo skeleton: TypeScript, Vitest, ESLint + Prettier, MIT license, README stub, short `CLAUDE.md`, Node version guard.
- [x] CI on Linux and Windows (runs once the repo is pushed to GitHub).
- [ ] Approval, then fast-forward `main` to `phase-0` and push to GitHub.

## Phase 1: the core collaboration loop

Each step ends with a commit and green tests.

1. [x] **Core data:** types for Team, Member, Lane, Task; load and validate `team.yml`, `members/*.yml` and task files (add the `yaml` dependency); friendly validation errors; unit tests, including CRLF input.
2. [x] **Git and identity:** a small git wrapper (`execFile`, no shell, so it's safe on Windows) and `resolveMe` with the SPEC §4 errors.
3. [x] **Team simulation harness (early):** a temporary bare "remote" plus 3 clones (leader, Riya, Arjun) with different emails. It grows with every command below.
4. [x] **`init` + generators:** the `AGENTS.md` block, lane `AGENTS.md`, pointer files, the `.gitattributes` block, the token estimator, and `generate [--check]`.
5. [x] **Leader commands:** `member add`, `lane add`, `task new`, `assign`, all committed as team changes (SPEC §5.2, including the protected-main fallback).
6. [x] **`join`.**
7. [x] **`start`** and the board overlay (SPEC §5.3).
8. [x] **`brief` and `status`,** including the staleness line, plus a startup benchmark (`npm run bench`; target 150 ms or less). Measured on a Windows laptop: about 250 ms standalone (Node 60, `yaml` import 50, git rounds ~125). Getting under 150 ms on Windows needs bundling and fewer git rounds: decision pending.
9. [x] **`sync` and `done`** (`gh` when it's available, otherwise the compare URL).
10. [x] **Full simulation green** (on Windows locally; Linux and Windows CI run once the repo is on GitHub). It asserts:
    - no conflicts in `.team/`
    - correct statuses after `sync`
    - correct `brief` output for each person
    - token budgets respected
11. [x] **Verify by hand:** Claude Code with nested lane `AGENTS.md` plus a root `CLAUDE.md`, and Gemini's settings path (SPEC §11). The lane pointer is needed and works; Gemini checked in its docs.
12. [ ] **Dogfood:** run stayinlane on this repo (`settings.command: node dist/cli/main.js` until it's published). Waiting for approval: it commits your git email into `.team/members/`.

## Phase 2: guardrails and evidence

- [ ] `--dry-run` for every command that writes (SPEC §5.5). Carried over: no Phase 1 step built it.
- [ ] `check`: `.team/` validation, budgets, out-of-date generated files, lane violations, duplicate ids, missing `shared:` notes.
- [ ] Optional pre-commit hook through `core.hooksPath` (`hooks install` / `hooks uninstall`), running in under 100 ms.
- [ ] Generated `CODEOWNERS` and PR template.
- [ ] GitHub Action PR check: references a task? Does the author own it? What does it touch outside the lane?
- [ ] `report`: tasks, commits, PRs, reviews and lanes touched per member, with out-of-lane commits flagged. Presented as evidence, not a verdict. Terminal and markdown output.
- [ ] `request` / `propose` / `inbox`.
- [ ] Simulation extended: violations detected, report attribution correct.

## Phase 3: static dashboard

- [ ] `site` builds one static HTML page (vanilla HTML/CSS/JS, Mermaid from a CDN) with Board, Lanes map, Architecture, Activity and Report views.
- [ ] GitHub Action deploys it to Pages on every push to main.

## Phase 4: local UI

- [ ] `ui`: a `node:http` server on localhost. Create and assign tasks, drag them across the board, edit the architecture. Every edit becomes a normal file change plus a commit, made through the core library.

## Phase 5: open-source polish

- [ ] README with a 30-second demo GIF, `CONTRIBUTING.md`, good-first-issue labels, a docs site.
- [ ] Remove `"private": true`, then publish to npm. Revisit a short command alias.
