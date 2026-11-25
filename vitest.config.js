module.exports = {
  test: {
    environment: 'node',
    fileParallelism: false,
    include: ['tests/**/*.test.js'],
    testTimeout: 20000,
  },
};
