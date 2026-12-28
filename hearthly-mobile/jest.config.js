module.exports = {
  preset: '@react-native/jest-preset',
  // The first test in a file loads the whole screen, which can take more than
  // Jest's default 5 seconds on a fresh install or a small machine.
  testTimeout: 30000,
  setupFiles: ['<rootDir>/jest.setup.js'],
  moduleNameMapper: {
    '^lucide-react-native$':
      '<rootDir>/node_modules/lucide-react-native/dist/cjs/lucide-react-native.js',
  },
  transformIgnorePatterns: [
    'node_modules/(?!((jest-)?react-native|@react-native(-community)?|@react-navigation|react-native-screens|react-native-safe-area-context|lucide-react-native|react-native-svg|react-native-image-picker)/)',
  ],
};
