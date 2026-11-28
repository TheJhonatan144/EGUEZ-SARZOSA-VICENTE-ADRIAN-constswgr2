import { Column, Entity, Index, PrimaryGeneratedColumn } from 'typeorm';

@Entity('create_events')
export class CreateEventEntity {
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

  @Column({ nullable: false })
  recorded_at: string;
}
