import {defineConfig} from 'vite-plus';

/** web_core APIs that adapter code must not import; views read `ComponentNode.props`. */
const BOUNDARY_NAMES = ['ComponentContext', 'GenericBinder', 'DataContext'];
const BOUNDARY_MODULES = [
  '@a2ui/web_core',
  '@a2ui/web_core/v1_0',
  '@a2ui/web_core/resolution',
  '@a2ui/web_core/rendering',
];

export default defineConfig({
  lint: {
    jsPlugins: [{name: 'vite-plus', specifier: 'vite-plus/oxlint-plugin'}],
    options: {typeAware: true, typeCheck: true},
    ignorePatterns: ['**/dist/**', 'upstream/**', 'explorer/public/**'],
    rules: {
      'vite-plus/prefer-vite-plus-imports': 'error',
      'eqeqeq': ['error', 'always', {null: 'ignore'}],
      'typescript/no-explicit-any': 'warn',
      'typescript/ban-ts-comment': 'error',
      'typescript/no-floating-promises': 'off',
      'no-unused-vars': [
        'error',
        {argsIgnorePattern: '^_', varsIgnorePattern: '^_', caughtErrorsIgnorePattern: '^_'},
      ],
    },
    overrides: [
      {
        files: ['packages/a2ui-solid/src/**'],
        rules: {
          'no-restricted-imports': [
            'error',
            {
              paths: BOUNDARY_MODULES.map(name => ({
                name,
                importNames: BOUNDARY_NAMES,
                message:
                  'Adapter code must read ComponentNode.props instead of importing ComponentContext, GenericBinder, or DataContext.',
              })),
              patterns: [
                {
                  group: ['a2ui-solid', 'a2ui-solid/*'],
                  message:
                    'Use relative imports within a2ui-solid instead of self-importing the package.',
                },
                {
                  group: ['@a2ui/web_core/v0_9', '@a2ui/web_core/v0_9/*'],
                  message:
                    'Import from @a2ui/web_core or @a2ui/web_core/universal in runtime code.',
                },
              ],
            },
          ],
        },
      },
      {
        // The v0.9 basic catalog subpath wraps web_core's v0.9 catalog.
        files: ['packages/a2ui-solid/src/v0_9/basic_catalog/**'],
        rules: {'no-restricted-imports': 'off'},
      },
      {
        files: ['packages/a2ui-solid/tests/**'],
        rules: {'typescript/no-explicit-any': 'off'},
      },
    ],
  },
  fmt: {
    printWidth: 100,
    singleQuote: true,
    quoteProps: 'preserve',
    semi: true,
    tabWidth: 2,
    trailingComma: 'all',
    bracketSpacing: false,
    jsxSingleQuote: false,
    arrowParens: 'avoid',
    sortPackageJson: false,
    overrides: [{files: ['*.yaml', '*.yml'], options: {singleQuote: false}}],
    ignorePatterns: [
      '**/dist/',
      'node_modules/',
      'pnpm-lock.yaml',
      'upstream/',
      'explorer/public/',
    ],
  },
});
