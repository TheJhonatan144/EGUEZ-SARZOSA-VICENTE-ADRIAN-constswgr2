import {
  BadRequestException,
  Injectable,
  InternalServerErrorException,
  Logger,
  PayloadTooLargeException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { CreateEventDto } from './dto/create-event.dto';
import { CreateEventEntity } from '../../database/entities/create-event.entity';
import { UpdateEventEntity } from '../../database/entities/update-event.entity';
import { DeleteEventEntity } from '../../database/entities/delete-event.entity';
import { QueryEventEntity } from '../../database/entities/query-event.entity';

const ALLOWED_ACTIONS = new Set(['CREATE', 'UPDATE', 'DELETE', 'QUERY']);
const MAX_PARAM_LENGTH = 100;
const MAX_PAYLOAD_BYTES = 50 * 1024;
const MAX_RESULTS = 1000;

@Injectable()
export class EventsService {
  private readonly logger = new Logger(EventsService.name);

  constructor(
    @InjectRepository(CreateEventEntity)
    private readonly createRepo: Repository<CreateEventEntity>,
    @InjectRepository(UpdateEventEntity)
    private readonly updateRepo: Repository<UpdateEventEntity>,
    @InjectRepository(DeleteEventEntity)
    private readonly deleteRepo: Repository<DeleteEventEntity>,
    @InjectRepository(QueryEventEntity)
    private readonly queryRepo: Repository<QueryEventEntity>,
  ) {}

  async registerEvent(dto: CreateEventDto): Promise<{ ok: boolean }> {
    const action =
      typeof dto.action === 'string' ? dto.action.trim().toUpperCase() : '';
    if (!ALLOWED_ACTIONS.has(action)) {
      throw new BadRequestException(
        `action inválida: debe ser una de ${[...ALLOWED_ACTIONS].join(', ')}`,
      );
    }

    let payloadStr: string;
    try {
      payloadStr = JSON.stringify(dto.payload ?? {});
    } catch {
      throw new BadRequestException('payload inválido: no es serializable');
    }
    if (typeof payloadStr !== 'string') {
      throw new BadRequestException('payload inválido: no es serializable');
    }
    if (Buffer.byteLength(payloadStr, 'utf8') > MAX_PAYLOAD_BYTES) {
      throw new PayloadTooLargeException('payload excede el límite de 50 KB');
    }

    // Fecha en UTC e ISO 8601 para que sea comparable lexicográficamente
    const isoDate = new Date().toISOString();

    if (action === 'CREATE') {
      const ev = this.createRepo.create({
        source: dto.source,
        entity: dto.entity,
        action,
        title: dto.title,
        description: dto.description,
        payload: payloadStr,
        recorded_at: isoDate,
      });
      await this.save(() => this.createRepo.save(ev));
      return { ok: true };
    }

    if (action === 'UPDATE') {
      const ev = this.updateRepo.create({
        source: dto.source,
        entity: dto.entity,
        action,
        title: dto.title,
        description: dto.description,
        payload: payloadStr,
        timestamp: isoDate,
      });
      await this.save(() => this.updateRepo.save(ev));
      return { ok: true };
    }

    if (action === 'DELETE') {
      // BUG INTENCIONAL (correctivo): se construye el objeto pero se devuelve
      // exito antes de persistirlo. El save nunca se ejecuta.
      this.deleteRepo.create({
        source: dto.source,
        entity: dto.entity,
        action,
        title: dto.title,
        payload: payloadStr,
        createdAt: isoDate,
      });
      return { ok: true };
    }

    // QUERY
    const ev = this.queryRepo.create({
      source: dto.source,
      entity: dto.entity,
      action,
      title: dto.title,
      description: dto.description,
      payload: payloadStr,
      event_date: isoDate,
    });
    await this.save(() => this.queryRepo.save(ev));
    return { ok: true };
  }

  async findAll(): Promise<object[]> {
    // Incidencia perfectiva: agrega 4 tablas en memoria sin orden garantizado
    const creates = await this.createRepo.find({ take: MAX_RESULTS });
    const updates = await this.updateRepo.find({ take: MAX_RESULTS });
    const deletes = await this.deleteRepo.find({ take: MAX_RESULTS });
    const queries = await this.queryRepo.find({ take: MAX_RESULTS });

    // Ordena por fecha ISO (UTC), ahora comparable
    const merged = [
      ...creates.map((e) => ({ ...e, _table: 'create_events' })),
      ...updates.map((e) => ({ ...e, _table: 'update_events' })),
      ...deletes.map((e) => ({ ...e, _table: 'delete_events' })),
      ...queries.map((e) => ({ ...e, _table: 'query_events' })),
    ];

    merged.sort((a, b) => {
      const ra = a as unknown as Record<string, string>;
      const rb = b as unknown as Record<string, string>;
      const ta =
        ra.recorded_at ?? ra.timestamp ?? ra.createdAt ?? ra.event_date ?? '';
      const tb =
        rb.recorded_at ?? rb.timestamp ?? rb.createdAt ?? rb.event_date ?? '';
      return ta.localeCompare(tb);
    });

    return merged.slice(0, MAX_RESULTS);
  }

  async findBySource(source: string): Promise<object[]> {
    const value = this.sanitizeParam(source, 'source');
    const creates = await this.createRepo.find({
      where: { source: value },
      take: MAX_RESULTS,
    });
    const updates = await this.updateRepo.find({
      where: { source: value },
      take: MAX_RESULTS,
    });
    const deletes = await this.deleteRepo.find({
      where: { source: value },
      take: MAX_RESULTS,
    });
    const queries = await this.queryRepo.find({
      where: { source: value },
      take: MAX_RESULTS,
    });
    return [...creates, ...updates, ...deletes, ...queries].slice(
      0,
      MAX_RESULTS,
    );
  }

  async findByEntity(entity: string): Promise<object[]> {
    const value = this.sanitizeParam(entity, 'entity');
    const creates = await this.createRepo.find({
      where: { entity: value },
      take: MAX_RESULTS,
    });
    const updates = await this.updateRepo.find({
      where: { entity: value },
      take: MAX_RESULTS,
    });
    const deletes = await this.deleteRepo.find({
      where: { entity: value },
      take: MAX_RESULTS,
    });
    const queries = await this.queryRepo.find({
      where: { entity: value },
      take: MAX_RESULTS,
    });
    return [...creates, ...updates, ...deletes, ...queries].slice(
      0,
      MAX_RESULTS,
    );
  }

  async getStats(): Promise<object> {
    const createCount = await this.createRepo.count();
    const updateCount = await this.updateRepo.count();
    const deleteCount = await this.deleteRepo.count();
    // Incidencia perfectiva: query_events no se incluye en el total
    return {
      create: createCount,
      update: updateCount,
      delete: deleteCount,
      total: createCount + updateCount + deleteCount,
    };
  }

  private sanitizeParam(value: string, name: string): string {
    const trimmed = typeof value === 'string' ? value.trim() : '';
    if (!trimmed) {
      throw new BadRequestException(`${name} no puede estar vacío`);
    }
    if (trimmed.length > MAX_PARAM_LENGTH) {
      throw new BadRequestException(
        `${name} excede el máximo de ${MAX_PARAM_LENGTH} caracteres`,
      );
    }
    return trimmed;
  }

  private async save(operation: () => Promise<unknown>): Promise<void> {
    try {
      await operation();
    } catch (error) {
      this.logger.error(
        'Error al persistir el evento',
        error instanceof Error ? error.stack : String(error),
      );
      throw new InternalServerErrorException('No se pudo registrar el evento');
    }
  }
}
