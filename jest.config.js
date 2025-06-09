module.exports = {
  testEnvironment: 'jest-environment-jsdom',
  setupFilesAfterEnv: ['<rootDir>/jest.setup.js'],
  transform: {
    '^.+\\.(js|jsx|ts|tsx)$': ['@swc/jest'],
  },
  moduleNameMapper: {
    '^@/(.*)$': '<rootDir>/src/$1',
    '\\.(css|less|scss|sass)$': 'identity-obj-proxy', 
  },
  // Jest's default transformIgnorePatterns prevent transformations in node_modules.
  // We need to allow lucide-react (and potentially other ESM-only packages) to be transformed.
  // This pattern excludes node_modules except for lucide-react and its dependencies if any.
  // A common pattern is to negate the ignore for specific modules:
  transformIgnorePatterns: [
    '/node_modules/(?!lucide-react)/' 
  ],
  testPathIgnorePatterns: ['<rootDir>/.next/', '<rootDir>/node_modules/'],
  moduleFileExtensions: ['ts', 'tsx', 'js', 'jsx', 'json', 'node'],
};
