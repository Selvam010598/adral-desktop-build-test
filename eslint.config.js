import react from 'eslint-plugin-react';

const config = [
  {
    files: ['**/*.{js,jsx,cjs}'],
    plugins: { react },
    settings: { react: { version: 'detect' } },
    ignores: ['dist/**', 'node_modules/**', 'release/**'],
    languageOptions: {
      ecmaVersion: 'latest',
      sourceType: 'module',
      parserOptions: { ecmaFeatures: { jsx: true } },
      globals: { window: 'readonly', document: 'readonly', console: 'readonly', process: 'readonly', require: 'readonly', module: 'readonly', __dirname: 'readonly' }
    },
    rules: { 'no-unused-vars': ['error', { argsIgnorePattern: '^_' }], 'react/jsx-uses-vars': 'error' }
  }
];

export default config;
