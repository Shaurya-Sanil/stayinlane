# Changelog

## Unreleased

**A Lanes page, and a look of its own**

- The web pages now open on **Lanes**: the team drawn as a transit map. Each lane is a line in its own color, and its tasks are stations along it: what's finished, what each person is on now (with their last commit message), and what comes next.
  - A task with no commits for days gets an amber halo and "ask if they're stuck".
  - A commit in someone else's lane gets a red flag.
  - Contracts are drawn as interchanges that join the lines of the lanes that share them.
- **Tiles** shows the same lanes as one big panel each, filling the screen for the projector in a meeting, with what waits to be decided beside them. Each person picks Lines or Tiles, and their browser remembers it.
- Every page has the new look:
  - a dark top bar;
  - every lane shown with its round line bullet;
  - task states as station shapes (hollow to do, ringed in progress, half full in review, solid done), with the word beside them;
  - one style of button;
  - light and dark modes.
- The data behind the pages now has each task's last commit message (`lastCommitSubject`).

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
