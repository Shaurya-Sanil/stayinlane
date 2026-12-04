// npm run bench: how fast are `brief` and `status` on this computer?
//
// Builds a throwaway team (a bare "remote", 30 tasks, 6 task branches) in a
// temp folder with the real CLI, then times each command end to end,
// Node startup included, because that's what a person (or an AI) waits for.
// The target is 150 ms or less (docs/BRIEF.md). This is a script, not a
// test: timings vary too much between machines to fail CI over.
// Set BENCH_KEEP=1 to keep the team folder for a closer look.

import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { performance } from 'node:perf_hooks';
import process from 'node:process';
import { URL, fileURLToPath } from 'node:url';

const RUNS = 20;
const WARMUP_RUNS = 3;
const CLI = fileURLToPath(new URL('../dist/cli/main.js', import.meta.url));
const dir = mkdtempSync(path.join(os.tmpdir(), 'stayinlane bench-'));

// Keep the user's own git config (signing, hooks...) out of the measurement.
const emptyConfig = path.join(dir, 'empty.gitconfig');
writeFileSync(emptyConfig, '');
const env = { ...process.env, GIT_CONFIG_GLOBAL: emptyConfig, GIT_CONFIG_NOSYSTEM: '1' };

function git(cwd, ...args) {
  execFileSync('git', args, { cwd, env, stdio: 'pipe' });
}

function cli(cwd, ...args) {
  return execFileSync(process.execPath, [CLI, ...args], { cwd, env, stdio: 'pipe' }).toString();
}

function clone(name, person) {
  const folder = path.join(dir, name);
  git(dir, 'clone', '-q', path.join(dir, 'remote.git'), folder);
  git(folder, 'config', 'user.name', person);
  git(folder, 'config', 'user.email', `${name}@example.com`);
  return folder;
}

function say(line) {
  process.stdout.write(`${line}\n`);
}

/**
 * Runs a command RUNS times and returns the sorted times in ms. The first
 * few runs aren't counted: right after setup, the disk cache is cold and
 * virus scanners are still looking at the new files.
 */
function time(cwd, args) {
  for (let i = 0; i < WARMUP_RUNS; i++) {
    execFileSync(process.execPath, args, { cwd, env, stdio: 'pipe' });
  }
  const times = [];
  for (let i = 0; i < RUNS; i++) {
    const start = performance.now();
    execFileSync(process.execPath, args, { cwd, env, stdio: 'pipe' });
    times.push(performance.now() - start);
  }
  return times.sort((a, b) => a - b);
}

function report(label, times) {
  const median = times[Math.floor(times.length / 2)];
  const p90 = times[Math.floor(times.length * 0.9)];
  say(
    `${label.padEnd(22)} median ${median.toFixed(0).padStart(4)} ms   p90 ${p90.toFixed(0).padStart(4)} ms`,
  );
  return median;
}

try {
  say('Setting up a team with 30 tasks and 6 task branches...');
  git(dir, 'init', '-q', '--bare', '-b', 'main', 'remote.git');
  const leader = clone('leader', 'Lead');
  git(leader, 'commit', '-q', '--allow-empty', '-m', 'first commit');
  git(leader, 'push', '-q', '-u', 'origin', 'main');
  cli(leader, 'init', '--yes', '--project', 'Bench', '--member', 'lead', '--name', 'Lead');
  for (const id of ['riya', 'arjun', 'meera']) {
    cli(leader, 'member', 'add', id, '--name', id);
  }
  cli(
    leader,
    'lane',
    'add',
    'auth',
    '--paths',
    'src/auth/**',
    '--owner',
    'riya',
    '--rules',
    'Naming',
  );
  cli(leader, 'lane', 'add', 'ui', '--paths', 'src/ui/**', '--owner', 'arjun,lead');
  for (let i = 1; i <= 30; i++) {
    const lane = i % 2 === 0 ? 'auth' : 'ui';
    const owner = i <= 5 ? ['--owner', 'lead'] : i === 6 ? ['--owner', 'riya'] : [];
    cli(
      leader,
      'task',
      'new',
      `Task number ${i}`,
      '--lane',
      lane,
      '--goal',
      'Do the thing.',
      ...owner,
    );
  }
  for (let i = 1; i <= 5; i++) {
    cli(leader, 'start', `T-${String(i).padStart(3, '0')}`);
  }
  const riya = clone('riya', 'Riya');
  cli(riya, 'join', 'riya');
  cli(riya, 'start', 'T-006');

  say(`Timing ${RUNS} runs each (in Riya's clone, on her task branch):`);
  report('node (startup only)', time(riya, ['-e', '']));
  const brief = report('stayinlane brief', time(riya, [CLI, 'brief']));
  const status = report('stayinlane status', time(riya, [CLI, 'status']));
  report('stayinlane --version', time(riya, [CLI, '--version']));
  const ok = brief <= 150 && status <= 150;
  say(ok ? 'Within the 150 ms target.' : 'Over the 150 ms target: worth a look.');
} finally {
  if (process.env.BENCH_KEEP) {
    say(`Kept the bench team in: ${dir}`);
  } else {
    rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
  }
}
