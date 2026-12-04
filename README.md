# stayinlane

**Every teammate builds their own part with their own AI, and all the AIs follow the same rules.**

> Status: **Phase 1 (the core team loop works).** Not on npm yet: see [Try it](#try-it) below, and [docs/PLAN.md](docs/PLAN.md) for progress.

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

Then, in your team's repo. The **leader** sets up the team once:

```sh
stayinlane init                                   # creates .team/ and AGENTS.md, pushes to main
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
```

## License

[MIT](LICENSE)
