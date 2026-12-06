// The end of a setup step (join, plan apply): point at the board, where the
// whole team's state is explained, and open it if the person wants.

import { say } from './output.js';
import { canAsk, confirm } from './prompt.js';

export async function offerBoard(cwd: string, command: string): Promise<void> {
  say(`See your team's board in your browser:  ${command} ui`);
  if (canAsk() && (await confirm('Open it now?'))) {
    // Loaded only when wanted, like every command.
    const { run } = await import('./commands/ui.js');
    await run([], cwd);
  }
}
