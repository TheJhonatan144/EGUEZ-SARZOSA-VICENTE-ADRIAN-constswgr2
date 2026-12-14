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
import {
  createActionHandler,
  EventAction,
  EventActionHandler,
} from './handlers/event-action.handler';

const MAX_PARAM_LENGTH = 100;
const MAX_PAYLOAD_BYTES = 50 * 1024;
const MAX_RESULTS = 1000;

@Injectable()
export class EventsService {
  private readonly logger = new Logger(EventsService.name);
  private readonly actionHandlers: ReadonlyMap<EventAction, EventActionHandler>;

  constructor(
    @InjectRepository(CreateEventEntity)
    private readonly createRepo: Repository<CreateEventEntity>,
    @InjectRepository(UpdateEventEntity)
    private readonly updateRepo: Repository<UpdateEventEntity>,
    @InjectRepository(DeleteEventEntity)
    private readonly deleteRepo: Repository<DeleteEventEntity>,
    @InjectRepository(QueryEventEntity)
    private readonly queryRepo: Repository<QueryEventEntity>,
  ) {
    this.actionHandlers = this.buildActionHandlers();
  }

  private buildActionHandlers(): ReadonlyMap<EventAction, EventActionHandler> {
    const baseFields = (
      dto: CreateEventDto,
      action: EventAction,
      payload: string,
    ) => ({
      source: dto.source,
      entity: dto.entity,
      action,
      title: dto.title,
      payload,
    });

    const handlers: EventActionHandler[] = [
      createActionHandler(
        'CREATE',
        this.createRepo,
        ({ dto, action, payloadJson, utcTimestamp }) => ({
          ...baseFields(dto, action, payloadJson),
          description: dto.description,
          recorded_at: utcTimestamp,
        }),
      ),
      createActionHandler(
        'UPDATE',
        this.updateRepo,
        ({ dto, action, payloadJson, utcTimestamp }) => ({
          ...baseFields(dto, action, payloadJson),
          description: dto.description,
          timestamp: utcTimestamp,
        }),
      ),
      createActionHandler(
        'DELETE',
        this.deleteRepo,
        ({ dto, action, payloadJson, utcTimestamp }) => ({
          ...baseFields(dto, action, payloadJson),
          createdAt: utcTimestamp,
        }),
      ),
      createActionHandler(
        'QUERY',
        this.queryRepo,
        ({ dto, action, payloadJson, utcTimestamp }) => ({
          ...baseFields(dto, action, payloadJson),
          description: dto.description,
          event_date: utcTimestamp,
        }),
      ),
    ];

    return new Map(handlers.map((handler) => [handler.action, handler]));
  }

  async registerEvent(dto: CreateEventDto): Promise<{ ok: boolean }> {
    const action = this.resolveAction(dto.action);
    const payloadJson = this.serializePayload(dto.payload);
    const utcTimestamp = new Date().toISOString();
    const handler = this.actionHandlers.get(action)!;

    this.logger.debug(
      `Registrando evento action=${action} source=${dto.source} entity=${dto.entity}`,
    );

    await this.executeSave(() =>
      handler.persist({ dto, action, payloadJson, utcTimestamp }),
    );

    this.logger.log(
      `Evento registrado action=${action} source=${dto.source} entity=${dto.entity}`,
    );
    return { ok: true };
  }

  private resolveAction(rawAction: unknown): EventAction {
    const normalized =
      typeof rawAction === 'string' ? rawAction.trim().toUpperCase() : '';

    if (!this.actionHandlers.has(normalized as EventAction)) {
      this.logger.warn(
        `Accion de evento invalida recibida: "${String(rawAction)}"`,
      );
      const allowed = [...this.actionHandlers.keys()].join(', ');
      throw new BadRequestException(
        `action inválida: debe ser una de ${allowed}`,
      );
    }

    return normalized as EventAction;
  }

  private serializePayload(payload: unknown): string {
    let serialized: string;
    try {
      serialized = JSON.stringify(payload ?? {});
    } catch {
      this.logger.warn('Payload no serializable recibido en registerEvent');
      throw new BadRequestException('payload inválido: no es serializable');
    }

    if (typeof serialized !== 'string') {
      throw new BadRequestException('payload inválido: no es serializable');
    }

    if (Buffer.byteLength(serialized, 'utf8') > MAX_PAYLOAD_BYTES) {
      this.logger.warn('Payload excede el limite de 50 KB');
      throw new PayloadTooLargeException('payload excede el límite de 50 KB');
    }

    return serialized;
  }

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
      this.tables.map(async (table) => {
        const rows = (await table.repo.findBy(where)) as unknown as Record<
          string,
          unknown
        >[];
        return rows.map((row) => this.normalize(row, table));
      }),
    );
    return this.sortChronologically(results.flat());
  }

  /** Agrega _table y occurredAt (ISO) sin quitar los campos originales. */
  private normalize(
    row: Record<string, unknown>,
    table: EventTable,
  ): UnifiedEvent {
    const ts = parseEventDate(row[table.dateField]);
    return {
      ...row,
      _table: table.name,
      occurredAt: ts === null ? null : new Date(ts).toISOString(),
      _ts: ts,
    } as UnifiedEvent;
  }

  /** Orden cronologico real (por milisegundos, no por texto). */
  private sortChronologically(events: UnifiedEvent[]): UnifiedEvent[] {
    return events.sort((a, b) => {
      const diff = (a._ts ?? 0) - (b._ts ?? 0);
      if (diff !== 0) return diff;
      if (a._table !== b._table) return a._table.localeCompare(b._table);
      return Number(a.id) - Number(b.id);
    });
  }

  /** Quita el campo interno _ts antes de responder. */
  private present(events: UnifiedEvent[]): object[] {
    return events.map((event) => {
      const rest: Record<string, unknown> = { ...event };
      delete rest._ts;
      return rest;
    });
  }

  async findAll(options: FindAllOptions = {}): Promise<object[]> {
    this.logger.debug(
      `Listando eventos order=${options.order ?? 'asc'} offset=${options.offset ?? 0} limit=${options.limit ?? MAX_RESULTS}`,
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
      this.tables.map((table) =>
        table.repo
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
    return Object.fromEntries(
      Object.entries(totals).sort(([, a], [, b]) => b - a),
    );
  }

  async getStats(): Promise<object> {
    const started = Date.now();
    const [counts, bySource, byEntity, latest] = await Promise.all([
      Promise.all(this.tables.map((table) => table.repo.count())),
      this.countGroupedBy('source'),
      this.countGroupedBy('entity'),
      this.findAcrossTables().then((all) => all[all.length - 1]),
    ]);
    const [createCount, updateCount, deleteCount, queryCount] = counts;
    const total = createCount + updateCount + deleteCount + queryCount;
    const pct = (n: number) =>
      total === 0 ? 0 : Math.round((n / total) * 10000) / 100;

    return {
      create: createCount,
      update: updateCount,
      delete: deleteCount,
      total,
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

  private async executeSave(operation: () => Promise<unknown>): Promise<void> {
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
