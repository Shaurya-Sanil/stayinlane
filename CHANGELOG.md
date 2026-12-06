# Changelog

## 0.1.0 (first release, for trial groups)

The first version on npm. It needs Node.js 22.20 or newer and git. It is tested on Windows and Linux; macOS should work, but nobody has tried it yet.

**Set up a team**

- `init` creates `.team/` and `AGENTS.md`, and asks which AI tools your group uses.
- `plan` lets the leader's own AI split the work into lanes, contracts and tasks; `plan check` and `plan apply` check it and save it in one commit.
- `member add`, `lane add`, `task new` and `assign` for setting it up by hand.
- `join` links each teammate's git email to their member file.

**Build in your lane**

- `start` claims a task on its own branch. `done` marks it done, pushes and opens the pull request.
- `brief` gives each person (and their AI) only their own task, files and rules.
- Generated files tell every AI the same rules: `AGENTS.md`, pointer files for Claude Code and Gemini, Antigravity lane rules, `.github/CODEOWNERS` and a pull request template.
- A commit hook warns when a commit changes someone else's lane. `check` checks the whole setup.

**See what's happening**

- `status`: progress, who's on what, and tasks with no commits for days.
- `sync`: catch up with the team (never rewrites history), and hear early if your branch would conflict with main.
- `ui`: the board, your work, the team and the report in your browser. `site` exports it as one read-only page.

**Everyone's part**

- `propose` and `request` put ideas and requests in the inbox; `inbox accept` turns one into a task that remembers whose idea it was.
- `report`: who built what, from git. `report --me` gives each person their part, for the demo.

**Before 0.1.0** the project was called `stayinlane`. Repos set up with that name move over when you run `stayonlane generate` and `stayonlane hooks install`.
