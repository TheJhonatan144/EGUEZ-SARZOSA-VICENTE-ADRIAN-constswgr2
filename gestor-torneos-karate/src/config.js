const path = require('node:path');

const projectRoot = path.join(__dirname, '..');
require('dotenv').config({
  path: path.join(projectRoot, '.env'),
  quiet: true,
});

const port = Number(process.env.PORT) || 3001;
const eventManagerUrl =
  process.env.EVENT_MANAGER_URL || 'http://localhost:3000/events';
const configuredDbPath =
  process.env.DB_PATH || path.join('data', 'gestor-torneos.sqlite');
const dbPath = path.isAbsolute(configuredDbPath)
  ? configuredDbPath
  : path.resolve(projectRoot, configuredDbPath);

module.exports = { port, eventManagerUrl, dbPath };
