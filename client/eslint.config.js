import js from '@eslint/js';
import stylistic from '@stylistic/eslint-plugin';
import globals from 'globals';
import reactHooks from 'eslint-plugin-react-hooks';
import { reactRefresh } from 'eslint-plugin-react-refresh';
import { defineConfig, globalIgnores } from 'eslint/config';

// The layers of src/, the lowest first. Each may use those before it, never those after it: a rule about dates knows
// nothing of React, and a hook nothing of what is drawn with it.
const LAYERS = ['data', 'utils', 'services', 'hooks', 'components', 'context', 'pages'];
const above = (layer) => LAYERS.slice(LAYERS.indexOf(layer) + 1);
const layer = (name) => ({
  files: [`src/${name}/**/*.{js,jsx}`],
  ignores: ['**/*.test.{js,jsx}'],
  rules: {
    'no-restricted-imports': ['error', {
      patterns: [{
        regex: `^(\\.\\./)+(${above(name).join('|')})/`,
        message: `src/${name} is below that folder: move what both need down, or pass it in.`,
      }],
    }],
  },
});

export default defineConfig([
  globalIgnores(['dist', 'playwright-report', 'test-results']),
  {
    files: ['**/*.{js,jsx}'],
    plugins: { '@stylistic': stylistic },
    extends: [
      js.configs.recommended,
      reactHooks.configs.flat.recommended,
      reactRefresh.configs.vite(),
    ],
    languageOptions: {
      ecmaVersion: 2020,
      globals: globals.browser,
      parserOptions: {
        ecmaVersion: 'latest',
        ecmaFeatures: { jsx: true },
        sourceType: 'module',
      },
    },
    rules: {
      eqeqeq: ['error', 'always', { null: 'ignore' }],
      'no-shadow': 'error',
      'no-nested-ternary': 'error',

      // One way to write it, so that no review has to be about commas. `--fix` does it.
      '@stylistic/arrow-parens': ['error', 'always'],
      '@stylistic/comma-dangle': ['error', 'always-multiline'],
      '@stylistic/eol-last': 'error',
      '@stylistic/no-trailing-spaces': 'error',
      '@stylistic/quotes': ['error', 'single', { avoidEscape: true, allowTemplateLiterals: 'always' }],
      '@stylistic/semi': ['error', 'always'],
    },
  },
  {
    // Where something has grown past what can be read at a glance. The limits are for code: comments and blank lines
    // are free. A hook or a component is a function around smaller ones, hence the length allowed.
    files: ['src/**/*.{js,jsx}'],
    ignores: ['src/data/**', '**/*.test.{js,jsx}'],
    rules: {
      complexity: ['error', 20],
      'max-depth': ['error', 3],
      'max-params': ['error', 5],
      'max-lines': ['error', { max: 300, skipBlankLines: true, skipComments: true }],
      'max-lines-per-function': ['error', { max: 130, skipBlankLines: true, skipComments: true }],
    },
  },
  ...LAYERS.slice(0, -1).map(layer),
  {
    // Vitest runs these in Node (jsdom on top for the DOM ones). The test API is
    // imported explicitly from 'vitest', so only Node's own globals are added.
    files: ['src/**/*.test.{js,jsx}'],
    languageOptions: { globals: { ...globals.browser, ...globals.node } },
    // `open` is a good name for opening the thing under test, whatever a harness calls its state.
    rules: { 'no-shadow': 'off' },
  },
  {
    // The Playwright flows and their stack run in Node; the callbacks they hand
    // to the page (addInitScript, evaluate) run in the browser, so both apply.
    files: ['e2e/**/*.js', 'playwright.config.js'],
    languageOptions: { globals: { ...globals.browser, ...globals.node } },
  },
]);
