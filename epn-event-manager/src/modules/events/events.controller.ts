import {
  Body,
  Controller,
  Get,
  Logger,
  Param,
  Post,
  Query,
} from '@nestjs/common';
import { EventsService } from './events.service';
import { CreateEventDto } from './dto/create-event.dto';
import { EntityParamDto, SourceParamDto } from './dto/event-param.dto';

/** Convierte un query param a entero >= 0; si no es valido se ignora. */
function toNonNegativeInt(value?: string): number | undefined {
  if (value === undefined) return undefined;
  const n = Number.parseInt(value, 10);
  return Number.isFinite(n) && n >= 0 ? n : undefined;
}

@Controller('events')
export class EventsController {
  private readonly logger = new Logger(EventsController.name);

  constructor(private readonly eventsService: EventsService) {}

  @Post()
  registerEvent(@Body() dto: CreateEventDto) {
    this.logger.log(
      `POST /events recibido (source=${dto.source}, entity=${dto.entity}, action=${dto.action})`,
    );
    return this.eventsService.registerEvent(dto);
  }

  // MANTENIMIENTO PERFECTIVO: paginacion y orden opcionales.
  // Sin parametros se comporta igual que antes (devuelve todo, ascendente).
  // Ej: GET /events?limit=10&offset=0&order=desc
  @Get()
  findAll(
    @Query('limit') limit?: string,
    @Query('offset') offset?: string,
    @Query('order') order?: string,
  ) {
    const parsedLimit = toNonNegativeInt(limit);
    const parsedOffset = toNonNegativeInt(offset);
    const parsedOrder = order?.toLowerCase() === 'desc' ? 'desc' : 'asc';
    this.logger.debug(
      `GET /events filtros: limit=${parsedLimit ?? 'default'}, offset=${parsedOffset ?? 0}, order=${parsedOrder}`,
    );
    return this.eventsService.findAll({
      limit: parsedLimit,
      offset: parsedOffset,
      order: parsedOrder,
    });
  }

  @Get('source/:source')
  findBySource(@Param() params: SourceParamDto) {
    this.logger.debug(`GET /events/source/${params.source}`);
    return this.eventsService.findBySource(params.source);
  }

  @Get('entity/:entity')
  findByEntity(@Param() params: EntityParamDto) {
    this.logger.debug(`GET /events/entity/${params.entity}`);
    return this.eventsService.findByEntity(params.entity);
  }
}
