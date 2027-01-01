const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const { LOG_LEVELS, formatLogEntry, createLogger } = require('../src/utils/logger');

describe('Logger estructurado', () => {
  it('formatea una entrada JSON valida con timestamp UTC ISO-8601 y sin meta', () => {
    const raw = formatLogEntry(LOG_LEVELS.INFO, 'TestCtx', 'Mensaje prueba');
    const parsed = JSON.parse(raw);

    assert.equal(parsed.level, 'INFO');
    assert.equal(parsed.context, 'TestCtx');
    assert.equal(parsed.message, 'Mensaje prueba');
    assert.equal('meta' in parsed, false);
    assert.match(parsed.timestamp, /^\d{4}-\d{2}-\d{2}T/);
  });

  it('incluye meta cuando se proporciona', () => {
    const raw = formatLogEntry(LOG_LEVELS.DEBUG, 'TestCtx', 'Con meta', { id: 10 });
    const parsed = JSON.parse(raw);
    assert.deepEqual(parsed.meta, { id: 10 });
  });

  it('escribe DEBUG/INFO en stdout y WARN/ERROR en stderr', () => {
    const stdoutLines = [];
    const stderrLines = [];
    const origOut = process.stdout.write;
    const origErr = process.stderr.write;

    process.stdout.write = (chunk) => {
      stdoutLines.push(String(chunk));
      return true;
    };
    process.stderr.write = (chunk) => {
      stderrLines.push(String(chunk));
      return true;
    };

    try {
      const logger = createLogger();
      logger.debug('dbg');
      logger.info('inf');
      logger.warn('wrn');
      logger.error('err');
    } finally {
      process.stdout.write = origOut;
      process.stderr.write = origErr;
    }

    assert.equal(stdoutLines.length, 2);
    assert.equal(stderrLines.length, 2);
    assert.equal(JSON.parse(stdoutLines[0]).level, 'DEBUG');
    assert.equal(JSON.parse(stdoutLines[1]).level, 'INFO');
    assert.equal(JSON.parse(stderrLines[0]).level, 'WARN');
    assert.equal(JSON.parse(stderrLines[1]).level, 'ERROR');
  });
});
