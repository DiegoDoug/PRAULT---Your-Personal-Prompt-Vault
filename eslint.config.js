import js from '@eslint/js'
import globals from 'globals'
import reactHooks from 'eslint-plugin-react-hooks'
import reactRefresh from 'eslint-plugin-react-refresh'
import tseslint from 'typescript-eslint'
import { defineConfig, globalIgnores } from 'eslint/config'

export default defineConfig([
  // `server/` is a separate project with its own eslint config.
  globalIgnores(['dist', 'server']),
  {
    files: ['**/*.{ts,tsx}'],
    extends: [
      js.configs.recommended,
      tseslint.configs.recommended,
      reactHooks.configs.flat.recommended,
      reactRefresh.configs.vite,
    ],
    languageOptions: {
      globals: globals.browser,
    },
    rules: {
      // Context/provider files legitimately export a hook alongside the
      // component; this rule is a dev-only HMR ergonomic, not a correctness bug.
      'react-refresh/only-export-components': ['warn', { allowConstantExport: true }],
      // Setting state in an effect (e.g. a loading flag before a fetch) is a
      // valid pattern here; keep it visible as a warning rather than failing CI.
      'react-hooks/set-state-in-effect': 'warn',
    },
  },
])
