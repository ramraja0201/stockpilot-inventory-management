const path = require('path');

// Resolve Prisma client & backend module cleanly inside Vercel serverless runtime
const { createApp } = require(path.join(__dirname, '..', 'backend', 'dist', 'app.js'));

let cachedApp = null;

module.exports = function handler(req, res) {
  if (!cachedApp) {
    cachedApp = createApp();
  }
  return cachedApp(req, res);
};
