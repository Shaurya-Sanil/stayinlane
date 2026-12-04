# Project brief: Lanes (working name)

> Hi Claude Code. This is the full brief for a new open-source project. Read all of it before doing anything.
> Start with **Phase 0** (bottom of this file). Don't write product code until I approve the spec.

---

## 0. Who you're working with and how

- I'm Shaurya, a 3rd-year Computer Engineering student. I'm learning full-stack (PERN) and DevOps. **I'm not a strong coder yet**, and I want to understand everything we build, not just ship it.
- This is my own open-source project, not a startup. Quality and learning matter more than speed.
- How I want you to work:
  - **Go one phase at a time.** Plan first (use plan mode), show me the plan, then build.
  - At the end of every phase, give me:
    1. what you built, in 3–5 bullets
    2. the **exact commands** I can run to try it myself
    3. **3–5 concepts I should understand** from this phase, in plain language (for example "what a git hook is", "why we parse frontmatter")
  - Write **readable code over clever code**. Use small functions and comments that explain *why*, not *what*.
  - Ask before you add a dependency. Ask before any big design decision that isn't covered here.
  - Make a git commit at the end of each working step, with clear messages.
- Don't assume current facts about AI tools. Check them (docs or web) before relying on them. For example: which agents read `AGENTS.md` natively, and how Claude Code imports other files from `CLAUDE.md`.
- Keep **this repo's own `CLAUDE.md` short (under 40 lines)**. It's loaded every session. Put long material in `docs/` and link to it.

---

## 1. The problem

In college hackathons and group projects, one person usually builds everything on their own machine with their own AI. The rest of the team contributes almost nothing, the GitHub history shows it, and nobody learns how real team development works.

Teammates use **different AI tools** (Claude Code, Cursor, Copilot, Codex, Gemini CLI, Windsurf…). Even when they do try to split the work, each AI invents its own conventions. The pieces don't fit, and merging becomes painful.

## 2. What we're building, in one sentence

**A git-native tool that lets every teammate build their own part with their own AI, keeps all the AIs following the same rules and architecture, and shows clearly who built what.**

Core ideas:
- **Lanes:** each member owns specific features, pages or folders. Their AI is told to stay inside that lane.
- **One shared contract:** architecture, rules and interfaces between lanes live in the repo, so every AI builds pieces that fit together.
- **Visibility:** anyone can see who is working on what right now.
- **Leader tools:** the team leader creates tasks, assigns them, and keeps the architecture diagram.
- **Contribution report:** evidence from git of what each member did (tasks, commits, PRs), something a team could show to judges or a professor.

What already exists (so we **integrate, not rebuild**):
- `AGENTS.md`: the open standard most coding agents read. We generate it; we don't invent a competing format.
- Ruler / Rulesync: these sync rules across tools. Our gap is the **team layer** (ownership, tasks, visibility, report), not rule syncing.
- Backlog.md: markdown tasks in a repo. It's a good reference for UX, but it isn't team- or lane-aware.

---

## 3. Non-negotiable principles

### P1. Git is the database
All state lives as plain files in the repo, in a `.team/` folder. There's no server, no accounts and no cloud in the core tool. Sync happens through `git pull` and `git push`. Everything works offline.

### P2. Collaboration must be smooth and actually work
This is the **most important part** of the project. Specifically:
- **One command to join** a team repo. **One command to start** a task. **One command to finish** one.
- **No merge conflicts on `.team/` files.** One file per task, never one big shared task list. Status changes touch only that task's file. Generated files are deterministic (stable ordering, no timestamps in generated content).
- **Identity is automatic.** Map the user's `git config user.email` to a member. Never ask "who are you?" twice.
- **Clear, friendly errors.** Every error says what went wrong *and* the exact command that fixes it.
- **Safe by default.** Never force-push, never delete user work, never rewrite history. Show what will change before doing anything destructive.
- **Works with any AI tool.** It must also work with no AI at all: a human can do everything by hand.

### P3. Token budget: don't burn users' AI credits
Everything we put in an AI's always-loaded context costs every teammate tokens **on every single request**. So:
- **The `AGENTS.md` block we generate must stay under ~600 tokens** (estimate as characters ÷ 4). It contains *instructions for where to look*, never the full project data.
- **Progressive disclosure.** The agent runs one command, `lanes brief`, which prints *only* what this person needs right now: who they are, their lane, their current task, the contracts they depend on, the relevant rule sections, what teammates are doing, and what changed since their last sync. **Target ≤ 500 tokens of output.** One cheap command beats the agent reading ten files.
- **Nested `AGENTS.md` per lane folder** (agents read the nearest one), so lane-specific rules load only when the agent is working in that folder. Keep each one tiny.
- **Pointer files, not copies.** Tool-specific files (`CLAUDE.md`, Cursor rules, Copilot instructions…) are generated only for tools that *don't* read `AGENTS.md` natively. They should be one-line pointers or imports, so the same text is never loaded twice.
- **Archive finished work.** Done tasks move to `.team/archive/`, so agents never scan old work.
- **Size limits:** each task file ≤ ~300 tokens, and each `RULES.md` section short and well-headed so agents can read one section instead of the whole file.
- **No MCP server in the core.** Tool definitions sit in context on every request. If we add MCP later, it's optional with 3–5 tools at most.
- **`lanes check` enforces the budgets** and warns when any always-loaded file goes over.

### P4. Don't use users' machine resources
- No background daemons, no file watchers, no telemetry.
- The CLI starts fast (aim for under ~150 ms for `brief` and `status`) and has minimal dependencies (target ≤ 3 runtime deps; prefer Node built-ins like `node:util` `parseArgs`, `node:fs` and `node:child_process`).
- Git hooks are optional, run in under ~100 ms, and use `core.hooksPath` (no Husky).
- Heavy work (dashboard builds, reports over the full history) runs in **CI (GitHub Actions)**, not on laptops.

### P5. Don't rebuild GitHub
Use what GitHub already does well: PRs, reviews, `CODEOWNERS`, branch protection, Actions, Pages. Our tool generates and configures these; it doesn't replace them.

---

## 4. Draft data format (refine in Phase 0)

```
.team/
  team.yml            # machine data: project name, members (name, git emails, role, lanes), lanes (name, owner, path globs), shared files, settings
  PROJECT.md          # what we're building, stack, goals (prose, short)
  ARCHITECTURE.md     # Mermaid diagram + folder map + which lane owns what
  RULES.md            # conventions, with clear ## sections (Naming, Frontend, API, Git…)
  contracts/          # agreements between lanes: API shapes, shared types, component props
    api-auth.md
  tasks/              # one file per active task
    T-012-login-page.md
  archive/            # finished tasks (agents ignore this)
  state/              # tiny per-member files, e.g. last-synced commit (gitignored if per-machine)
AGENTS.md             # generated block (between markers) + any user content outside the markers
src/<lane>/AGENTS.md  # optional tiny lane-specific rules
```

Task file example (YAML frontmatter + short body):
```markdown
---
id: T-012
title: Login page
lane: auth
owner: riya
status: in-progress   # todo | in-progress | review | done
depends_on: [T-009]
contracts: [api-auth]
---
Goal: Email + password login form that calls POST /api/login.
Acceptance:
- Shows validation errors inline
- Stores token per contracts/api-auth.md
```

Example generated `AGENTS.md` block (keep roughly this size):
```markdown
<!-- lanes:start (generated, edit .team/ instead) -->
# Team workflow
This repo is built by a team. Each person and their AI owns a lane.
Before starting any coding task:
1. Run `npx lanes brief` and follow it. Don't read the whole .team/ folder.
2. Only edit files inside your lane. If you need a change elsewhere, stop and tell the user to run `lanes request "<what>"`.
3. Never edit .team/contracts/. Propose changes with `lanes propose`.
4. Start every commit message with the task ID, e.g. `T-012: add login form`.
5. When the task is done, run `lanes done`.
Rules: .team/RULES.md. Read only the section that applies to your change.
<!-- lanes:end -->
```

Example `lanes brief` output (target ≤ 500 tokens):
```
You: Riya · lane: auth · branch: lanes/T-012-login-page
Task T-012 Login page [in-progress]
  Goal: Email + password login form that calls POST /api/login
  Acceptance: inline validation errors; token stored per api-auth
  Your files: src/pages/login/**, src/components/auth/**
Contracts: api-auth (POST /api/login -> { token })
Rules to follow: RULES.md §Frontend, §Naming
Teammates now: Arjun T-010 Navbar · Meera T-014 Dashboard
Changed since your last sync: RULES.md §Naming (by leader)
```

---

## 5. Commands (draft, refine in Phase 0)

**Leader**
- `lanes init`: interactive setup. Creates `.team/`, asks for project name, members and lanes. Generates `AGENTS.md` and pointer files.
- `lanes member add`, `lanes lane add`
- `lanes task new "<title>" --lane auth [--owner riya]`
- `lanes assign T-012 riya`
- `lanes request` / `lanes propose` inbox: the leader reviews and approves contract/rule changes and cross-lane requests.

**Everyone**
- `lanes join`: detects git email, links it to a member, installs optional hooks, prints a short welcome and a "what to do next".
- `lanes brief`: compact context for this person (see above). This is the main command for AIs.
- `lanes status`: the team board in the terminal (who's on what).
- `lanes start T-012`: claims the task, creates a branch, sets status, commits the claim.
- `lanes sync`: pulls, then shows in ≤ 10 lines what changed (new tasks, rule/contract changes, teammate progress).
- `lanes done`: sets status to review, pushes, and opens a PR with `gh` if it's installed (otherwise prints the URL).
- `lanes check`: validates `.team/`, token budgets and lane violations in staged or changed files.
- `lanes report`: per-member summary from git and task files.

---

## 6. Conflict prevention and lane enforcement

- Lanes are defined by path globs in `team.yml`. `lanes check` and the optional pre-commit hook **warn** when staged files fall outside the committer's lanes. `strict: true` in settings makes it **block**.
- **Shared files** (for example `package.json`, lockfiles, the router config, global styles) are listed explicitly in `team.yml`. Define a simple protocol for them, e.g. only append, keep the edit minimal, and mention it in the commit. Design this carefully, because it's where most real conflicts happen.
- Generate `CODEOWNERS` from lanes, so PRs that touch someone else's lane need their review.
- Generate a PR template that asks for the task ID.
- Phase 2 adds a GitHub Action that checks each PR: does it reference a task, does the author own it, and what does it touch outside their lane?

## 7. Contribution report

- Built from git history and task files: tasks completed, PRs opened and merged, commits, reviews done, and lanes touched.
- Flag commits made in a lane by someone who isn't its owner. That's the main signal for the "one person did everything" problem.
- Present it as **evidence, not a verdict**. No shaming language. Lines of code is shown only as a minor stat, never a ranking.
- Output to the terminal and as markdown (and to the dashboard in Phase 3).

---

## 8. Web UI plans (later phases; design the data format for them now)

The core stays terminal plus files. The web side comes in layers, and **every UI reads and writes the same `.team/` files through the same core library the CLI uses**:

1. **Phase 3: static dashboard (read-only).** `lanes site` builds a single static HTML page from `.team/` plus git history. A GitHub Action deploys it to GitHub Pages on every push to main. It has no backend, no login and no framework (vanilla HTML/CSS/JS; Mermaid from a CDN). Views: Board, Lanes map, Architecture diagram, Activity feed, Contribution report. This is the page a team shows to judges.
2. **Phase 4: local UI (`lanes ui`).** A small `node:http` server on localhost, so the leader can create and assign tasks, drag tasks across the board, and edit the architecture. Every edit becomes a normal file change plus a commit. It must feel fast and polished; this is where "smooth" shows.
3. **Future (NOT now): a hosted collaboration site.** A PERN app with GitHub OAuth that reads and writes repos through the GitHub API, with real-time presence. Don't build this. Just keep the core library and data format clean enough that it's possible later.

So structure the code as **core library → CLI → site builder → local UI**, with all logic in the core.

---

## 9. Tech stack

- Node (current LTS) + TypeScript, built with `tsc` or `tsup`. Published to npm later as `lanes` (or whatever we name it; check availability in Phase 0).
- Tests: Vitest.
- YAML: one small dependency is OK (e.g. `yaml`) if you justify it; otherwise a minimal frontmatter parser.
- Git: shell out to the user's `git` via `node:child_process`. No git library dependency.
- Cross-platform: **must work on Windows** (many of my classmates use it). Watch out for path separators, line endings and shell differences.

Suggested layout:
```
src/core/      # pure logic: load/validate .team, tasks, members, lanes, budgets, generators
src/cli/       # command parsing + output formatting only
src/site/      # static dashboard builder (Phase 3)
src/ui/        # local UI server (Phase 4)
templates/     # AGENTS.md block, pointer files, PR template, Action workflow
test/
docs/          # this brief, SPEC.md, PLAN.md, user docs
```

---

## 10. Testing: prove the collaboration really works

Beyond unit tests, build an **end-to-end team simulation test** early and keep it green:
- Create a temporary **bare git repo** as the "remote" and **3 clones** as teammates (leader, Riya, Arjun) with different git emails.
- The leader runs `init` and creates tasks. Each teammate runs `join`, `start`, commits inside their lane, runs `done`, and runs `sync`.
- Assert: **zero merge conflicts on `.team/` files**, correct statuses everywhere after sync, `brief` correct for each person, lane violations detected, and the report attributes work correctly.
- Assert token budgets: the generated `AGENTS.md` block and the `brief` output stay under their limits.
- Run it on Linux and Windows in CI (GitHub Actions matrix).

---

## 11. Out of scope for now

- No hosted server, accounts, database or real-time features.
- No MCP server (maybe an optional one later).
- No AI API calls from our tool. Users' own agents do the AI work. Our tool is deterministic and free to run.
- No rewriting of rules-sync features that Ruler and Rulesync already do. At most, document how to use them alongside ours.

---

## 12. Phases and what "done" means

**Phase 0: spec (do this now)**
1. Ask me **up to 5 questions** about anything that's unclear or that you'd decide differently. Include: final name (check npm and GitHub availability for a few options), and how strict lane enforcement should be by default.
2. Check current facts: which agents read `AGENTS.md` natively, how nested `AGENTS.md` works, and how Claude Code loads `AGENTS.md`/`CLAUDE.md`.
3. Write `docs/SPEC.md` (data format + every command with its inputs, outputs and errors) and `docs/PLAN.md` (phases with checklists). Keep `SPEC.md` tight.
4. Set up the repo skeleton: TypeScript, Vitest, lint, MIT license, README stub, short `CLAUDE.md`, CI.
5. Stop and wait for my approval.

**Phase 1: core collaboration loop**
`init`, `join`, `task new`, `assign`, `start`, `brief`, `status`, `sync`, `done`; `AGENTS.md` and pointer-file generation; the team simulation test passing. **Use the tool on this repo itself** from here on.

**Phase 2: guardrails and evidence**
`check` (budgets + lanes), optional hooks, `CODEOWNERS`, PR template, the PR-check GitHub Action, `report`, `request`/`propose`.

**Phase 3: static dashboard** on GitHub Pages.

**Phase 4: local UI** (`lanes ui`).

**Phase 5: polish for open source.** README with a 30-second demo GIF, `CONTRIBUTING.md`, good-first-issue labels, docs site, npm publish.

At the end of each phase, run the simulation test, update `PLAN.md`, commit, and give me the summary + commands + concepts described in section 0.

**Start Phase 0 now.**
