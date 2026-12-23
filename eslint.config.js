import js from '@eslint/js';
import { defineConfig } from 'eslint/config';
import tseslint from 'typescript-eslint';

// The parser makes no network call: these modules are errors in src/.
const networkModules = ['http', 'https', 'http2', 'net', 'tls', 'dgram', 'dns', 'dns/promises'];
const banned = (modules) =>
  [...modules.flatMap((name) => [name, `node:${name}`]), 'undici'].map((name) => ({
    name,
    message: 'The parser makes no network call.',
  }));
const restrictedImports = banned(networkModules);

// `bf serve` is the one exception: src/serve.ts may import node:http to listen for local requests.
// Only src/cli.ts may import it, so the parser stays offline.
const serveImport = { name: './serve.js', message: 'Only src/cli.ts starts the local server.' };

const networkGlobals = ['fetch', 'XMLHttpRequest', 'WebSocket', 'EventSource'];

export default defineConfig(
  {
    ignores: [
      'node_modules/',
      'coverage/',
      'reports/',
      '.stryker-tmp/',
      'beautifact/',
      'themes/webawesome/',
      '.beautifact/',
      '.claude/',
      '.cursor/',
    ],
  },

  js.configs.recommended,

  // Type-aware rules for every TypeScript file (src/, tests/, vitest.config.ts).
  {
    files: ['**/*.ts'],
    extends: [tseslint.configs.recommendedTypeChecked],
    languageOptions: {
      parserOptions: {
        projectService: true,
        tsconfigRootDir: import.meta.dirname,
      },
    },
    rules: {
      // tsconfig's noUnusedLocals and noUnusedParameters own this.
      '@typescript-eslint/no-unused-vars': 'off',
    },
  },

  // No evaluated text, anywhere.
  {
    rules: {
      'no-eval': 'error',
      'no-implied-eval': 'error',
      'no-new-func': 'error',
    },
  },

  // Offline parser.
  {
    files: ['src/**/*.ts'],
    rules: {
      'no-restricted-imports': ['error', { paths: [...restrictedImports, serveImport] }],
      'no-restricted-globals': [
        'error',
        ...networkGlobals.map((name) => ({ name, message: 'The parser makes no network call.' })),
      ],
      'no-restricted-properties': [
        'error',
        ...networkGlobals.map((property) => ({
          object: 'globalThis',
          property,
          message: 'The parser makes no network call.',
        })),
      ],
    },
  },

  // The local server listens with node:http. Every other network module stays banned.
  {
    files: ['src/serve.ts'],
    rules: {
      'no-restricted-imports': ['error', { paths: banned(networkModules.filter((name) => name !== 'http')) }],
    },
  },
  {
    files: ['src/cli.ts'],
    rules: {
      'no-restricted-imports': ['error', { paths: restrictedImports }],
    },
  },

  // Tooling scripts run on Node.
  {
    files: ['scripts/**/*.mjs'],
    languageOptions: {
      globals: { console: 'readonly', process: 'readonly' },
    },
  },
  {
    files: ['**/*.cjs'],
    languageOptions: {
      sourceType: 'commonjs',
      globals: { module: 'writable', require: 'readonly' },
    },
  },
);
