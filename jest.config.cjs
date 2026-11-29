/** @type {import('jest').Config} */
module.exports = {
  preset: 'ts-jest/presets/default-esm',
  testEnvironment: 'node',
  roots: ['<rootDir>/src'],
  collectCoverageFrom: [
    'src/**/*.ts',
    '!src/index.ts',
    '!**/tests.ts',
  ],
  moduleNameMapper: {
    // Mock the ESM dependency that can't be imported in Jest
    '^@cooklang/cooklang.*': '<rootDir>/node_modules/@cooklang/cooklang/index.esm.mock.js',
  },
};
