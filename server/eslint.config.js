const js = require('@eslint/js');
const stylistic = require('@stylistic/eslint-plugin');
const globals = require('globals');
const { defineConfig } = require('eslint/config');

const codeLines = (max) => ['error', { max, skipBlankLines: true, skipComments: true }];

// The layers, the lowest first. Each may use those before it, never those after it: a rule about
// dates knows nothing of the database, and a service nothing of the request that asked for it.
const LAYERS = ['utils', 'models', 'services', 'chat', 'middleware', 'controllers', 'routes'];
const layer = (name, i) => ({
  files: [`${name}/**/*.js`],
  rules: {
    'no-restricted-syntax': ['error', {
      // \u002F is a slash, which cannot be written inside a selector's pattern.
      selector: `CallExpression[callee.name="require"] > Literal[value=/^\\.\\.\\u002F(${LAYERS.slice(i + 1).join('|')})\\u002F/]`,
      message: `${name}/ is below that folder: move what both need down, or pass it in.`,
    }],
  },
});

module.exports = defineConfig([
  {
    files: ['**/*.js'],
    plugins: { '@stylistic': stylistic },
    extends: [js.configs.recommended],
    languageOptions: { ecmaVersion: 'latest', sourceType: 'commonjs', globals: globals.node },
    rules: {
      eqeqeq: ['error', 'always', { null: 'ignore' }],
      'no-nested-ternary': 'error',
      'no-shadow': 'error',
      'no-unused-vars': ['error', { ignoreRestSiblings: true }],
      'no-var': 'error',
      'prefer-const': 'error',

      // One way to write it, so that no review has to be about commas. `--fix` does it.
      '@stylistic/arrow-parens': ['error', 'always'],
      '@stylistic/comma-dangle': ['error', 'always-multiline'],
      '@stylistic/eol-last': 'error',
      '@stylistic/no-trailing-spaces': 'error',
      '@stylistic/quotes': ['error', 'single', { avoidEscape: true, allowTemplateLiterals: 'always' }],
      '@stylistic/semi': ['error', 'always'],

      // Limits that keep a file about one thing. progressController.js once reached 1,825
      // lines; a file or a function that meets one of these is asking to be split.
      complexity: ['error', 15],
      'max-depth': ['error', 3],
      'max-lines': codeLines(300),
      'max-lines-per-function': codeLines(60),
      'max-params': ['error', 5],
    },
  },
  ...LAYERS.slice(0, -1).map(layer),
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
