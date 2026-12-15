import {
  ArgumentsHost,
  BadRequestException,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { AllExceptionsFilter } from './all-exceptions.filter';

describe('AllExceptionsFilter', () => {
  let filter: AllExceptionsFilter;
  let status: jest.Mock;
  let json: jest.Mock;
  let errorSpy: jest.SpyInstance;
  let warnSpy: jest.SpyInstance;

  const host = (url = '/events'): ArgumentsHost =>
    ({
      switchToHttp: () => ({
        getResponse: () => ({ status }),
        getRequest: () => ({ url }),
      }),
    }) as unknown as ArgumentsHost;

  beforeEach(() => {
    jest.restoreAllMocks();
    json = jest.fn();
    status = jest.fn().mockReturnValue({ json });
    filter = new AllExceptionsFilter();
    errorSpy = jest
      .spyOn(Logger.prototype, 'error')
      .mockImplementation(() => undefined);
    warnSpy = jest
      .spyOn(Logger.prototype, 'warn')
      .mockImplementation(() => undefined);
  });

  it('responde un HttpException con mensaje string', () => {
    filter.catch(new BadRequestException('boom'), host());

    expect(status).toHaveBeenCalledWith(HttpStatus.BAD_REQUEST);
    expect(json).toHaveBeenCalledWith(
      expect.objectContaining({
        statusCode: 400,
        message: 'boom',
        path: '/events',
      }),
    );
    const [[body]] = json.mock.calls as [[Record<string, unknown>]];
    expect(typeof body.timestamp).toBe('string');
    expect(new Date(body.timestamp as string).toISOString()).toBe(
      body.timestamp,
    );
  });

  it('conserva un arreglo de mensajes de validación', () => {
    filter.catch(
      new BadRequestException({ message: ['a es requerido', 'b es inválido'] }),
      host(),
    );

    expect(json).toHaveBeenCalledWith(
      expect.objectContaining({
        message: ['a es requerido', 'b es inválido'],
      }),
    );
  });

  it('usa message del cuerpo cuando es un objeto con mensaje string', () => {
    filter.catch(new HttpException({ message: 'custom' }, 409), host());

    expect(status).toHaveBeenCalledWith(409);
    expect(json).toHaveBeenCalledWith(
      expect.objectContaining({ message: 'custom' }),
    );
  });

  it('cae al mensaje del HttpException si el cuerpo no trae message', () => {
    const exception = new HttpException({ error: 'teapot' }, 418);
    filter.catch(exception, host());

    expect(status).toHaveBeenCalledWith(418);
    expect(json).toHaveBeenCalledWith(
      expect.objectContaining({ message: exception.message }),
    );
  });

  it('usa statusCode de un objeto lanzado sin ser HttpException', () => {
    filter.catch({ statusCode: 403 }, host());

    expect(status).toHaveBeenCalledWith(403);
    expect(json).toHaveBeenCalledWith(
      expect.objectContaining({ message: 'Error interno del servidor' }),
    );
  });

  it('usa status de un objeto lanzado sin ser HttpException', () => {
    filter.catch({ status: 422 }, host());

    expect(status).toHaveBeenCalledWith(422);
  });

  it('ignora un status fuera del rango HTTP válido', () => {
    filter.catch({ status: 200 }, host());

    expect(status).toHaveBeenCalledWith(500);
  });

  it('responde 500 para un Error genérico y lo registra como error', () => {
    filter.catch(new Error('explosión'), host('/stats'));

    expect(status).toHaveBeenCalledWith(500);
    expect(json).toHaveBeenCalledWith(
      expect.objectContaining({
        statusCode: 500,
        message: 'Error interno del servidor',
        path: '/stats',
      }),
    );
    expect(errorSpy).toHaveBeenCalled();
  });

  it('propaga el mensaje de un Error con status 4xx y lo registra como warn', () => {
    const exception = Object.assign(new Error('teapot'), { statusCode: 418 });
    filter.catch(exception, host());

    expect(status).toHaveBeenCalledWith(418);
    expect(json).toHaveBeenCalledWith(
      expect.objectContaining({ message: 'teapot' }),
    );
    expect(warnSpy).toHaveBeenCalled();
  });

  it('responde 500 cuando se lanza algo que no es Error', () => {
    filter.catch('fallo raro', host());

    expect(status).toHaveBeenCalledWith(500);
    expect(json).toHaveBeenCalledWith(
      expect.objectContaining({ message: 'Error interno del servidor' }),
    );
  });
});
