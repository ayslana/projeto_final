// Define as verificações de JavaScript aplicadas aos servidores, aos testes e ao script da página.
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
      // O script do HTML usa o ambiente do navegador, em vez das variáveis do Node.js.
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
