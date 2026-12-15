import { BadRequestException, Logger, ValidationPipe } from '@nestjs/common';
import { Repository } from 'typeorm';
import { CreateEventEntity } from '../../database/entities/create-event.entity';
import { DeleteEventEntity } from '../../database/entities/delete-event.entity';
import { QueryEventEntity } from '../../database/entities/query-event.entity';
import { UpdateEventEntity } from '../../database/entities/update-event.entity';
import { CreateEventDto } from './dto/create-event.dto';
import { EventsService } from './events.service';

type RepoMock<T extends object> = {
  create: jest.Mock<T, [Partial<T>]>;
  save: jest.Mock<Promise<T>, [T]>;
};

function createRepoMock<T extends object>(): RepoMock<T> {
  return {
    create: jest.fn((data: Partial<T>) => ({ ...data }) as T),
    save: jest.fn((entity: T) => Promise.resolve(entity)),
  };
}

describe('EventsService & CreateEventDto Validation (#5)', () => {
  let service: EventsService;
  let deleteRepo: RepoMock<DeleteEventEntity>;

  beforeEach(() => {
    const createRepo = createRepoMock<CreateEventEntity>();
    const updateRepo = createRepoMock<UpdateEventEntity>();
    deleteRepo = createRepoMock<DeleteEventEntity>();
    const queryRepo = createRepoMock<QueryEventEntity>();

    service = new EventsService(
      createRepo as unknown as Repository<CreateEventEntity>,
      updateRepo as unknown as Repository<UpdateEventEntity>,
      deleteRepo as unknown as Repository<DeleteEventEntity>,
      queryRepo as unknown as Repository<QueryEventEntity>,
    );
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('persiste evento DELETE incluyendo description en delete_events', async () => {
    const dto: CreateEventDto = {
      source: 'crud-postres',
      entity: 'postre',
      action: 'DELETE',
      title: 'Postre eliminado',
      description: 'Se retiro Tiramisu del catalogo',
      payload: { id: 4 },
    };

    const result = await service.registerEvent(dto);

    expect(result).toEqual({ ok: true });
    expect(deleteRepo.create).toHaveBeenCalledWith(
      expect.objectContaining({
        source: 'crud-postres',
        entity: 'postre',
        action: 'DELETE',
        title: 'Postre eliminado',
        description: 'Se retiro Tiramisu del catalogo',
      }),
    );
    expect(deleteRepo.save).toHaveBeenCalledTimes(1);
  });

  it('lanza BadRequestException y registra WARN ante accion invalida', async () => {
    const warnSpy = jest
      .spyOn(Logger.prototype, 'warn')
      .mockImplementation(() => undefined);

    const dto = {
      source: 'crud-postres',
      entity: 'postre',
      action: 'TRUNCATE',
      title: 'Accion no permitida',
    } as CreateEventDto;

    await expect(service.registerEvent(dto)).rejects.toThrow(
      BadRequestException,
    );
    expect(warnSpy).toHaveBeenCalledWith(
      expect.stringContaining('TRUNCATE'),
    );
  });

  it('valida CreateEventDto con ValidationPipe estricto', async () => {
    const pipe = new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    });

    const validResult = (await pipe.transform(
      {
        source: 'crud-postres',
        entity: 'postre',
        action: ' delete ',
        title: 'Postre eliminado',
        description: 'Detalle',
      },
      { type: 'body', metatype: CreateEventDto },
    )) as CreateEventDto;

    expect(validResult.action).toBe('DELETE');

    await expect(
      pipe.transform(
        {
          source: 'crud-postres',
          entity: 'postre',
          action: 'INVALID',
          title: 'Invalido',
        },
        { type: 'body', metatype: CreateEventDto },
      ),
    ).rejects.toThrow(BadRequestException);
  });
});
