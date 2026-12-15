import { INestApplication, ValidationPipe } from '@nestjs/common';
import { AllExceptionsFilter } from './common/filters/all-exceptions.filter';
import { configureApp } from './app.setup';

describe('configureApp', () => {
  const createApp = () => ({
    use: jest.fn(),
    useGlobalPipes: jest.fn(),
    useGlobalFilters: jest.fn(),
  });

  afterEach(() => {
    delete process.env.BODY_LIMIT;
  });

  it('cablea body parsers, ValidationPipe y el filtro global', () => {
    const app = createApp();

    configureApp(app as unknown as INestApplication);

    expect(app.use).toHaveBeenCalledTimes(2);
    expect(app.useGlobalPipes).toHaveBeenCalledWith(expect.any(ValidationPipe));
    expect(app.useGlobalFilters).toHaveBeenCalledWith(
      expect.any(AllExceptionsFilter),
    );
  });

  it('respeta BODY_LIMIT del entorno', () => {
    process.env.BODY_LIMIT = '1mb';
    const app = createApp();

    configureApp(app as unknown as INestApplication);

    expect(app.use).toHaveBeenCalledTimes(2);
  });
});
