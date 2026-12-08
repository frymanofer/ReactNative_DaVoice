module.exports = {
  preset: 'react-native',
  // Model and sound files are binary: a require() of one gets a stub in tests.
  moduleNameMapper: {
    '\\.(dm|onnx|mp3|wav)$': '<rootDir>/jest/assetStub.js',
    // Flow-typed source; a test that needs files mocks it itself (jest.mock)
    '^react-native-fs$': '<rootDir>/jest/rnfsStub.js',
  },
};
