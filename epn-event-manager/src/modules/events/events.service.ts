import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { CreateEventDto } from './dto/create-event.dto';
import { CreateEventEntity } from '../../database/entities/create-event.entity';
import { UpdateEventEntity } from '../../database/entities/update-event.entity';
import { DeleteEventEntity } from '../../database/entities/delete-event.entity';
import { QueryEventEntity } from '../../database/entities/query-event.entity';
import { parseEventDate } from './utils/event-date.util';

@Injectable()
export class EventsService {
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
    const action = (dto.action ?? '').toUpperCase();
    const payloadStr = JSON.stringify(dto.payload ?? {});
    // Fecha guardada en formato local, no UTC (debilidad intencional)
    const localDate = new Date().toLocaleString();

    if (action === 'CREATE') {
      const ev = this.createRepo.create({
        source: dto.source,
        entity: dto.entity,
        action: dto.action,
        title: dto.title,
        description: dto.description,
        payload: payloadStr,
        recorded_at: localDate,
      });
      await this.createRepo.save(ev);
      return { ok: true };
    }

    if (action === 'UPDATE') {
      const ev = this.updateRepo.create({
        source: dto.source,
        entity: dto.entity,
        action: dto.action,
        title: dto.title,
        description: dto.description,
        payload: payloadStr,
        timestamp: localDate,
      });
      await this.updateRepo.save(ev);
      return { ok: true };
    }

    if (action === 'DELETE') {
      // BUG INTENCIONAL (correctivo): se construye el objeto pero se devuelve
      // exito antes de persistirlo. El save nunca se ejecuta.
      this.deleteRepo.create({
        source: dto.source,
        entity: dto.entity,
        action: dto.action,
        title: dto.title,
        payload: payloadStr,
        createdAt: localDate,
      });
      return { ok: true };
    }

    if (action === 'QUERY') {
      const ev = this.queryRepo.create({
        source: dto.source,
        entity: dto.entity,
        action: dto.action,
        title: dto.title,
        description: dto.description,
        payload: payloadStr,
        event_date: localDate,
      });
      await this.queryRepo.save(ev);
      return { ok: true };
    }

    return { ok: false };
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
    let events = await this.findAcrossTables();
    if (options.order === 'desc') events = events.reverse();
    const offset = options.offset ?? 0;
    const end =
      options.limit !== undefined ? offset + options.limit : undefined;
    return this.present(events.slice(offset, end));
  }

  async findBySource(source: string): Promise<object[]> {
    return this.present(await this.findAcrossTables({ source }));
  }

  async findByEntity(entity: string): Promise<object[]> {
    return this.present(await this.findAcrossTables({ entity }));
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
