import { Controller, Get } from '@nestjs/common';

@Controller('health')
export class HealthController {
  @Get()
  check() {
    // Mantenimiento adaptativo: estandarizado a UTC (ISO-8601)
    return { status: 'ok', timestamp: new Date().toISOString() };
  }
}
