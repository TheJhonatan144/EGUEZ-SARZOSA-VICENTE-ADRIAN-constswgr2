import { EventsService } from '../events/events.service';
import { StatsController } from './stats.controller';

describe('StatsController', () => {
  const service = { getStats: jest.fn() };
  let controller: StatsController;

  beforeEach(() => {
    jest.clearAllMocks();
    controller = new StatsController(service as unknown as EventsService);
  });

  it('delega getStats en el servicio', async () => {
    const stats = { total: 3, percentages: {} };
    service.getStats.mockResolvedValue(stats);

    await expect(controller.getStats()).resolves.toBe(stats);
    expect(service.getStats).toHaveBeenCalledTimes(1);
  });
});
