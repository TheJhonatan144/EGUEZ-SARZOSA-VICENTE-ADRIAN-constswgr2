import {
  BadRequestException,
  InternalServerErrorException,
  PayloadTooLargeException,
} from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { EventsService } from './events.service';
import { CreateEventEntity } from '../../database/entities/create-event.entity';
import { UpdateEventEntity } from '../../database/entities/update-event.entity';
import { DeleteEventEntity } from '../../database/entities/delete-event.entity';
import { QueryEventEntity } from '../../database/entities/query-event.entity';
import { CreateEventDto } from './dto/create-event.dto';

function createMockRepo() {
  const qb = {
    select: jest.fn().mockReturnThis(),
    addSelect: jest.fn().mockReturnThis(),
    groupBy: jest.fn().mockReturnThis(),
    getRawMany: jest.fn().mockResolvedValue([]),
  };
  return {
    create: jest.fn((data: object) => ({ ...data })),
    save: jest.fn().mockResolvedValue({ id: 1 }),
    findBy: jest.fn().mockResolvedValue([]),
    count: jest.fn().mockResolvedValue(0),
    createQueryBuilder: jest.fn(() => qb),
    _qb: qb,
  };
}

describe('EventsService', () => {
  let service: EventsService;
  let createRepo: ReturnType<typeof createMockRepo>;
  let updateRepo: ReturnType<typeof createMockRepo>;
  let deleteRepo: ReturnType<typeof createMockRepo>;
  let queryRepo: ReturnType<typeof createMockRepo>;

  beforeEach(async () => {
    createRepo = createMockRepo();
    updateRepo = createMockRepo();
    deleteRepo = createMockRepo();
    queryRepo = createMockRepo();

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        EventsService,
        {
          provide: getRepositoryToken(CreateEventEntity),
          useValue: createRepo,
        },
        {
          provide: getRepositoryToken(UpdateEventEntity),
          useValue: updateRepo,
        },
        {
          provide: getRepositoryToken(DeleteEventEntity),
          useValue: deleteRepo,
        },
        { provide: getRepositoryToken(QueryEventEntity), useValue: queryRepo },
      ],
    }).compile();

    service = module.get<EventsService>(EventsService);
  });

  const baseDto = (action: string): CreateEventDto => ({
    source: 'polimovie',
    entity: 'movie',
    action,
    title: 'Evento de prueba',
    description: 'Detalle',
    payload: { id: 1 },
  });

  it('registers CREATE, UPDATE, DELETE and QUERY events in their repositories', async () => {
    await expect(service.registerEvent(baseDto('create'))).resolves.toEqual({
      ok: true,
    });
    expect(createRepo.save).toHaveBeenCalledTimes(1);

    await expect(service.registerEvent(baseDto('UPDATE'))).resolves.toEqual({
      ok: true,
    });
    expect(updateRepo.save).toHaveBeenCalledTimes(1);

    await expect(service.registerEvent(baseDto('DELETE'))).resolves.toEqual({
      ok: true,
    });
    expect(deleteRepo.save).toHaveBeenCalledTimes(1);

    await expect(service.registerEvent(baseDto('query'))).resolves.toEqual({
      ok: true,
    });
    expect(queryRepo.save).toHaveBeenCalledTimes(1);
  });

  it('rejects unknown action with BadRequestException', async () => {
    await expect(service.registerEvent(baseDto('DROP'))).rejects.toThrow(
      BadRequestException,
    );
  });

  it('rejects non-serializable or oversized payloads', async () => {
    const circular: Record<string, unknown> = {};
    circular.self = circular;

    await expect(
      service.registerEvent({ ...baseDto('CREATE'), payload: circular }),
    ).rejects.toThrow(BadRequestException);

    const huge = { text: 'a'.repeat(55 * 1024) };
    await expect(
      service.registerEvent({ ...baseDto('CREATE'), payload: huge }),
    ).rejects.toThrow(PayloadTooLargeException);
  });

  it('wraps persistence failures in InternalServerErrorException', async () => {
    createRepo.save.mockRejectedValueOnce(new Error('SQLITE_BUSY'));
    await expect(service.registerEvent(baseDto('CREATE'))).rejects.toThrow(
      InternalServerErrorException,
    );
  });

  it('merges, sorts chronologically, and paginates events in findAll', async () => {
    createRepo.findBy.mockResolvedValueOnce([
      { id: 1, recorded_at: '2026-12-01T10:00:00.000Z', source: 'a' },
    ]);
    updateRepo.findBy.mockResolvedValueOnce([
      { id: 2, timestamp: '2026-12-01T12:00:00.000Z', source: 'b' },
    ]);

    const asc = await service.findAll();
    expect(asc).toHaveLength(2);
    expect((asc[0] as { _table: string })._table).toBe('create_events');

    createRepo.findBy.mockResolvedValueOnce([
      { id: 1, recorded_at: '2026-12-01T10:00:00.000Z', source: 'a' },
    ]);
    updateRepo.findBy.mockResolvedValueOnce([
      { id: 2, timestamp: '2026-12-01T12:00:00.000Z', source: 'b' },
    ]);

    const desc = await service.findAll({ order: 'desc', limit: 1, offset: 0 });
    expect(desc).toHaveLength(1);
    expect((desc[0] as { _table: string })._table).toBe('update_events');
  });

  it('sanitizes source and entity params and rejects invalid values', async () => {
    await expect(service.findBySource('   ')).rejects.toThrow(
      BadRequestException,
    );
    await expect(service.findByEntity('x'.repeat(101))).rejects.toThrow(
      BadRequestException,
    );

    await service.findBySource(' polimovie ');
    expect(createRepo.findBy).toHaveBeenCalledWith({ source: 'polimovie' });

    await service.findByEntity(' movie ');
    expect(createRepo.findBy).toHaveBeenCalledWith({ entity: 'movie' });
  });

  it('computes stats including query_events and percentages', async () => {
    createRepo.count.mockResolvedValueOnce(2);
    updateRepo.count.mockResolvedValueOnce(1);
    deleteRepo.count.mockResolvedValueOnce(1);
    queryRepo.count.mockResolvedValueOnce(4);
    createRepo._qb.getRawMany.mockResolvedValueOnce([
      { key: 'polimovie', count: '2' },
    ]);

    const stats = (await service.getStats()) as Record<string, unknown>;
    expect(stats.total).toBe(8);
    expect(stats.query).toBe(4);
    expect((stats.percentages as Record<string, number>).query).toBe(50);
  });
});
