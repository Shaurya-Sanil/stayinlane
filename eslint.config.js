// ESLint finds likely bugs (unused variables, unsafe patterns).
// Prettier handles formatting, so no style rules here.
import { defineConfig, globalIgnores } from 'eslint/config';
import js from '@eslint/js';
import reactHooks from 'eslint-plugin-react-hooks';
import tseslint from 'typescript-eslint';

export default defineConfig([
  globalIgnores(['dist/', 'coverage/']),
  js.configs.recommended,
  tseslint.configs.recommended,
  // The React rules: hooks only at the top of components, and effects that
  // list everything they use (the most common React bugs).
  { files: ['src/web/**/*.{ts,tsx}'], extends: [reactHooks.configs.flat.recommended] },
]);
