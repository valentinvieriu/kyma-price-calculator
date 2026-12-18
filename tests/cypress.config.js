const { defineConfig } = require('cypress');

module.exports = defineConfig({
  viewportWidth: 1500,
  viewportHeight: 1500,
  video: true,
  // Leave the click target clear of the sticky section bar.
  scrollBehavior: 'center',
  e2e: {
    baseUrl: 'http://localhost:3000',
    supportFile: 'command.js',
    specPattern: ['integration.test.js'],
  },
});
