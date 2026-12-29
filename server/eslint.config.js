const js = require('@eslint/js');
const globals = require('globals');
const { defineConfig } = require('eslint/config');

const codeLines = (max) => ['error', { max, skipBlankLines: true, skipComments: true }];

module.exports = defineConfig([
  {
    files: ['**/*.js'],
    extends: [js.configs.recommended],
    languageOptions: { ecmaVersion: 'latest', sourceType: 'commonjs', globals: globals.node },
    rules: {
      eqeqeq: ['error', 'always', { null: 'ignore' }],
      'no-shadow': 'error',
      'no-unused-vars': ['error', { ignoreRestSiblings: true }],
      'no-var': 'error',
      'prefer-const': 'error',

      // Limits that keep a file about one thing. progressController.js once reached 1,825
      // lines; a file or a function that meets one of these is asking to be split.
      complexity: ['error', 15],
      'max-depth': ['error', 3],
      'max-lines': codeLines(300),
      'max-lines-per-function': codeLines(60),
      'max-params': ['error', 5],
    },
  },
  {
    // A describe block holds a whole suite, and `before` and `after` are good names for two
    // states of a row whatever node:test calls its hooks.
    files: ['tests/**/*.js'],
    rules: { 'max-depth': 'off', 'max-lines': 'off', 'max-lines-per-function': 'off', 'no-shadow': 'off' },
  },
  {
    // Run by hand once in years, against an outside API, so there is no test to change them
    // under.
    files: ['seed/fetch*.js'],
    rules: { complexity: 'off', 'max-depth': 'off' },
  },
]);
