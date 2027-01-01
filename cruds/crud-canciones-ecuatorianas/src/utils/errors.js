import { HTTP } from '../config/constants.js';

/** Error de negocio con un codigo HTTP asociado. */
export class AppError extends Error {
  constructor(mensaje, status = HTTP.INTERNAL_ERROR) {
    super(mensaje);
    this.name = this.constructor.name;
    this.status = status;
  }
}

export class ValidationError extends AppError {
  constructor(errores) {
    super('datos invalidos', HTTP.BAD_REQUEST);
    this.errores = errores;
  }
}

export class NotFoundError extends AppError {
  constructor(mensaje = 'recurso no encontrado') {
    super(mensaje, HTTP.NOT_FOUND);
  }
}
