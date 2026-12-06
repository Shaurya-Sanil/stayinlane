<!-- stayonlane:start (generated: edit .team/ instead) -->
# Team workflow
This repo is built by a team. Each person and their AI owns a lane.
Before any coding task:
1. Run `node dist/cli/main.js brief` and follow it. Don't read the whole .team/ folder.
2. Only edit files in your lane (brief lists them). Need a change elsewhere?
   Stop and ask the user to run `node dist/cli/main.js request <lane> "<what>"`.
3. Never edit .team/contracts/ or .team/RULES.md. If they need to change,
   ask the user to run `node dist/cli/main.js propose "<what>"`.
4. Shared files (brief lists them): smallest possible edit, append instead of reordering,
   and add "shared: <file>" to the commit message.
5. Start every commit message with the task ID, e.g. `T-012: add login form`.
6. When the task is finished, run `node dist/cli/main.js done`.
Rules: .team/RULES.md. Read only the sections brief names.
<!-- stayonlane:end -->
