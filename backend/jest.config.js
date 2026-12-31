// Unit + security tests. Security tests start their own in-memory MongoDB, so no setup needed.
const config = {
  preset: "ts-jest",
  testEnvironment: "node",
  testMatch: ["**/tests/unit/**/*.test.ts", "**/tests/security/**/*.test.ts"],
  verbose: true,
  clearMocks: true,
  setupFiles: ["./src/tests/security/testEnv.ts"],
  testTimeout: 60000,

};
module.exports = config;
