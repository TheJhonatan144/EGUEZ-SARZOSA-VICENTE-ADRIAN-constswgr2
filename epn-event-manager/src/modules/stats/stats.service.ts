import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { CreateEventEntity } from '../../database/entities/create-event.entity';
import { UpdateEventEntity } from '../../database/entities/update-event.entity';
import { DeleteEventEntity } from '../../database/entities/delete-event.entity';
import { QueryEventEntity } from '../../database/entities/query-event.entity';
import { parseEventDate } from '../events/utils/event-date.util';

type EventEntity =
  | CreateEventEntity
  | UpdateEventEntity
  | DeleteEventEntity
  | QueryEventEntity;

type EventAction = 'create' | 'update' | 'delete' | 'query';

interface StatsSource {
  action: EventAction;
  repo: Repository<EventEntity>;
  dateField: string;
}

export interface EventStats extends Record<EventAction, number> {
  total: number;
  percentages: Record<EventAction, number>;
  bySource: Record<string, number>;
  byEntity: Record<string, number>;
  lastEventAt: string | null;
  generatedInMs: number;
}

/** Metricas del hub. Solo agrega datos: no registra ni lista eventos. */
@Injectable()
export class StatsService {
  private readonly sources: readonly StatsSource[];

  constructor(
    @InjectRepository(CreateEventEntity)
    createRepo: Repository<CreateEventEntity>,
    @InjectRepository(UpdateEventEntity)
    updateRepo: Repository<UpdateEventEntity>,
    @InjectRepository(DeleteEventEntity)
    deleteRepo: Repository<DeleteEventEntity>,
    @InjectRepository(QueryEventEntity)
    queryRepo: Repository<QueryEventEntity>,
  ) {
    this.sources = [
      { action: 'create', repo: createRepo, dateField: 'recorded_at' },
      { action: 'update', repo: updateRepo, dateField: 'timestamp' },
      { action: 'delete', repo: deleteRepo, dateField: 'createdAt' },
      { action: 'query', repo: queryRepo, dateField: 'event_date' },
    ];
  }

  async getStats(): Promise<EventStats> {
    const started = Date.now();
    const [counts, bySource, byEntity, lastEventAt] = await Promise.all([
      this.countByAction(),
      this.countGroupedBy('source'),
      this.countGroupedBy('entity'),
      this.findLastEventAt(),
    ]);
    const total = Object.values(counts).reduce((sum, n) => sum + n, 0);

    return {
      ...counts,
      total,
      percentages: this.toPercentages(counts, total),
      bySource,
      byEntity,
      lastEventAt,
      generatedInMs: Date.now() - started,
    };
  }

  private async countByAction(): Promise<Record<EventAction, number>> {
    const entries = await Promise.all(
      this.sources.map(
        async ({ action, repo }) => [action, await repo.count()] as const,
      ),
    );
    return Object.fromEntries(entries) as Record<EventAction, number>;
  }

  private toPercentages(
    counts: Record<EventAction, number>,
    total: number,
  ): Record<EventAction, number> {
    const percentage = (n: number) =>
      total === 0 ? 0 : Math.round((n / total) * 10000) / 100;
    return {
      create: percentage(counts.create),
      update: percentage(counts.update),
      delete: percentage(counts.delete),
      query: percentage(counts.query),
    };
  }

  /** Cuenta filas agrupadas por una columna en las 4 tablas, de mayor a menor. */
  private async countGroupedBy(
    column: 'source' | 'entity',
  ): Promise<Record<string, number>> {
    const partials = await Promise.all(
      this.sources.map(({ repo }) =>
        repo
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

  /**
   * Fecha UTC del evento mas reciente. Se compara en milisegundos y no con
   * MAX() de SQL porque quedan filas antiguas con fechas en formato local.
   */
  private async findLastEventAt(): Promise<string | null> {
    const partials = await Promise.all(
      this.sources.map(({ repo, dateField }) =>
        repo
          .createQueryBuilder('e')
          .select(`e.${dateField}`, 'value')
          .distinct(true)
          .getRawMany<{ value: string | null }>(),
      ),
    );
    let latest: number | null = null;
    for (const { value } of partials.flat()) {
      const time = parseEventDate(value);
      if (time !== null && (latest === null || time > latest)) latest = time;
    }
    return latest === null ? null : new Date(latest).toISOString();
  }
}
