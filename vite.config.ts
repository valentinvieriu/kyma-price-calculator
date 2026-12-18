import { defineConfig, lazyPlugins } from 'vite-plus';
import react from '@vitejs/plugin-react';

// https://vite.dev/config/
export default defineConfig({
  lint: {
    // Oxlint's built-in rule sets: likely bugs are errors, suspicious code is a
    // warning. Type-aware rules and a full type check run as part of linting.
    plugins: ['oxc', 'typescript', 'unicorn', 'react', 'vitest'],
    categories: {
      correctness: 'error',
      suspicious: 'warn',
    },
    env: {
      browser: true,
    },
    ignorePatterns: ['build/**'],
    options: {
      typeAware: true,
      typeCheck: true,
    },
    rules: {
      'no-console': 'warn',
      'no-debugger': 'error',
      'no-unused-vars': [
        'error',
        { argsIgnorePattern: '^_', varsIgnorePattern: '^_' },
      ],
      'react/rules-of-hooks': 'error',
      'react/exhaustive-deps': 'warn',
      // React 19 uses the automatic JSX runtime (`jsx: react-jsx`).
      'react/react-in-jsx-scope': 'off',
      // Values decoded from the share URL are converted on purpose: their
      // static type is what we expect, not what the link actually contains.
      'typescript/no-unnecessary-type-conversion': 'off',
      // Flags the usual effect shape: return early, or return a cleanup.
      'typescript/consistent-return': 'off',
      // Casts such as `{ '--css-var': … } as CSSProperties` are deliberate.
      'typescript/no-unsafe-type-assertion': 'off',
      // Small helpers next to the code that uses them read better.
      'unicorn/consistent-function-scoping': 'off',
      'vite-plus/prefer-vite-plus-imports': 'error',
    },
    overrides: [
      {
        files: ['**/*.test.ts', '**/*.test.tsx'],
        rules: {
          // `expect(obj.method).toHaveBeenCalled()` is the usual way to assert
          // on mocks.
          'typescript/unbound-method': 'off',
          // Mock implementations capture `this` to inspect the receiver.
          'typescript/no-this-alias': 'off',
          'vitest/require-mock-type-parameters': 'off',
        },
      },
    ],
    jsPlugins: [
      {
        name: 'vite-plus',
        specifier: 'vite-plus/oxlint-plugin',
      },
    ],
  },
  // Pre-commit (.vite-hooks/pre-commit): format and lint staged code, fixing
  // what can be fixed; lint errors block the commit, warnings do not.
  staged: {
    '*.{ts,tsx,js,jsx}': 'vp check --fix --no-error-on-unmatched-pattern',
    '*.{json,html,css,scss,yaml,md}': 'vp fmt',
  },
  fmt: {
    trailingComma: 'all',
    singleQuote: true,
    bracketSpacing: true,
    printWidth: 80,
    sortPackageJson: false,
    ignorePatterns: [],
  },
  build: {
    outDir: 'build',
  },
  server: {
    port: 3000,
  },
  resolve: {
    tsconfigPaths: true,
  },
  plugins: lazyPlugins(() => [
    react(),
    {
      name: 'dev-cache-by-port',
      apply: 'serve',
      config({ cacheDir, server }, { isPreview, mode }) {
        // Concurrent dev servers can replace each other's optimized UI5
        // chunks mid-session. The config hook sees the CLI port override.
        if (cacheDir || isPreview || mode === 'test' || !server?.port) return;
        return { cacheDir: `node_modules/.vite/dev-${server.port}` };
      },
    },
  ]),
  // Configuration for GH pages
  base: './',
  test: {
    // The WebMCP smoke tests run in Chrome via node --test.
    exclude: ['tests', 'node_modules'],
    // Existing assertions are written in German number format.
    setupFiles: ['./src/test/setup.ts'],
  },
});
