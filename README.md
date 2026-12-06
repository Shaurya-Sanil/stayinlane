# stayinlane

**Every teammate builds their own part with their own AI, and all the AIs follow the same rules.**

> Status: **Phase 3 done: the team loop, the web UI, and planning the work with your AI all work.** Not on npm yet: see [Try it](#try-it) below, and [docs/PLAN.md](docs/PLAN.md) for progress.

In hackathons and group projects, one person often builds everything on their own machine with their own AI, while the rest of the team barely contributes. Even when the work is split, each teammate's AI invents its own conventions, so the pieces don't fit together.

stayinlane is a small, git-native command-line tool for teams:

- **Lanes:** each member owns specific folders or features, and their AI is told to stay inside them.
- **One shared contract:** architecture, rules and the interfaces between lanes live in the repo, so every AI builds pieces that fit.
- **Visibility:** anyone can see who is working on what right now.
- **Evidence:** a contribution report from git history shows who built what.

It works with any AI tool that reads [`AGENTS.md`](https://agents.md) (Codex, Copilot, Cursor, Claude Code, Windsurf and more), and with no AI at all. All state is plain files in a `.team/` folder, synced with `git pull` and `git push`. There's no server, no account, and no telemetry.

## Try it

Until stayinlane is on npm, build it and link the command (Node.js 22.20 or newer):

```sh
git clone https://github.com/Shaurya-Sanil/stayinlane.git
cd stayinlane
npm ci && npm run build && npm link   # adds a "stayinlane" command
```

Then, in your team's repo. The **leader** sets up the team once, and lets their AI split the work (see [Plan the work with your AI](#plan-the-work-with-your-ai)):

```sh
stayinlane init             # creates .team/ and AGENTS.md, pushes to main
stayinlane plan             # asks what you're building and who's in your group
# tell your AI: "Read .team/plan-request.md and do what it says."
stayinlane plan apply       # read the summary, say yes: everyone's lanes and tasks in one commit
```

Or set it up by hand:

```sh
stayinlane member add riya --name "Riya Sharma"
stayinlane lane add auth --paths "src/auth/**" --owner riya
stayinlane task new "Login page" --lane auth --owner riya --goal "Email + password login form."
```

Each **teammate** clones the repo, then:

```sh
stayinlane join             # links your git email to your member file
stayinlane start T-001      # claims the task and switches to its branch
# build it with your AI: it reads AGENTS.md and runs "stayinlane brief" for its context
git add -A && git commit -m "T-001: login form"
stayinlane done             # marks it done, pushes, and opens the pull request
```

Everyone, any time:

```sh
stayinlane status           # the board: to do, in progress, in review
stayinlane sync             # catch up with the team (fast-forward only, never rewrites)
```

Generated files tell AIs to run `npx stayinlane`. Until it's on npm, change `command:` under `settings:` in `.team/team.yml` to `stayinlane`, then run `stayinlane generate` and commit.

Every command explains itself with `--help`. Mistakes print `Error:` with a `Fix:` line you can copy.

## Plan the work with your AI

You describe the app and your group; your own AI (Claude Code, Codex, Gemini, any of them) does the splitting. stayinlane never calls an AI itself: it asks the questions, gives your AI an exact format, checks the answer, and makes the commit.

1. `stayinlane plan` asks what you're building and what kind of work suits each person (frontend, backend, design, testing...). It writes `.team/plan.yml` and `.team/plan-request.md`.
2. Your AI reads the request and fills in lanes (who owns which folders), shared files, contracts (what two lanes agree on, like an API) and the first tasks. It runs `stayinlane plan check` until the plan is right. Mistakes come back all at once, each with its line:
   ```
   Error: .team/plan.yml has 2 problems:
     line 22: lane "data": path "server\db\**" uses "\"; write paths with "/".
     line 70: task "Menu page": owner "Riya" isn't a member (members: arjun, riya, shaurya).
   ```
3. `stayinlane plan apply` shows you the plan and asks before saving anything:
   ```
   Plan for Campus Eats: 2 new members, 3 lanes, 3 contracts, 7 tasks
   Lanes
     web    riya      src/**, index.html
     api    shaurya   server/index.js, server/routes/**, server/middleware/**
     data   arjun     server/db/**, tests/**
   Tasks
     T-001   Database tables and seed data   data   arjun
     T-002   Menu API                        api    shaurya
     T-003   Menu page                       web    riya
     T-004   Orders API                      api    shaurya   after T-002
   ...
   Apply this plan? It's one commit, pushed to main. (y/N)
   ```
4. Teammates clone the repo and run `stayinlane join`. Their `brief` lists their tasks and which one to start.

No AI? Write `.team/plan.yml` by hand: the format is in [docs/SPEC.md §13](docs/SPEC.md).

## Try the UI

The same board, easier to read, in your browser:

```sh
stayinlane ui               # opens http://127.0.0.1:4848 (only this computer can reach it); Ctrl+C stops it
```

![The board of stayinlane's own repo: tasks in To do, In progress, In review and Done](docs/screenshots/board.png)

- **Board:** every task by state, with filters by lane and person. Click a task for its details.
- **My work:** your task, what to do next, and who's on what: the same as `brief`, as a page.
- **Team:** members, their lanes and current tasks, and who owns which files.
- **Buttons:** New task, Assign, Add member and Add lane for leaders; Start, Done and Sync for everyone. Each one makes the same commit as its command, shows you that command, and explains any error with its fix.

![A task's details: its lane, owner and branch, the Done button and the command it runs](docs/screenshots/task.png)

To show the board to people who don't have the repo, export it as a website:

```sh
stayinlane site             # writes _site/index.html: read-only, no emails
```

Open that file in your browser, send it to someone, or publish the folder with GitHub Pages. It's a snapshot, so run it again to update it, and add `_site/` to `.gitignore`.

## The git you need

stayinlane makes the branches, pushes them and opens the pull requests. You need only these:

```sh
git status                          # what changed, and what isn't committed yet
git add -A                          # pick up all your changes
git commit -m "T-001: login form"   # save them, starting with your task id
git merge origin/main               # bring the team's newest main into your branch
git merge --abort                   # undo a merge that went wrong
git stash                           # put unfinished changes aside (git stash pop brings them back)
```

**A merge conflict** means you and a teammate changed the same lines. git marks them in the file:

```text
<<<<<<< HEAD
export const login = "your version";
=======
export const login = "their version";
>>>>>>> origin/main
```

Keep the lines you want, delete the three marker lines, then run `git add -A && git commit --no-edit`. Not sure? `git merge --abort` puts everything back the way it was. `sync` and `done` tell you before the pull request does: they name the files that would conflict. While a merge is half done, `start`, `done` and `sync` stop and tell you how to finish it or undo it.

**You never need** `git rebase`, `git reset --hard` or `git push --force`. They rewrite history and can lose a teammate's work, so none of stayinlane's fixes use them.

## Docs

- [docs/BRIEF.md](docs/BRIEF.md): the project brief (why)
- [docs/SPEC.md](docs/SPEC.md): data format and commands (what)
- [docs/PLAN.md](docs/PLAN.md): phases and progress (when)

## Develop

You need Node.js 22.20 or newer.

```sh
npm ci            # install exact dependency versions
npm run verify    # lint, format check, typecheck, build, tests
node dist/cli/main.js --help
npm run dev:web   # rebuilds the web pages as you edit them; refresh the browser to see changes
```

## License

[MIT](LICENSE)
