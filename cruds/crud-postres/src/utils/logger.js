const LOG_LEVELS = Object.freeze({
  DEBUG: 'DEBUG',
  INFO: 'INFO',
  WARN: 'WARN',
  ERROR: 'ERROR',
});

function formatLogEntry(level, context, message, meta) {
  const entry = {
    timestamp: new Date().toISOString(),
    level,
    context,
    message,
  };
  if (meta !== undefined) {
    entry.meta = meta;
  }
  return JSON.stringify(entry);
}

function createLogger(context = 'CrudPostres') {
  const write = (level, stream, message, meta) => {
    const line = formatLogEntry(level, context, message, meta);
    stream.write(`${line}\n`);
  };

  return {
    debug(message, meta) {
      write(LOG_LEVELS.DEBUG, process.stdout, message, meta);
    },
    info(message, meta) {
      write(LOG_LEVELS.INFO, process.stdout, message, meta);
    },
    warn(message, meta) {
      write(LOG_LEVELS.WARN, process.stderr, message, meta);
    },
    error(message, meta) {
      write(LOG_LEVELS.ERROR, process.stderr, message, meta);
    },
  };
}

module.exports = {
  LOG_LEVELS,
  formatLogEntry,
  createLogger,
};
