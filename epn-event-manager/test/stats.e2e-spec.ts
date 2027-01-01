import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { configureApp } from '../src/app.setup';

jest.setTimeout(30000);

describe('Stats (e2e)', () => {
  let app: INestApplication;

  const http = () =>
    request(app.getHttpServer() as Parameters<typeof request>[0]);

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleRef.createNestApplication(undefined, { bodyParser: false });
    configureApp(app);
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  it('agrega los eventos de las 4 tablas en /stats', async () => {
    for (const action of ['CREATE', 'UPDATE', 'DELETE', 'QUERY']) {
      await http()
        .post('/events')
        .send({
          source: 'stats-src',
          entity: 'stats-ent',
          action,
          title: `Stats ${action}`,
        })
        .expect(201);
    }

    const response = await http().get('/stats').expect(200);
    const body = response.body as {
      create: number;
      update: number;
      delete: number;
      query: number;
      total: number;
      percentages: Record<string, number>;
      bySource: Record<string, number>;
      byEntity: Record<string, number>;
      lastEventAt: string | null;
      generatedInMs: number;
    };

    expect(body.create).toBeGreaterThanOrEqual(1);
    expect(body.update).toBeGreaterThanOrEqual(1);
    expect(body.delete).toBeGreaterThanOrEqual(1);
    expect(body.query).toBeGreaterThanOrEqual(1);
    expect(body.total).toBe(
      body.create + body.update + body.delete + body.query,
    );
    expect(body.bySource['stats-src']).toBeGreaterThanOrEqual(4);
    expect(body.byEntity['stats-ent']).toBeGreaterThanOrEqual(4);
    expect(body.percentages).toBeDefined();
    for (const key of ['create', 'update', 'delete', 'query']) {
      expect(typeof body.percentages[key]).toBe('number');
    }
    expect(typeof body.lastEventAt).toBe('string');
    expect(typeof body.generatedInMs).toBe('number');
  });
});
