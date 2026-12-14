const test = require('node:test');
const assert = require('node:assert/strict');
const { createLogger, formatEntry } = require('../src/utils/logger');

test('formatEntry formats structured JSON with ISO timestamp', () => {
  const entry = JSON.parse(formatEntry('INFO', 'Ctx', 'hola', { id: 1 }));
  assert.equal(entry.level, 'INFO');
  assert.equal(entry.context, 'Ctx');
  assert.equal(entry.message, 'hola');
  assert.deepEqual(entry.meta, { id: 1 });
  assert.ok(!Number.isNaN(Date.parse(entry.timestamp)));
});

test('createLogger respects LOG_LEVEL threshold', () => {
  const prev = process.env.LOG_LEVEL;
  process.env.LOG_LEVEL = 'WARN';

  const originalInfo = console.info;
  const originalWarn = console.warn;
  const originalError = console.error;
  const originalDebug = console.debug;
  const calls = [];

  console.debug = () => calls.push('DEBUG');
  console.info = () => calls.push('INFO');
  console.warn = () => calls.push('WARN');
  console.error = () => calls.push('ERROR');

  try {
    const logger = createLogger('Test');
    logger.debug('hidden');
    logger.info('hidden');
    logger.warn('visible');
    logger.error('visible');
    assert.deepEqual(calls, ['WARN', 'ERROR']);
  } finally {
    console.debug = originalDebug;
    console.info = originalInfo;
    console.warn = originalWarn;
    console.error = originalError;
    process.env.LOG_LEVEL = prev;
  }
});
