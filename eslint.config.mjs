import firebaseRulesPlugin from '@firebase/eslint-plugin-security-rules';

export default [
  {
    ignores: [
      'dist/**/*',
      'node_modules/**/*',
      'apps/**/node_modules/**/*',
      'apps/**/.next/**/*',
      'infrastructure/**/*.rules',
    ],
  },
  {
    ...firebaseRulesPlugin.configs['flat/recommended'],
    files: ['firestore.rules'],
  },
  {
    files: ['scripts/**/*.mjs', 'infrastructure/scripts/**/*.mjs'],
    languageOptions: {
      ecmaVersion: 2022,
      sourceType: 'module',
    },
    rules: {
      'no-eval': 'error',
      'no-implied-eval': 'error',
      'no-new-func': 'error',
      'no-debugger': 'error',
      'no-var': 'error',
      'eqeqeq': ['error', 'always', { null: 'ignore' }],
    },
  },
];
