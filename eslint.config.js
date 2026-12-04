// ESLint finds likely bugs (unused variables, unsafe patterns).
// Prettier handles formatting, so no style rules here.
import { defineConfig, globalIgnores } from 'eslint/config';
import js from '@eslint/js';
import tseslint from 'typescript-eslint';

export default defineConfig([
  globalIgnores(['dist/', 'coverage/']),
  js.configs.recommended,
  tseslint.configs.recommended,
]);
