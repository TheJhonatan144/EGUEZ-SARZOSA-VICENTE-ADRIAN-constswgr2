const { LOG_LEVELS } = require('../config/constants');

const LEVEL_WEIGHT = {
  debug: 10,
  info: 20,
  warn: 30,
  error: 40,
  silent: Number.POSITIVE_INFINITY,
};

const DEFAULT_CONTEXT = 'app';
const DEFAULT_LEVEL = 'info';

function writeEntry(sink, level, entry) {
  const line = JSON.stringify(entry);
  if (level === 'error') {
    sink.error(line);
  } else if (level === 'warn') {
    sink.warn(line);
  } else {
    sink.log(line);
  }
}

/**
 * Logger estructurado (JSON) con niveles DEBUG, INFO, WARN y ERROR.
 * El sink es inyectable para poder probarlo sin ensuciar la consola.
 */
function createLogger(options = {}) {
  const level = options.level || DEFAULT_LEVEL;
  const context = options.context || DEFAULT_CONTEXT;
  const sink = options.sink || console;
  const threshold = LEVEL_WEIGHT[level] ?? LEVEL_WEIGHT[DEFAULT_LEVEL];

  function log(levelName, message, meta = {}) {
    if (!LOG_LEVELS.includes(levelName) || LEVEL_WEIGHT[levelName] < threshold) {
      return;
    }

    writeEntry(sink, levelName, {
      timestamp: new Date().toISOString(),
      level: levelName.toUpperCase(),
      context,
      message,
      ...meta,
    });
  }

  return {
    debug: (message, meta) => log('debug', message, meta),
    info: (message, meta) => log('info', message, meta),
    warn: (message, meta) => log('warn', message, meta),
    error: (message, meta) => log('error', message, meta),
    child: (childContext) =>
      createLogger({ level, context: `${context}:${childContext}`, sink }),
  };
}

module.exports = { createLogger, LEVEL_WEIGHT };
