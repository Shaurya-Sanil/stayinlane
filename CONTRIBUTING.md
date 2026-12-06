# Contributing

Thanks for helping. stayonlane is built with stayonlane: each change is a task in `.team/`.

## Set up

You need Node.js 22.20 or newer, and git.

```sh
git clone https://github.com/Shaurya-Sanil/stayonlane.git
cd stayonlane
npm ci
npm run verify          # lint, format check, typecheck, build and all tests
```

## Make a change

1. Say what you want to change in an issue first, so we can agree on it.
2. Read [docs/SPEC.md](docs/SPEC.md) for the part you're changing. If your change isn't covered there, say so in the issue.
3. Keep it small and readable: short functions, and comments that explain why.
4. Add or update a test in `test/`. `test/simulation.test.ts` plays a whole team; most features also have their own test file.
5. Run `npm run verify` before you open the pull request. `npm run test:package` also installs the packed package and runs it for real.

## Rules of thumb

- `src/core/` has all the logic and never prints. `src/cli/` only reads arguments and prints.
- It must work on Windows: git runs without a shell, and generated files use LF line endings.
- The only runtime dependency is `yaml`. Ask before adding another.
- Errors say what went wrong, then a `Fix:` line with what to run.
