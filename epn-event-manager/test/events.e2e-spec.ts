import { BadRequestException, INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { DataSource } from 'typeorm';
import { AppModule } from '../src/app.module';
import { configureApp } from '../src/app.setup';
import { EventsService } from '../src/modules/events/events.service';
import { CreateEventEntity } from '../src/database/entities/create-event.entity';

jest.setTimeout(30000);

describe('Events preventivo (e2e)', () => {
  let app: INestApplication;
  let dataSource: DataSource;

  const http = () =>
    request(app.getHttpServer() as Parameters<typeof request>[0]);

  const validEvent = (overrides: Record<string, unknown> = {}) => ({
    source: 'crm',
    entity: 'client',
    action: 'CREATE',
    title: 'Cliente creado',
    payload: { id: 1 },
    ...overrides,
  });

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleRef.createNestApplication(undefined, { bodyParser: false });
    configureApp(app);
    await app.init();

    dataSource = app.get(DataSource);
  });

  afterAll(async () => {
    await app.close();
  });

  describe('POST /events - validación de entrada', () => {
    it('rechaza campos faltantes con 400', async () => {
      await http().post('/events').send({}).expect(400);
    });

    it('rechaza source demasiado largo con 400', async () => {
      await http()
        .post('/events')
        .send(validEvent({ source: 'a'.repeat(101) }))
        .expect(400);
    });

    it('rechaza title demasiado largo con 400', async () => {
      await http()
        .post('/events')
        .send(validEvent({ title: 't'.repeat(201) }))
        .expect(400);
    });

    it('rechaza action inválida con 400', async () => {
      await http()
        .post('/events')
        .send(validEvent({ action: 'NOPE' }))
        .expect(400);
    });

    it('rechaza propiedades no declaradas con 400', async () => {
      await http()
        .post('/events')
        .send(validEvent({ extra: true }))
        .expect(400);
    });

    it('rechaza payload mayor a 50 KB con 413', async () => {
      await http()
        .post('/events')
        .send(validEvent({ payload: { data: 'x'.repeat(60 * 1024) } }))
        .expect(413);
    });

    it('rechaza payload no serializable con 400', async () => {
      const service = app.get(EventsService);
      const circular: Record<string, unknown> = {};
      circular.self = circular;

      await expect(
        service.registerEvent({
          source: 'crm',
          entity: 'client',
          action: 'CREATE',
          title: 'Circular',
          payload: circular,
        }),
      ).rejects.toBeInstanceOf(BadRequestException);
    });
  });

  describe('POST /events - acciones válidas', () => {
    it.each(['CREATE', 'UPDATE', 'DELETE', 'QUERY'])(
      'acepta action %s',
      async (action) => {
        await http()
          .post('/events')
          .send(validEvent({ action, title: `Evento ${action}` }))
          .expect(201)
          .expect({ ok: true });
      },
    );

    it('normaliza action a mayúsculas', async () => {
      await http()
        .post('/events')
        .send(validEvent({ action: 'create', title: 'Minúsculas' }))
        .expect(201)
        .expect({ ok: true });
    });
  });

  describe('GET /health', () => {
    it('responde 200 con la base de datos disponible', async () => {
      const response = await http().get('/health').expect(200);
      const body = response.body as { status?: unknown; timestamp?: unknown };
      expect(body.status).toBe('ok');
      expect(typeof body.timestamp).toBe('string');
    });

    it('responde 503 si la consulta a la base de datos falla', async () => {
      const spy = jest
        .spyOn(dataSource, 'query')
        .mockRejectedValueOnce(new Error('db down'));

      await http().get('/health').expect(503);

      spy.mockRestore();
    });
  });

  describe('GET /events', () => {
    it('devuelve los eventos ordenados por fecha ISO y limitados a 1000', async () => {
      const repo = dataSource.getRepository(CreateEventEntity);
      const rows = Array.from({ length: 1001 }, (_, i) =>
        repo.create({
          source: 'bulk',
          entity: 'bulk',
          action: 'CREATE',
          title: `Bulk ${i}`,
          payload: '{}',
          recorded_at: new Date(Date.UTC(2020, 0, 1, 0, 0, i)).toISOString(),
        }),
      );
      await repo.save(rows, { chunk: 500 });

      const response = await http().get('/events').expect(200);

      const body = response.body as Record<string, string>[];
      expect(body.length).toBeLessThanOrEqual(1000);

      const dates = body.map(
        (event) =>
          event.recorded_at ??
          event.timestamp ??
          event.createdAt ??
          event.event_date ??
          '',
      );
      expect(dates).toEqual([...dates].sort((a, b) => a.localeCompare(b)));
    });

    it('respeta limit y offset', async () => {
      const all = await http().get('/events').expect(200);
      const page = await http().get('/events?limit=5&offset=2').expect(200);

      expect(page.body).toEqual((all.body as unknown[]).slice(2, 7));
    });

    it('devuelve en orden descendente con order=desc', async () => {
      const response = await http().get('/events?order=desc').expect(200);
      const body = response.body as Record<string, string>[];
      const dates = body.map(
        (event) =>
          event.recorded_at ??
          event.timestamp ??
          event.createdAt ??
          event.event_date ??
          '',
      );

      expect(dates).toEqual([...dates].sort((a, b) => b.localeCompare(a)));
    });
  });

  describe('GET /events/source/:source y /events/entity/:entity', () => {
    it('rechaza source vacío con 400', async () => {
      await http().get('/events/source/%20%20').expect(400);
    });

    it('rechaza entity mayor a 100 caracteres con 400', async () => {
      await http()
        .get(`/events/entity/${'a'.repeat(101)}`)
        .expect(400);
    });

    it('acepta parámetros válidos', async () => {
      await http().get('/events/source/crm').expect(200);
      await http().get('/events/entity/client').expect(200);
    });

    it('filtra por source', async () => {
      const response = await http().get('/events/source/crm').expect(200);
      const body = response.body as Record<string, unknown>[];

      expect(body.length).toBeGreaterThan(0);
      expect(body.every((event) => event.source === 'crm')).toBe(true);
    });
  });
});
