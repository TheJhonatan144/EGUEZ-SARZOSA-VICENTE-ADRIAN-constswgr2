const LEVELS = Object.freeze({
  DEBUG: 10,
  INFO: 20,
  WARN: 30,
  ERROR: 40,
});

function getMinLevel() {
  const configured = String(process.env.LOG_LEVEL || 'INFO').toUpperCase();
  return LEVELS[configured] ?? LEVELS.INFO;
}

function formatEntry(level, context, message, meta) {
  return JSON.stringify({
    timestamp: new Date().toISOString(),
    level,
    context,
    message,
    ...(meta !== undefined ? { meta } : {}),
  });
}

function createLogger(context = 'PoliMovie') {
  const log = (level, writer, message, meta) => {
    if (LEVELS[level] < getMinLevel()) return;
    writer(formatEntry(level, context, message, meta));
  };

  return {
    debug: (message, meta) => log('DEBUG', console.debug, message, meta),
    info: (message, meta) => log('INFO', console.info, message, meta),
    warn: (message, meta) => log('WARN', console.warn, message, meta),
    error: (message, meta) => log('ERROR', console.error, message, meta),
  };
}

module.exports = {
  LEVELS,
  createLogger,
  formatEntry,
};
