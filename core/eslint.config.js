/**
 * ESLint — the static half of the security enforcement.
 *
 * Every rule in the security block is `error`, never `warn`. A warning that does
 * not block is a warning that gets ignored. `--max-warnings=0` in `lint-staged`
 * and in the `verify` script closes the remaining gap. Types are checked
 * separately by `tsc --noEmit` (`pnpm typecheck`).
 *
 * Structure, in order, because flat config is last-one-wins:
 *
 *   1. Ignores
 *   2. Base — language, TypeScript, React, a11y, imports, promises, sonarjs
 *   3. Security rules (all `error`)
 *   4. Boundary rules — app → pages → features → shared, mechanically enforced
 *   5. Quality rules
 *   6. Scoped relaxations for vendored code, and per-file security overrides
 *   7. Prettier last
 *
 * Every entry in section 6 is deliberate and carries the reason in a comment, so
 * "where are you allowed to write raw HTML?" or "who may touch cookies?" has a
 * one-file answer rather than a grep.
 */

import js from '@eslint/js';
import eslintConfigPrettier from 'eslint-config-prettier';
import importX from 'eslint-plugin-import-x';
import jsxA11y from 'eslint-plugin-jsx-a11y';
import noUnsanitized from 'eslint-plugin-no-unsanitized';
import promise from 'eslint-plugin-promise';
import react from 'eslint-plugin-react';
import reactHooks from 'eslint-plugin-react-hooks';
import reactRefresh from 'eslint-plugin-react-refresh';
import security from 'eslint-plugin-security';
import sonarjs from 'eslint-plugin-sonarjs';
import { defineConfig, globalIgnores } from 'eslint/config';
import globals from 'globals';
import tseslint from 'typescript-eslint';

const SRC = '**/*.{js,jsx,ts,tsx}';

export default defineConfig([
  // 1. Ignores
  globalIgnores([
    'dist',
    'deploy',
    'coverage',
    'node_modules',
    'playwright-report',
    'test-results',
  ]),

  // 2. Base
  {
    files: [SRC],
    extends: [
      js.configs.recommended,
      tseslint.configs.recommended,
      react.configs.flat.recommended,
      react.configs.flat['jsx-runtime'],
      reactHooks.configs.flat.recommended,
      reactRefresh.configs.vite,
      jsxA11y.flatConfigs.recommended,
      promise.configs['flat/recommended'],
      sonarjs.configs.recommended,
    ],
    plugins: {
      'import-x': importX,
      security,
      'no-unsanitized': noUnsanitized,
    },
    languageOptions: {
      globals: globals.browser,
      parserOptions: { ecmaFeatures: { jsx: true } },
    },
    settings: {
      // Pinned rather than 'detect': eslint-plugin-react 7.37.5 detects the
      // version via context.getFilename(), which ESLint 10 removed.
      react: { version: '19.2' },
    },
  },

  // 3. Security
  {
    files: [SRC],
    rules: {
      'react/no-danger': 'error',
      'react/jsx-no-script-url': 'error',
      'react/jsx-no-target-blank': [
        'error',
        { allowReferrer: false, enforceDynamicLinks: 'always' },
      ],
      'no-unsanitized/property': 'error',
      'no-unsanitized/method': 'error',

      'no-eval': 'error',
      'no-implied-eval': 'error',
      'no-new-func': 'error',
      'no-script-url': 'error',

      'security/detect-unsafe-regex': 'error',
      'security/detect-non-literal-regexp': 'error',
      'security/detect-eval-with-expression': 'error',
      'security/detect-object-injection': 'off',

      'no-restricted-globals': [
        'error',
        {
          name: 'localStorage',
          message: "Use '@/shared/security/storage' — it enforces a key allowlist.",
        },
        {
          name: 'sessionStorage',
          message: "Use '@/shared/security/storage' — it enforces a key allowlist.",
        },
        {
          name: 'name',
          message:
            'Bare `name` resolves to `window.name`, which persists across navigations and is a classic data-leak channel. Declare a local variable.',
        },
        {
          name: 'event',
          message: 'Use the event argument passed to your handler, not the deprecated global.',
        },
      ],
      'no-restricted-properties': [
        'error',
        {
          object: 'document',
          property: 'cookie',
          message:
            'The session cookie is httpOnly. Reading or writing cookies from JS is not a supported pattern here.',
        },
        { object: 'window', property: 'localStorage', message: "Use '@/shared/security/storage'." },
        {
          object: 'window',
          property: 'sessionStorage',
          message: "Use '@/shared/security/storage'.",
        },
      ],

      'no-restricted-syntax': [
        'error',
        {
          selector: "ImportDeclaration[source.value='axios'][importKind!='type']",
          message:
            "Import the configured instance from '@/shared/lib/axios'. A bare axios import bypasses withCredentials, the CSRF header and the interceptors. (`import type` from axios is fine.)",
        },
        {
          selector: "ImportDeclaration[source.value='sonner'][importKind!='type']",
          message:
            "Import 'appToast' from '@/shared/lib/toast'. A bare sonner import skips the shared title/description shape and the per-type durations.",
        },
        {
          selector: "NewExpression[callee.name='Function']",
          message: 'Constructing functions from strings is code execution from data.',
        },
        {
          selector:
            "CallExpression[callee.object.name='document'][callee.property.name=/^write(ln)?$/]",
          message: 'document.write is an XSS sink and blocks the parser.',
        },
        {
          selector: "MemberExpression[property.name='innerHTML']",
          message:
            "Assigning innerHTML bypasses React's escaping. Render as text, or use '@/shared/security/SafeHtml'.",
        },
      ],

      'no-console': 'error',
      'no-alert': 'error',
      'no-debugger': 'error',
    },
  },

  // 4. Boundaries
  {
    files: ['src/shared/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: ['@/features/*', '@/features/**', '@/pages/*', '@/pages/**', '@/app/**'],
              message:
                'shared/ is the bottom layer and must not depend on features, pages or app. Move the shared part down, or the specific part up.',
            },
          ],
        },
      ],
    },
  },
  {
    files: ['src/features/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: ['@/pages/*', '@/pages/**', '@/app/**'],
              message:
                'Features must not depend on pages or app. Pages compose features, never the reverse.',
            },
            {
              group: ['@/features/*/*'],
              message:
                'Import another feature through its barrel — `@/features/<name>` — not by reaching into its internals.',
            },
          ],
        },
      ],
    },
  },
  {
    files: ['src/pages/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: ['@/app/**'],
              message: 'Pages must not import from app/. app/ composes pages, not the reverse.',
            },
            {
              group: ['@/features/*/*'],
              message:
                'Import a feature through its barrel — `@/features/<name>` — so the feature keeps a reviewable public API.',
            },
          ],
        },
      ],
    },
  },

  // 5. Quality
  {
    files: [SRC],
    rules: {
      // TypeScript replaces runtime prop-types (which React 19 no longer runs).
      'react/prop-types': 'off',

      'sonarjs/cognitive-complexity': ['error', 15],
      'max-lines-per-function': [
        'error',
        { max: 120, skipBlankLines: true, skipComments: true, IIFEs: true },
      ],
      eqeqeq: ['error', 'always', { null: 'ignore' }],
      'no-param-reassign': ['error', { props: true }],
      'require-await': 'error',
      'promise/catch-or-return': ['error', { allowFinally: true }],
      'import-x/no-duplicates': 'error',
      'import-x/first': 'error',
      'import-x/no-mutable-exports': 'error',
      // The TypeScript-aware version understands types and overloads.
      'no-unused-vars': 'off',
      '@typescript-eslint/no-unused-vars': [
        'error',
        { argsIgnorePattern: '^_', varsIgnorePattern: '^_' },
      ],
      '@typescript-eslint/consistent-type-imports': 'error',
    },
  },

  // 6. Scoped relaxations and per-file security overrides
  {
    files: ['src/shared/ui/**/*.tsx', 'src/**/vendored/**/*.tsx'],
    rules: {
      // Code from elsewhere, such as shadcn output: style and structure only. The
      // security block above still applies in full. Fixes here would be reverted by
      // the next `shadcn add`; our own components are still fully checked.
      '@typescript-eslint/no-unused-vars': 'off',
      '@typescript-eslint/consistent-type-imports': 'off',
      'react-refresh/only-export-components': 'off',
      'max-lines-per-function': 'off',
      'sonarjs/cognitive-complexity': 'off',
      'sonarjs/no-nested-conditional': 'off',
      'sonarjs/pseudo-random': 'off',
      'sonarjs/function-return-type': 'off',
      'no-param-reassign': 'off',
      eqeqeq: 'off',
      'react-hooks/set-state-in-effect': 'off',
      'jsx-a11y/click-events-have-key-events': 'off',
      'jsx-a11y/no-noninteractive-element-interactions': 'off',
    },
  },
  {
    /**
     * Vendored `sidebar.tsx` persists its open/closed state by writing
     * `document.cookie` directly. The value is a boolean UI preference, not a
     * credential. When adopting the sidebar, switch it to
     * `storage.set('sidebarCollapsed', …)`, whose key is already allowlisted.
     */
    files: ['src/shared/ui/sidebar.tsx'],
    rules: { 'no-restricted-properties': 'off' },
  },
  {
    files: [
      'src/shared/security/**/*.ts',
      'src/shared/schemas/**/*.ts',
      'src/shared/lib/**/*.ts',
      'src/shared/utils/**/*.ts',
      'src/features/**/api/**/*.ts',
    ],
    rules: { 'security/detect-object-injection': 'error' },
  },
  {
    files: ['src/shared/security/SafeHtml.tsx'],
    rules: { 'react/no-danger': 'off' },
  },
  {
    files: ['src/shared/security/storage.ts'],
    rules: { 'no-restricted-globals': 'off', 'no-restricted-properties': 'off' },
  },
  {
    files: ['src/shared/security/logger.ts'],
    rules: { 'no-console': 'off' },
  },
  {
    /**
     * The one place a bare axios import is correct, and where withCredentials,
     * the CSRF header and the interceptors are configured. It also reads the
     * deliberately non-httpOnly `XSRF-TOKEN` cookie for the double-submit CSRF
     * pattern; the httpOnly session cookie is unreadable from JS regardless.
     */
    files: ['src/shared/lib/axios.ts'],
    rules: { 'no-restricted-syntax': 'off', 'no-restricted-properties': 'off' },
  },
  {
    // Stand-ins for the network: they build axios errors and never send a request.
    files: ['src/shared/mocks/mockApi.ts', 'src/shared/lib/axios.test.ts'],
    rules: { 'no-restricted-syntax': 'off' },
  },
  {
    // The toast facade and the Toaster mount are the two places sonner is imported.
    files: ['src/shared/lib/toast.ts', 'src/shared/ui/sonner.tsx'],
    rules: { 'no-restricted-syntax': 'off' },
  },
  {
    files: ['scripts/**/*.mjs', 'server/**/*.ts', '*.config.{js,ts}'],
    languageOptions: { globals: globals.node },
    rules: { 'no-console': 'off' },
  },

  // 7. Prettier last
  eslintConfigPrettier,
]);
