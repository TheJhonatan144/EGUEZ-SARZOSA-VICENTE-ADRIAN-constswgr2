import { Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { configureApp } from './app.setup';
import { StructuredLoggerService } from './common/logger/structured-logger.service';

async function bootstrap() {
  const app = await NestFactory.create(AppModule, {
    bodyParser: false,
    bufferLogs: true,
  });
  app.useLogger(new StructuredLoggerService());
  // Mantenimiento adaptativo: habilitar CORS para clientes web externos
  app.enableCors();
  // Mantenimiento preventivo: configuracion global de validacion, limites y excepciones
  configureApp(app);

  const port = process.env.PORT ?? 3000;
  await app.listen(port);
  new Logger('Bootstrap').log(
    `EPN Event Manager iniciado en el puerto ${port}`,
  );
}
void bootstrap();
