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

## Check a page change at first look

Anyone should understand a page without being told, so a change to the web pages gets the first-look test:

1. Take screenshots of the changed pages with the demo team, at laptop size.
2. Show them for about 10 seconds to someone who has never seen stayonlane (a friend, or an AI with no other context).
3. Ask:
   - What is this app for?
   - Who is doing what right now?
   - Is anything wrong, and who should act?
   - What should happen next?
   - How far along is the project?
   - Which shapes, colors or words couldn't you work out?
   - Where did your eye go first?
4. Anything they guess at gets a word on the same screen, or goes. A problem the eye doesn't reach first gets moved up.

## Rules of thumb

- `src/core/` has all the logic and never prints. `src/cli/` only reads arguments and prints.
- It must work on Windows: git runs without a shell, and generated files use LF line endings.
- The only runtime dependency is `yaml`. Ask before adding another.
- Errors say what went wrong, then a `Fix:` line with what to run.

## Release a new version (maintainers)

1. Set the new version, and say what changed in [CHANGELOG.md](CHANGELOG.md):
   ```sh
   npm version 0.1.1 --no-git-tag-version   # updates package.json and package-lock.json
   ```
2. Commit, merge into main, and wait for CI to pass.
3. Tag that commit and push the tag:
   ```sh
   git tag v0.1.1
   git push origin v0.1.1
   ```
   The [Release workflow](.github/workflows/release.yml) checks that the tag matches package.json, runs every check and the package test, and publishes to npm with provenance. No npm token is involved: npm trusts that workflow (trusted publishing, set up once on npmjs.com; the workflow file says how).

Before any publish, `prepublishOnly` runs `npm run verify` and the package test, so nothing reaches npm without passing them. The first version, 0.1.0, is published by hand (`npm publish --access public`): npm's trusted-publishing setting lives on the package's page, so the package has to exist first.
