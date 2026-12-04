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
12. [x] **Dogfood:** stayinlane runs on this repo (`settings.command: node dist/cli/main.js` until it's published), with a GitHub noreply email in `.team/members/`. From Phase 2 on, every step is a stayinlane task, and its PR is merged on GitHub.

## Phase 2: web UI [refines brief: was Phases 3 and 4]

Terminal output is hard for people to read, so the UI comes before guardrails. It's one React app (built with Vite ahead of time, so `yaml` stays the only runtime dependency) used two ways: `ui` serves it on localhost, where you can also make changes, and `site` exports it as a read-only static folder. Details in SPEC §12. Every step is a stayinlane task on this repo's own board.

1. [x] **T-001 docs:** this plan, SPEC §12, the code layout in CLAUDE.md.
2. [x] **T-002 tooling:** React and Vite (dev dependencies), a browser-only tsconfig, React lint rules, a hello page built into `dist/web`.
3. [x] **T-003 snapshot + server:** the team and board as one JSON snapshot (no emails). `ui` serves it and the pages on 127.0.0.1, with a Host check and a per-run token.
4. [x] **T-004 Board:** columns for to do / in progress / in review / done, filters, the staleness bar, a task details panel.
5. [x] **T-005 My work + Team:** your brief as a page, members and lanes, and a design pass (empty states, keyboard focus, dark mode).
6. [x] **T-006 actions:** new task, assign, add member, add lane, start, done and sync, each making the same commit as the CLI. Errors show their fix. The simulation gains a UI step (`test/ui-actions.test.ts`: the leader adds a task on the page, and a teammate syncs, starts and finishes it on hers).
7. [x] **T-007 `site`:** the read-only static export, with the data inlined; it never overwrites a folder it didn't create.
8. [x] **T-008 wrap-up:** README, screenshots of this repo's board, `npm run bench` re-checked (`ui` is loaded lazily, so `brief` and `status` stay as fast).
    - Bench on 2026-12-04, same laptop, same hour: `brief` 445 ms and `status` 426 ms now, against 499 ms and 512 ms for the code from before Phase 2. So Phase 2 added nothing to them. Both are slower than the ~250 ms of Phase 1 step 8 because the laptop is slower today; the 150 ms decision is still pending.

## Phase 3: guardrails and evidence

- [ ] `--dry-run` for every command that writes (SPEC §5.5). Carried over: no Phase 1 step built it.
- [ ] `check`: `.team/` validation, budgets, out-of-date generated files, lane violations, duplicate ids, missing `shared:` notes.
- [ ] Optional pre-commit hook through `core.hooksPath` (`hooks install` / `hooks uninstall`), running in under 100 ms.
- [ ] Generated `CODEOWNERS` and PR template.
- [ ] GitHub Action PR check: references a task? Does the author own it? What does it touch outside the lane?
- [ ] `report`: tasks, commits, PRs, reviews and lanes touched per member, with out-of-lane commits flagged. Presented as evidence, not a verdict. Terminal and markdown output.
- [ ] `request` / `propose` / `inbox`.
- [ ] In the UI: Activity and Report views, ARCHITECTURE.md rendered (markdown and Mermaid), and drag-and-drop wherever a move has one clear meaning.
- [ ] Simulation extended: violations detected, report attribution correct.

## Phase 4: open-source polish

- [ ] README with a 30-second demo GIF, `CONTRIBUTING.md`, good-first-issue labels, a docs site.
- [ ] A GitHub Action template that deploys `site` to GitHub Pages on every push to main (it needs the npm package).
- [ ] Remove `"private": true`, then publish to npm. Revisit a short command alias.
