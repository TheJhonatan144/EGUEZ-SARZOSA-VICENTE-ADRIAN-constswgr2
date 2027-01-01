import { StructuredLoggerService } from './structured-logger.service';

describe('StructuredLoggerService (#4)', () => {
  let logger: StructuredLoggerService;

  beforeEach(() => {
    logger = new StructuredLoggerService();
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('formatea entradas JSON estructuradas con timestamp UTC y nivel', () => {
    const raw = logger.formatEntry(
      'INFO',
      'Evento registrado',
      'EventsService',
    );
    const parsed = JSON.parse(raw) as {
      timestamp: string;
      level: string;
      context: string;
      message: string;
    };

    expect(parsed.level).toBe('INFO');
    expect(parsed.context).toBe('EventsService');
    expect(parsed.message).toBe('Evento registrado');
    expect(parsed.timestamp).toMatch(/^\d{4}-\d{2}-\d{2}T/);
  });

  it('emite INFO y DEBUG en stdout y WARN y ERROR en stderr', () => {
    const outSpy = jest
      .spyOn(process.stdout, 'write')
      .mockImplementation(() => true);
    const errSpy = jest
      .spyOn(process.stderr, 'write')
      .mockImplementation(() => true);

    logger.log('Inicio', 'Bootstrap');
    logger.debug('Detalle payload', 'EventsController');
    logger.warn('Accion invalida', 'EventsService');
    logger.error('Fallo BD', 'Error: sqlite', 'HealthController');

    expect(outSpy).toHaveBeenCalledTimes(2);
    expect(errSpy).toHaveBeenCalledTimes(2);

    const warnLine = JSON.parse(String(errSpy.mock.calls[0][0])) as {
      level: string;
    };
    const errorLine = JSON.parse(String(errSpy.mock.calls[1][0])) as {
      level: string;
      trace?: string;
    };
    expect(warnLine.level).toBe('WARN');
    expect(errorLine.level).toBe('ERROR');
    expect(errorLine.trace).toBe('Error: sqlite');
  });
});
