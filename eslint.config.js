import js from '@eslint/js';
import ts from 'typescript-eslint';

export default ts.config(
  { ignores: ['**/dist/**', '**/node_modules/**', 'assets-inbox/**', 'spill2tea context/**', 'test-results/**', 'playwright-report/**'] },
  js.configs.recommended,
  ...ts.configs.recommended,
  { files: ['apps/web/**'], rules: { 'no-restricted-imports': ['error', { paths: [{ name: '@s2t/shared/work', message: 'This file holds the answers. Only the server may read it.' }] }] } },
  { rules: { '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_' }], 'no-undef': 'off' } },
);
