export default {
  testEnvironment: 'node',
  transform: {},
  testMatch: ['<rootDir>/tests/**/*.test.js'],
  setupFiles: ['<rootDir>/tests/helpers/setupEnv.js'],
  collectCoverageFrom: ['src/**/*.js', '!src/server.js'],
  // Project 3 requires 70%+ coverage; CI runs `test:coverage`, so falling below fails the build.
  coverageThreshold: {
    global: { statements: 70, branches: 70, functions: 70, lines: 70 },
  },
  // Each DB suite starts its own in-memory MongoDB; parallel startup can exceed the 5 s default.
  testTimeout: 30000,
};
