import { Transform } from 'class-transformer';
import {
  IsIn,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';

export const ALLOWED_ACTIONS = ['CREATE', 'UPDATE', 'DELETE', 'QUERY'] as const;

export class CreateEventDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  source: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  entity: string;

  @Transform(({ value }) => String(value).toUpperCase())
  @IsIn(ALLOWED_ACTIONS)
  action: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  title: string;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  description?: string;

  @IsOptional()
  payload?: any;
}
