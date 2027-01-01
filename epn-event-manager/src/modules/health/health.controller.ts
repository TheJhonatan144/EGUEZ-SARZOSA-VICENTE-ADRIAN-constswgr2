import {
  Controller,
  Get,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';

@Controller('health')
export class HealthController {
  private readonly logger = new Logger(HealthController.name);

  constructor(@InjectDataSource() private readonly dataSource: DataSource) {}

  @Get()
  async check() {
    try {
      await this.dataSource.query('SELECT 1');
      this.logger.debug('GET /health verificado correctamente');
    } catch (error) {
      this.logger.error(
        'Fallo de conectividad con SQLite en GET /health',
        error instanceof Error ? error.stack : String(error),
      );
      throw new ServiceUnavailableException('Base de datos no disponible');
    }
    // Mantenimiento adaptativo: estandarizado a UTC (ISO-8601)
    return { status: 'ok', timestamp: new Date().toISOString() };
  }
}
