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
import { parseEventDate } from './utils/event-date.util';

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
      this.logger.warn(`Acción inválida recibida en POST /events: "${action}"`);
      throw new BadRequestException(
        `action inválida: debe ser una de ${[...ALLOWED_ACTIONS].join(', ')}`,
      );
    }

    let payloadStr: string;
    try {
      payloadStr = JSON.stringify(dto.payload ?? {});
    } catch {
      this.logger.warn('Payload no serializable recibido en registerEvent');
      throw new BadRequestException('payload inválido: no es serializable');
    }
    if (typeof payloadStr !== 'string') {
      this.logger.warn('Payload invalido recibido en registerEvent');
      throw new BadRequestException('payload inválido: no es serializable');
    }
    if (Buffer.byteLength(payloadStr, 'utf8') > MAX_PAYLOAD_BYTES) {
      this.logger.warn(
        `Payload excede limite de ${MAX_PAYLOAD_BYTES} bytes (source=${dto.source})`,
      );
      throw new PayloadTooLargeException('payload excede el límite de 50 KB');
    }

    this.logger.debug(
      `Procesando evento ${action} para ${dto.source}/${dto.entity} (${Buffer.byteLength(payloadStr, 'utf8')} bytes)`,
    );

    // Mantenimiento adaptativo: estandarizado a UTC (ISO-8601)
    const utcTimestamp = new Date().toISOString();

    if (action === 'CREATE') {
      const ev = this.createRepo.create({
        source: dto.source,
        entity: dto.entity,
        action,
        title: dto.title,
        description: dto.description,
        payload: payloadStr,
        recorded_at: utcTimestamp,
      });
      await this.save(() => this.createRepo.save(ev));
      this.logger.log(
        `Evento CREATE registrado (source=${dto.source}, entity=${dto.entity})`,
      );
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
        timestamp: utcTimestamp,
      });
      await this.save(() => this.updateRepo.save(ev));
      this.logger.log(
        `Evento UPDATE registrado (source=${dto.source}, entity=${dto.entity})`,
      );
      return { ok: true };
    }

    if (action === 'DELETE') {
      const ev = this.deleteRepo.create({
        source: dto.source,
        entity: dto.entity,
        action,
        title: dto.title,
        description: dto.description,
        payload: payloadStr,
        createdAt: utcTimestamp,
      });
      await this.save(() => this.deleteRepo.save(ev));
      this.logger.log(
        `Evento DELETE registrado (source=${dto.source}, entity=${dto.entity})`,
      );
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
      event_date: utcTimestamp,
    });
    await this.save(() => this.queryRepo.save(ev));
    this.logger.log(
      `Evento QUERY registrado (source=${dto.source}, entity=${dto.entity})`,
    );
    return { ok: true };
  }

  // ---------------------------------------------------------------------------
  // MANTENIMIENTO PERFECTIVO
  // Antes: cada metodo de lectura repetia 4 consultas secuenciales (una por
  // tabla), mezclaba en memoria y ordenaba comparando textos de fecha en
  // formatos distintos (orden incorrecto). /stats ignoraba query_events.
  // Ahora: un catalogo unico de tablas, consultas en paralelo, fechas
  // normalizadas (occurredAt ISO), orden cronologico real, paginacion opcional
  // y metricas nuevas. El anti-patron de 4 tablas se mantiene a proposito.
  // ---------------------------------------------------------------------------

  /** Catalogo de las 4 tablas: elimina la duplicacion repo-por-repo. */
  private get tables(): EventTable[] {
    return [
      {
        name: 'create_events',
        repo: this.createRepo,
        dateField: 'recorded_at',
      },
      { name: 'update_events', repo: this.updateRepo, dateField: 'timestamp' },
      { name: 'delete_events', repo: this.deleteRepo, dateField: 'createdAt' },
      { name: 'query_events', repo: this.queryRepo, dateField: 'event_date' },
    ];
  }

  /** Consulta las 4 tablas en paralelo con el mismo filtro y unifica el resultado. */
  private async findAcrossTables(
    where: Record<string, string> = {},
  ): Promise<UnifiedEvent[]> {
    const results = await Promise.all(
      this.tables.map(async (t) => {
        const rows = (await t.repo.findBy(where)) as unknown as Record<
          string,
          unknown
        >[];
        return rows.map((row) => this.normalize(row, t));
      }),
    );
    return this.sortChronologically(results.flat());
  }

  /** Agrega _table y occurredAt (ISO) sin quitar los campos originales. */
  private normalize(row: Record<string, unknown>, t: EventTable): UnifiedEvent {
    const ts = parseEventDate(row[t.dateField]);
    return {
      ...row,
      _table: t.name,
      occurredAt: ts === null ? null : new Date(ts).toISOString(),
      _ts: ts,
    } as UnifiedEvent;
  }

  /** Orden cronologico real (por milisegundos, no por texto). */
  private sortChronologically(events: UnifiedEvent[]): UnifiedEvent[] {
    return events.sort((a, b) => {
      const diff = (a._ts ?? 0) - (b._ts ?? 0);
      if (diff !== 0) return diff;
      // desempate estable: misma marca de tiempo -> tabla y luego id
      if (a._table !== b._table) return a._table.localeCompare(b._table);
      return Number(a.id) - Number(b.id);
    });
  }

  /** Quita el campo interno _ts antes de responder. */
  private present(events: UnifiedEvent[]): object[] {
    return events.map((e) => {
      const rest: Record<string, unknown> = { ...e };
      delete rest._ts;
      return rest;
    });
  }

  async findAll(options: FindAllOptions = {}): Promise<object[]> {
    this.logger.debug(
      `Consultando historial global (order=${options.order ?? 'asc'}, limit=${options.limit ?? MAX_RESULTS}, offset=${options.offset ?? 0})`,
    );
    let events = await this.findAcrossTables();
    if (options.order === 'desc') events = events.reverse();
    const offset = options.offset ?? 0;
    const limit = options.limit ?? MAX_RESULTS;
    return this.present(events.slice(offset, offset + limit));
  }

  async findBySource(source: string): Promise<object[]> {
    const value = this.sanitizeParam(source, 'source');
    this.logger.debug(`Consultando eventos por source=${value}`);
    return this.present(await this.findAcrossTables({ source: value }));
  }

  async findByEntity(entity: string): Promise<object[]> {
    const value = this.sanitizeParam(entity, 'entity');
    this.logger.debug(`Consultando eventos por entity=${value}`);
    return this.present(await this.findAcrossTables({ entity: value }));
  }

  /** Cuenta filas agrupadas por una columna en las 4 tablas (GROUP BY en SQL). */
  private async countGroupedBy(column: 'source' | 'entity') {
    const partials = await Promise.all(
      this.tables.map((t) =>
        t.repo
          .createQueryBuilder('e')
          .select(`e.${column}`, 'key')
          .addSelect('COUNT(*)', 'count')
          .groupBy(`e.${column}`)
          .getRawMany<{ key: string | null; count: string | number }>(),
      ),
    );
    const totals: Record<string, number> = {};
    for (const row of partials.flat()) {
      const key = row.key ?? '(sin valor)';
      totals[key] = (totals[key] ?? 0) + Number(row.count);
    }
    // de mayor a menor para leerlo como ranking
    return Object.fromEntries(
      Object.entries(totals).sort(([, a], [, b]) => b - a),
    );
  }

  async getStats(): Promise<object> {
    const started = Date.now();
    const [counts, bySource, byEntity, latest] = await Promise.all([
      Promise.all(this.tables.map((t) => t.repo.count())),
      this.countGroupedBy('source'),
      this.countGroupedBy('entity'),
      this.findAcrossTables().then((all) => all[all.length - 1]),
    ]);
    const [createCount, updateCount, deleteCount, queryCount] = counts;
    // Correccion de la metrica: el total ahora incluye query_events
    const total = createCount + updateCount + deleteCount + queryCount;
    const pct = (n: number) =>
      total === 0 ? 0 : Math.round((n / total) * 10000) / 100;

    return {
      // contrato original (se conservan las mismas claves)
      create: createCount,
      update: updateCount,
      delete: deleteCount,
      total,
      // claves nuevas (valor agregado)
      query: queryCount,
      percentages: {
        create: pct(createCount),
        update: pct(updateCount),
        delete: pct(deleteCount),
        query: pct(queryCount),
      },
      bySource,
      byEntity,
      lastEventAt: latest?.occurredAt ?? null,
      generatedInMs: Date.now() - started,
    };
  }

  private sanitizeParam(value: string, name: string): string {
    const trimmed = typeof value === 'string' ? value.trim() : '';
    if (!trimmed) {
      this.logger.warn(`Parametro vacio recibido: ${name}`);
      throw new BadRequestException(`${name} no puede estar vacío`);
    }
    if (trimmed.length > MAX_PARAM_LENGTH) {
      this.logger.warn(
        `Parametro ${name} excede ${MAX_PARAM_LENGTH} caracteres`,
      );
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

interface EventTable {
  name: string;
  repo: Repository<
    CreateEventEntity | UpdateEventEntity | DeleteEventEntity | QueryEventEntity
  >;
  dateField: string;
}

type UnifiedEvent = Record<string, unknown> & {
  id: number;
  _table: string;
  occurredAt: string | null;
  _ts: number | null;
};

export interface FindAllOptions {
  limit?: number;
  offset?: number;
  order?: 'asc' | 'desc';
}
