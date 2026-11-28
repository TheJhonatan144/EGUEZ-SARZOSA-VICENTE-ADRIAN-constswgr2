import { Column, Entity, Index, PrimaryGeneratedColumn } from 'typeorm';

@Entity('query_events')
export class QueryEventEntity {
  @PrimaryGeneratedColumn()
  id: number;

  @Index()
  @Column({ length: 100, nullable: false })
  source: string;

  @Index()
  @Column({ length: 100, nullable: false })
  entity: string;

  @Index()
  @Column({ length: 20, nullable: false })
  action: string;

  @Column({ length: 200, nullable: false })
  title: string;

  @Column({ length: 1000, nullable: true })
  description: string;

  @Column({ type: 'text', nullable: true })
  payload: string;

  // Inconsistencia intencional: columna extra sin correspondencia en el DTO
  @Column({ nullable: true })
  query_term: string;

  @Column({ nullable: false })
  event_date: string;
}
