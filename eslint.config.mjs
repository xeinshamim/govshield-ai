import firebaseRulesPlugin from '@firebase/eslint-plugin-security-rules';

export default [
  {
    ignores: ['dist/**/*', 'node_modules/**/*', 'infrastructure/**/*.rules'],
  },
  {
    ...firebaseRulesPlugin.configs['flat/recommended'],
    files: ['firestore.rules'],
  },
];
