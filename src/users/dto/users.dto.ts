import { Transform } from 'class-transformer';
import { IsBoolean, IsEmail, IsNotEmpty, IsOptional, IsString, MaxLength } from 'class-validator';

const trim = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value);

export class UpdateUserDto {
  @IsOptional()
  @Transform(trim)
  @IsString()
  @IsNotEmpty()
  @MaxLength(80)
  name?: string;

  @IsOptional()
  @Transform(({ value }) => (typeof value === 'string' ? value.trim().toLowerCase() : value))
  @IsEmail()
  @MaxLength(254)
  email?: string;
}

export class SuspendUserDto {
  /** Required so there's always a record of why, and so the customer can be told. */
  @Transform(trim)
  @IsString()
  @IsNotEmpty({ message: 'Give a reason for the suspension' })
  @MaxLength(300)
  reason: string;

  /** Email the customer about the suspension. Off unless asked for. */
  @IsOptional()
  @IsBoolean()
  notify?: boolean;
}
