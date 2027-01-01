import {
  BadRequestException,
  InternalServerErrorException,
  Logger,
  PayloadTooLargeException,
} from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { TypeOrmModule, getRepositoryToken } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { CreateEventEntity } from '../../database/entities/create-event.entity';
import { DeleteEventEntity } from '../../database/entities/delete-event.entity';
import { QueryEventEntity } from '../../database/entities/query-event.entity';
import { UpdateEventEntity } from '../../database/entities/update-event.entity';
import { CreateEventDto } from './dto/create-event.dto';
import { EventsService } from './events.service';

const ISO = (value: string) => new Date(value).toISOString();

describe('EventsService', () => {
  let moduleRef: TestingModule;
  let service: EventsService;
  let createRepo: Repository<CreateEventEntity>;
  let updateRepo: Repository<UpdateEventEntity>;
  let deleteRepo: Repository<DeleteEventEntity>;
  let queryRepo: Repository<QueryEventEntity>;

  const dto = (overrides: Partial<CreateEventDto> = {}): CreateEventDto => ({
    source: 'crm',
    entity: 'client',
    action: 'CREATE',
    title: 'Evento de prueba',
    payload: { id: 1 },
    ...overrides,
  });

  const seedCreate = (values: Partial<CreateEventEntity> = {}) =>
    createRepo.save(
      createRepo.create({
        source: 'crm',
        entity: 'client',
        action: 'CREATE',
        title: 'Seed',
        payload: '{}',
        recorded_at: ISO('2026-01-01T00:00:00.000Z'),
        ...values,
      }),
    );

  beforeAll(async () => {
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
          dropSchema: true,
        }),
        TypeOrmModule.forFeature([
          CreateEventEntity,
          UpdateEventEntity,
          DeleteEventEntity,
          QueryEventEntity,
        ]),
      ],
      providers: [EventsService],
    }).compile();

    service = moduleRef.get(EventsService);
    createRepo = moduleRef.get<Repository<CreateEventEntity>>(
      getRepositoryToken(CreateEventEntity),
    );
    updateRepo = moduleRef.get<Repository<UpdateEventEntity>>(
      getRepositoryToken(UpdateEventEntity),
    );
    deleteRepo = moduleRef.get<Repository<DeleteEventEntity>>(
      getRepositoryToken(DeleteEventEntity),
    );
    queryRepo = moduleRef.get<Repository<QueryEventEntity>>(
      getRepositoryToken(QueryEventEntity),
    );
  });

  afterAll(async () => {
    await moduleRef.close();
  });

  beforeEach(async () => {
    await createRepo.clear();
    await updateRepo.clear();
    await deleteRepo.clear();
    await queryRepo.clear();
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  describe('registerEvent', () => {
    it('persiste cada acción en su tabla con timestamp ISO', async () => {
      await service.registerEvent(dto({ action: 'CREATE' }));
      await service.registerEvent(dto({ action: 'UPDATE' }));
      await service.registerEvent(dto({ action: 'DELETE' }));
      await service.registerEvent(dto({ action: 'QUERY' }));

      expect(await createRepo.count()).toBe(1);
      expect(await updateRepo.count()).toBe(1);
      expect(await deleteRepo.count()).toBe(1);
      expect(await queryRepo.count()).toBe(1);

      const created = await createRepo.findOneByOrFail({ id: 1 });
      expect(created.recorded_at).toBe(
        new Date(created.recorded_at).toISOString(),
      );
      const updated = await updateRepo.findOneByOrFail({ id: 1 });
      expect(updated.timestamp).toBe(new Date(updated.timestamp).toISOString());
    });

    it('normaliza la acción (trim y mayúsculas)', async () => {
      await service.registerEvent(dto({ action: ' create ' }));
      const created = await createRepo.findOneByOrFail({ action: 'CREATE' });
      expect(created.action).toBe('CREATE');
    });

    it('guarda payload por defecto como {}', async () => {
      const sinPayload: CreateEventDto = {
        source: 'crm',
        entity: 'client',
        action: 'CREATE',
        title: 'Evento de prueba',
      };
      await service.registerEvent(sinPayload);
      const created = await createRepo.findOneByOrFail({
        title: 'Evento de prueba',
      });
      expect(created.payload).toBe('{}');
    });

    it('rechaza una acción inválida', async () => {
      await expect(
        service.registerEvent(dto({ action: 'NOPE' })),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    it('rechaza una acción que no es string', async () => {
      await expect(
        service.registerEvent(dto({ action: undefined as unknown as string })),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    it('rechaza un payload no serializable', async () => {
      const circular: Record<string, unknown> = {};
      circular.self = circular;
      await expect(
        service.registerEvent(dto({ payload: circular })),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    it('rechaza un payload mayor a 50 KB', async () => {
      await expect(
        service.registerEvent(
          dto({ payload: { data: 'x'.repeat(51 * 1024) } }),
        ),
      ).rejects.toBeInstanceOf(PayloadTooLargeException);
    });

    it('traduce un fallo de persistencia (Error) a 500', async () => {
      jest.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
      jest
        .spyOn(createRepo, 'save')
        .mockRejectedValueOnce(new Error('disk full'));

      await expect(service.registerEvent(dto())).rejects.toBeInstanceOf(
        InternalServerErrorException,
      );
    });

    it('traduce un rechazo que no es Error a 500', async () => {
      jest.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
      jest.spyOn(updateRepo, 'save').mockRejectedValueOnce('boom');

      await expect(
        service.registerEvent(dto({ action: 'UPDATE' })),
      ).rejects.toBeInstanceOf(InternalServerErrorException);
    });
  });

  describe('findAll', () => {
    it('devuelve [] sin eventos', async () => {
      await expect(service.findAll()).resolves.toEqual([]);
    });

    it('ordena cronológicamente de forma ascendente por defecto', async () => {
      await seedCreate({
        title: 'segundo',
        recorded_at: ISO('2026-02-01T00:00:00.000Z'),
      });
      await seedCreate({
        title: 'primero',
        recorded_at: ISO('2026-01-01T00:00:00.000Z'),
      });

      const result = (await service.findAll()) as Record<string, unknown>[];
      expect(result.map((event) => event.title)).toEqual([
        'primero',
        'segundo',
      ]);
    });

    it('invierte el orden con order=desc', async () => {
      await seedCreate({
        title: 'primero',
        recorded_at: ISO('2026-01-01T00:00:00.000Z'),
      });
      await seedCreate({
        title: 'segundo',
        recorded_at: ISO('2026-02-01T00:00:00.000Z'),
      });

      const result = (await service.findAll({
        order: 'desc',
      })) as Record<string, unknown>[];
      expect(result.map((event) => event.title)).toEqual([
        'segundo',
        'primero',
      ]);
    });

    it('aplica limit y offset', async () => {
      for (const day of ['01', '02', '03']) {
        await seedCreate({
          title: `d${day}`,
          recorded_at: `2026-01-${day}T00:00:00.000Z`,
        });
      }

      const result = (await service.findAll({
        offset: 1,
        limit: 1,
      })) as Record<string, unknown>[];
      expect(result).toHaveLength(1);
      expect(result[0].title).toBe('d02');
    });

    it('limita a 1000 resultados por defecto', async () => {
      const rows = Array.from({ length: 1005 }, (_, i) =>
        createRepo.create({
          source: 'bulk',
          entity: 'bulk',
          action: 'CREATE',
          title: `bulk-${i}`,
          payload: '{}',
          recorded_at: new Date(2020, 0, 1, 0, 0, i).toISOString(),
        }),
      );
      for (let i = 0; i < rows.length; i += 200) {
        await createRepo.save(rows.slice(i, i + 200));
      }

      await expect(service.findAll()).resolves.toHaveLength(1000);
    });

    it('desempata por tabla y luego por id', async () => {
      const same = ISO('2026-05-05T00:00:00.000Z');
      await seedCreate({ recorded_at: same });
      await seedCreate({ recorded_at: same });
      await updateRepo.save(
        updateRepo.create({
          source: 'crm',
          entity: 'client',
          action: 'UPDATE',
          title: 'update',
          payload: '{}',
          timestamp: same,
        }),
      );

      const result = (await service.findAll()) as Record<string, unknown>[];
      expect(result.map((event) => event._table)).toEqual([
        'create_events',
        'create_events',
        'update_events',
      ]);
      expect(result.slice(0, 2).map((event) => event.id)).toEqual([
        expect.any(Number),
        expect.any(Number),
      ]);
      expect(Number(result[0].id)).toBeLessThan(Number(result[1].id));
    });

    it('marca occurredAt null si la fecha no es interpretable y omite _ts', async () => {
      await seedCreate({ recorded_at: 'no-es-fecha' });

      const result = (await service.findAll()) as Record<string, unknown>[];
      expect(result[0].occurredAt).toBeNull();
      expect(result[0]).not.toHaveProperty('_ts');
      expect(result[0]._table).toBe('create_events');
    });
  });

  describe('findBySource', () => {
    it('filtra por source y recorta espacios', async () => {
      await seedCreate({ source: 'crm' });
      await seedCreate({ source: 'erp' });

      const result = (await service.findBySource('  crm  ')) as Record<
        string,
        unknown
      >[];
      expect(result).toHaveLength(1);
      expect(result[0].source).toBe('crm');
    });

    it('rechaza source vacío', async () => {
      await expect(service.findBySource('   ')).rejects.toBeInstanceOf(
        BadRequestException,
      );
    });

    it('rechaza source que no es string', async () => {
      await expect(
        service.findBySource(undefined as unknown as string),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    it('rechaza source demasiado largo', async () => {
      await expect(
        service.findBySource('a'.repeat(101)),
      ).rejects.toBeInstanceOf(BadRequestException);
    });
  });

  describe('findByEntity', () => {
    it('filtra por entity en todas las tablas', async () => {
      await seedCreate({ entity: 'client' });
      await updateRepo.save(
        updateRepo.create({
          source: 'crm',
          entity: 'invoice',
          action: 'UPDATE',
          title: 'factura',
          payload: '{}',
          timestamp: ISO('2026-01-01T00:00:00.000Z'),
        }),
      );

      const result = (await service.findByEntity('client')) as Record<
        string,
        unknown
      >[];
      expect(result).toHaveLength(1);
      expect(result[0].entity).toBe('client');
    });
  });

  describe('getStats', () => {
    it('devuelve ceros sin eventos', async () => {
      const stats = (await service.getStats()) as Record<string, unknown>;
      expect(stats).toMatchObject({
        create: 0,
        update: 0,
        delete: 0,
        query: 0,
        total: 0,
        percentages: { create: 0, update: 0, delete: 0, query: 0 },
        bySource: {},
        byEntity: {},
        lastEventAt: null,
      });
      expect(typeof stats.generatedInMs).toBe('number');
    });

    it('agrega conteos, porcentajes, rankings y último evento', async () => {
      await seedCreate({
        source: 'crm',
        entity: 'client',
        recorded_at: ISO('2026-01-01T00:00:00.000Z'),
      });
      await seedCreate({
        source: 'crm',
        entity: 'client',
        recorded_at: ISO('2026-01-02T00:00:00.000Z'),
      });
      await updateRepo.save(
        updateRepo.create({
          source: 'crm',
          entity: 'invoice',
          action: 'UPDATE',
          title: 'update',
          payload: '{}',
          timestamp: ISO('2026-01-03T00:00:00.000Z'),
        }),
      );
      await deleteRepo.save(
        deleteRepo.create({
          source: 'erp',
          entity: 'client',
          action: 'DELETE',
          title: 'delete',
          payload: '{}',
          createdAt: ISO('2026-01-04T00:00:00.000Z'),
        }),
      );
      await queryRepo.save(
        queryRepo.create({
          source: 'erp',
          entity: 'invoice',
          action: 'QUERY',
          title: 'query',
          payload: '{}',
          event_date: ISO('2026-01-05T00:00:00.000Z'),
        }),
      );

      const stats = (await service.getStats()) as Record<string, unknown>;
      expect(stats.create).toBe(2);
      expect(stats.update).toBe(1);
      expect(stats.delete).toBe(1);
      expect(stats.query).toBe(1);
      expect(stats.total).toBe(5);
      expect(stats.percentages).toEqual({
        create: 40,
        update: 20,
        delete: 20,
        query: 20,
      });
      expect(stats.bySource).toEqual({ crm: 3, erp: 2 });
      expect(stats.byEntity).toEqual({ client: 3, invoice: 2 });
      expect(stats.lastEventAt).toBe(ISO('2026-01-05T00:00:00.000Z'));
    });
  });
});
