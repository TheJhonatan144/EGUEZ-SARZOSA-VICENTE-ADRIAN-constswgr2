import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  // Mantenimiento adaptativo: habilitar CORS para clientes web externos
  app.enableCors();
  await app.listen(process.env.PORT ?? 3000);
}
void bootstrap();
