import { Body, Controller, Get, Param, Post } from '@nestjs/common';
import { EventsService } from './events.service';
import { CreateEventDto } from './dto/create-event.dto';
import { EntityParamDto, SourceParamDto } from './dto/event-param.dto';

@Controller('events')
export class EventsController {
  constructor(private readonly eventsService: EventsService) {}

  @Post()
  registerEvent(@Body() dto: CreateEventDto) {
    return this.eventsService.registerEvent(dto);
  }

  @Get()
  findAll() {
    return this.eventsService.findAll();
  }

  @Get('source/:source')
  findBySource(@Param() params: SourceParamDto) {
    return this.eventsService.findBySource(params.source);
  }

  @Get('entity/:entity')
  findByEntity(@Param() params: EntityParamDto) {
    return this.eventsService.findByEntity(params.entity);
  }
}
