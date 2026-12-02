import preset from '../../eslint.preset.mjs';

/** web_core APIs the adapter blueprint keeps out of adapter code; views read `ComponentNode.props`. */
const BOUNDARY_NAMES = ['ComponentContext', 'GenericBinder', 'DataContext'];
const BOUNDARY_MODULES = [
  '@a2ui/web_core',
  '@a2ui/web_core/v1_0',
  '@a2ui/web_core/resolution',
  '@a2ui/web_core/rendering',
];

export default [
  ...preset,
  {
    files: ['src/**/*.{ts,tsx}'],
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
                'Import from @a2ui/web_core or @a2ui/web_core/universal in a2ui-solid runtime code.',
            },
          ],
        },
      ],
    },
  },
  {
    files: ['tests/**/*.{ts,tsx}'],
    rules: {
      '@typescript-eslint/no-explicit-any': 'off',
      'n/no-unpublished-import': 'off',
    },
  },
  {ignores: ['a2ui_explorer/**']},
];
