import { CreateEventDto } from './dto/create-event.dto';
import { EventsController } from './events.controller';
import { EventsService } from './events.service';

describe('EventsController', () => {
  let controller: EventsController;
  const service = {
    registerEvent: jest.fn(),
    findAll: jest.fn(),
    findBySource: jest.fn(),
    findByEntity: jest.fn(),
  };

  beforeEach(() => {
    jest.clearAllMocks();
    controller = new EventsController(service as unknown as EventsService);
  });

  it('delega registerEvent en el servicio', async () => {
    const dto: CreateEventDto = {
      source: 'crm',
      entity: 'client',
      action: 'CREATE',
      title: 'Evento',
    };
    service.registerEvent.mockResolvedValue({ ok: true });

    await expect(controller.registerEvent(dto)).resolves.toEqual({ ok: true });
    expect(service.registerEvent).toHaveBeenCalledWith(dto);
  });

  describe('findAll', () => {
    it('sin parámetros usa orden ascendente y sin límites', () => {
      void controller.findAll();
      expect(service.findAll).toHaveBeenCalledWith({
        limit: undefined,
        offset: undefined,
        order: 'asc',
      });
    });

    it('parsea limit, offset y order=desc', () => {
      void controller.findAll('10', '5', 'DESC');
      expect(service.findAll).toHaveBeenCalledWith({
        limit: 10,
        offset: 5,
        order: 'desc',
      });
    });

    it('acepta 0 como valor válido', () => {
      void controller.findAll('0', '0');
      expect(service.findAll).toHaveBeenCalledWith({
        limit: 0,
        offset: 0,
        order: 'asc',
      });
    });

    it('ignora valores inválidos o negativos', () => {
      void controller.findAll('-1', 'abc', 'otro');
      expect(service.findAll).toHaveBeenCalledWith({
        limit: undefined,
        offset: undefined,
        order: 'asc',
      });
    });
  });

  it('delega findBySource y findByEntity', () => {
    void controller.findBySource({ source: 'crm' });
    void controller.findByEntity({ entity: 'client' });

    expect(service.findBySource).toHaveBeenCalledWith('crm');
    expect(service.findByEntity).toHaveBeenCalledWith('client');
  });
});
