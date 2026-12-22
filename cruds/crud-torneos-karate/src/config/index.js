const path = require('node:path');
const { LOG_LEVELS } = require('./constants');

const DEFAULT_PORT = 3001;
const DEFAULT_EVENT_MANAGER_URL = 'http://localhost:3000/events';
const DEFAULT_DB_PATH = path.join('data', 'gestor-torneos.sqlite');
const DEFAULT_LOG_LEVEL = 'info';
const DEFAULT_PROJECT_ROOT = path.join(__dirname, '..', '..');

function resolveDbPath(configuredDbPath, projectRoot) {
  if (configuredDbPath === ':memory:' || path.isAbsolute(configuredDbPath)) {
    return configuredDbPath;
  }
  return path.resolve(projectRoot, configuredDbPath);
}

function parsePort(rawPort) {
  if (rawPort === undefined || rawPort === '') {
    return DEFAULT_PORT;
  }

  const port = Number(rawPort);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error(`PORT inválido: "${rawPort}" (debe ser un entero entre 1 y 65535)`);
  }
  return port;
}

function parseLogLevel(rawLevel) {
  const logLevel = (rawLevel || DEFAULT_LOG_LEVEL).toLowerCase();
  if (!LOG_LEVELS.includes(logLevel)) {
    throw new Error(
      `LOG_LEVEL inválido: "${rawLevel}". Valores permitidos: ${LOG_LEVELS.join(', ')}`,
    );
  }
  return logLevel;
}

function loadConfig(env = process.env, options = {}) {
  const projectRoot = options.projectRoot || DEFAULT_PROJECT_ROOT;

  return {
    port: parsePort(env.PORT),
    eventManagerUrl: env.EVENT_MANAGER_URL || DEFAULT_EVENT_MANAGER_URL,
    dbPath: resolveDbPath(env.DB_PATH || DEFAULT_DB_PATH, projectRoot),
    logLevel: parseLogLevel(env.LOG_LEVEL),
    projectRoot,
  };
}

module.exports = {
  loadConfig,
  resolveDbPath,
  DEFAULT_PORT,
  DEFAULT_EVENT_MANAGER_URL,
  DEFAULT_DB_PATH,
  DEFAULT_LOG_LEVEL,
};
