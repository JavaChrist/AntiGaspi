import js from '@eslint/js'
import react from 'eslint-plugin-react'
import reactHooks from 'eslint-plugin-react-hooks'
import globals from 'globals'

export default [
  js.configs.recommended,
  {
    files: ['**/*.{js,jsx}'],
    languageOptions: {
      ecmaVersion: 'latest',
      sourceType: 'module',
      parserOptions: {
        ecmaFeatures: { jsx: true },
      },
      globals: {
        // Tous les globals navigateur (window, document, setTimeout,
        // CustomEvent, FileReader, Image, URL, etc.)
        ...globals.browser,
        // process pour les helpers Vite (import.meta.env via process.env)
        process: 'readonly',
      },
    },
    plugins: {
      react,
      'react-hooks': reactHooks,
    },
    settings: { react: { version: 'detect' } },
    rules: {
      ...react.configs.recommended.rules,
      ...reactHooks.configs.recommended.rules,
      'react/react-in-jsx-scope': 'off',
      'react/prop-types': 'off',
      // Règle bruyante et obsolète : React échappe nativement les caractères,
      // les apostrophes brutes ne posent aucun problème de rendu/sécurité.
      // Désactivée pour permettre une rédaction française naturelle dans le JSX.
      'react/no-unescaped-entities': 'off',
      'no-unused-vars': ['warn', { argsIgnorePattern: '^_' }],
      'no-console': ['warn', { allow: ['warn', 'error'] }],
    },
  },
  {
    ignores: ['dist', 'node_modules', '.vercel', 'coverage'],
  },
]
