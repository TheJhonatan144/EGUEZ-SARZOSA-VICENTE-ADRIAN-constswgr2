import { Test, TestingModule } from '@nestjs/testing';
import { TypeOrmModule } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { CreateEventEntity } from '../../database/entities/create-event.entity';
import { UpdateEventEntity } from '../../database/entities/update-event.entity';
import { DeleteEventEntity } from '../../database/entities/delete-event.entity';
import { QueryEventEntity } from '../../database/entities/query-event.entity';
import { EventsModule } from '../events/events.module';
import { EventsService } from '../events/events.service';
import { StatsController } from './stats.controller';
import { StatsModule } from './stats.module';

const base = (source: string, entity: string, action: string) => ({
  source,
  entity,
  action,
  title: `Evento ${action}`,
  payload: '{}',
});

describe('Stats y orden cronologico (#6)', () => {
  let moduleRef: TestingModule;
  let controller: StatsController;
  let events: EventsService;
  let db: DataSource;

  beforeEach(async () => {
    moduleRef = await Test.createTestingModule({
      imports: [
        TypeOrmModule.forRoot({
          type: 'better-sqlite3',
          database: ':memory:',
          entities: [
            CreateEventEntity,
            UpdateEventEntity,
            DeleteEventEntity,
            QueryEventEntity,
          ],
          synchronize: true,
        }),
        EventsModule,
        StatsModule,
      ],
    }).compile();
    controller = moduleRef.get(StatsController);
    events = moduleRef.get(EventsService);
    db = moduleRef.get(DataSource);
  });

  afterEach(() => moduleRef.close());

  const seed = async () => {
    await db.getRepository(CreateEventEntity).save([
      {
        ...base('canciones', 'cancion', 'CREATE'),
        // formato local antiguo: como texto quedaria despues de "2026-..."
        recorded_at: '5/5/2026, 2:21:04 p. m.',
      },
      {
        ...base('postres', 'postre', 'CREATE'),
        recorded_at: '2026-11-27T10:00:00.000Z',
      },
    ]);
    await db.getRepository(DeleteEventEntity).save({
      ...base('canciones', 'cancion', 'DELETE'),
      createdAt: '2026-11-26T10:00:00.000Z',
    });
    await db.getRepository(QueryEventEntity).save({
      ...base('canciones', 'cancion', 'QUERY'),
      event_date: '2026-11-28T10:00:00.000Z',
    });
  };

  it('incluye query_events en el total y en los porcentajes', async () => {
    await seed();

    await expect(controller.getStats()).resolves.toMatchObject({
      create: 2,
      update: 0,
      delete: 1,
      query: 1,
      total: 4,
      percentages: { create: 50, update: 0, delete: 25, query: 25 },
    });
  });

  it('agrupa por sistema y entidad sumando las 4 tablas', async () => {
    await seed();

    const stats = await controller.getStats();

    expect(Object.entries(stats.bySource)).toEqual([
      ['canciones', 3],
      ['postres', 1],
    ]);
    expect(stats.byEntity).toEqual({ cancion: 3, postre: 1 });
  });

  it('calcula lastEventAt por fecha real aunque haya formatos mezclados', async () => {
    await seed();

    const stats = await controller.getStats();

    expect(stats.lastEventAt).toBe('2026-11-28T10:00:00.000Z');
  });

  it('responde en cero cuando no hay eventos', async () => {
    await expect(controller.getStats()).resolves.toMatchObject({
      total: 0,
      percentages: { create: 0, update: 0, delete: 0, query: 0 },
      bySource: {},
      byEntity: {},
      lastEventAt: null,
    });
  });

  it('GET /events ordena cronologicamente entre tablas y formatos', async () => {
    await seed();

    const list = (await events.findAll()) as { action: string }[];

    expect(list.map((e) => e.action)).toEqual([
      'CREATE',
      'DELETE',
      'CREATE',
      'QUERY',
    ]);
  });
});
