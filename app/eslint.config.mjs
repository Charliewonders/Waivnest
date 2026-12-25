import next from 'eslint-config-next/core-web-vitals';
import ts from 'eslint-config-next/typescript';
const config = [...next, ...ts, { ignores: ['.next/**', 'next-env.d.ts', 'e2e/shots/**'] }, { rules: { '@typescript-eslint/no-unused-vars': ['error', { varsIgnorePattern: '^_', argsIgnorePattern: '^_' }] } }];
export default config;
