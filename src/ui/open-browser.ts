// Opens a URL in the default browser. Best effort: if it doesn't work (for
// example on a server with no browser), the user still has the URL we printed.
// No shell: each OS has a program that takes the URL as a single argument.

import { spawn } from 'node:child_process';

export function openBrowser(url: string): void {
  const program =
    process.platform === 'win32'
      ? 'explorer.exe'
      : process.platform === 'darwin'
        ? 'open'
        : 'xdg-open';
  try {
    const child = spawn(program, [url], { detached: true, stdio: 'ignore' });
    child.on('error', () => {
      // Program missing: nothing to do, the URL is on screen.
    });
    // Let stayinlane exit without waiting for the browser.
    child.unref();
  } catch {
    // Same as above.
  }
}
