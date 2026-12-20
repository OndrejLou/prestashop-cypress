import js from '@eslint/js';
import tseslint from 'typescript-eslint';
import pluginCypress from 'eslint-plugin-cypress';
import globals from 'globals';

export default tseslint.config(
  {
    // Flat config nečte .gitignore, proto jsou výstupy běhů vyjmenované tady (stejně jako v .prettierignore).
    ignores: [
      'docs/',
      'node_modules/',
      'allure-results/',
      'allure-report/',
      'cypress-results/',
      'report-out/',
      'cypress/screenshots/',
      'cypress/videos/'
    ]
  },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    files: ['cypress/**/*.ts'],
    ...pluginCypress.configs.recommended
  },
  {
    files: ['scripts/**/*.mjs', 'cypress.config.ts', 'eslint.config.mjs'],
    languageOptions: { globals: globals.node }
  }
);
