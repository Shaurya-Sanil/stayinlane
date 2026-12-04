// Makes every git command in the tests ignore this computer's git settings.
// Without this, a developer's global config (commit signing, autocrlf, hooks,
// default branch names...) could change how tests behave or make them fail.
// Child processes inherit process.env, so the built CLI is isolated too.

import { mkdtempSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const configDir = mkdtempSync(path.join(os.tmpdir(), 'sil-gitconfig-'));
const emptyGlobalConfig = path.join(configDir, 'gitconfig');
writeFileSync(emptyGlobalConfig, '');

process.env.GIT_CONFIG_GLOBAL = emptyGlobalConfig;
process.env.GIT_CONFIG_NOSYSTEM = '1';
// Never wait for a password prompt in tests.
process.env.GIT_TERMINAL_PROMPT = '0';
