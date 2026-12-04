# stayinlane

**Every teammate builds their own part with their own AI, and all the AIs follow the same rules.**

> Status: **Phase 0 (spec).** Nothing to install yet. See [docs/PLAN.md](docs/PLAN.md).

In hackathons and group projects, one person often builds everything on their own machine with their own AI, while the rest of the team barely contributes. Even when the work is split, each teammate's AI invents its own conventions, so the pieces don't fit together.

stayinlane is a small, git-native command-line tool for teams:

- **Lanes:** each member owns specific folders or features, and their AI is told to stay inside them.
- **One shared contract:** architecture, rules and the interfaces between lanes live in the repo, so every AI builds pieces that fit.
- **Visibility:** anyone can see who is working on what right now.
- **Evidence:** a contribution report from git history shows who built what.

It works with any AI tool that reads [`AGENTS.md`](https://agents.md) (Codex, Copilot, Cursor, Claude Code, Windsurf and more), and with no AI at all. All state is plain files in a `.team/` folder, synced with `git pull` and `git push`. There's no server, no account, and no telemetry.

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
