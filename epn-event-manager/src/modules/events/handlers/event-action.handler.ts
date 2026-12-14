import { Repository } from 'typeorm';
import { CreateEventDto } from '../dto/create-event.dto';

export type EventAction = 'CREATE' | 'UPDATE' | 'DELETE' | 'QUERY';

export interface EventPersistContext {
  dto: CreateEventDto;
  action: EventAction;
  payloadJson: string;
  utcTimestamp: string;
}

export interface EventActionHandler {
  readonly action: EventAction;
  persist(context: EventPersistContext): Promise<void>;
}

export function createActionHandler<T extends object>(
  action: EventAction,
  repo: Repository<T>,
  mapToEntity: (context: EventPersistContext) => Partial<T>,
): EventActionHandler {
  return {
    action,
    async persist(context: EventPersistContext): Promise<void> {
      const entity = repo.create(mapToEntity(context) as T);
      await repo.save(entity);
    },
  };
}
