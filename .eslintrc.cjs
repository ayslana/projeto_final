module.exports = {
  root: true,
  env: {
    node: true,
    es2022: true,
  },
  parserOptions: {
    ecmaVersion: 'latest',
    sourceType: 'module',
  },
  extends: ['eslint:recommended'],
  plugins: ['html'],
  rules: {
    curly: ['error', 'all'],
    eqeqeq: ['error', 'always'],
    'no-duplicate-imports': 'error',
    'no-var': 'error',
    'object-shorthand': ['error', 'always'],
    'one-var': ['error', 'never'],
    'prefer-const': 'error',
  },
  overrides: [
    {
      files: ['*.html'],
      env: {
        browser: true,
        node: false,
      },
      parserOptions: {
        sourceType: 'script',
      },
    },
  ],
};
