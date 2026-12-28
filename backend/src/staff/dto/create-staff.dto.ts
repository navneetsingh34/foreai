import { IsEmail, IsIn, IsNotEmpty, IsOptional, IsString, MaxLength, MinLength } from 'class-validator';
import { Transform } from 'class-transformer';

/** Roles the admin can give staff (only the .env account is "admin"). */
export const ASSIGNABLE_ROLES = ['editor', 'reviewer'] as const;

export class CreateStaffDto {
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @IsNotEmpty()
  @MaxLength(80)
  name: string;

  @Transform(({ value }) => (typeof value === 'string' ? value.trim().toLowerCase() : value))
  @IsEmail()
  @MaxLength(254)
  email: string;

  /** Omit to have the server generate a strong random password (emailed to the staff member). */
  @IsOptional()
  @IsString()
  @MinLength(8)
  @MaxLength(128)
  password?: string;

  /** Defaults to editor. */
  @IsOptional()
  @IsIn(ASSIGNABLE_ROLES)
  role?: (typeof ASSIGNABLE_ROLES)[number];
}

export class SetRoleDto {
  @IsIn(ASSIGNABLE_ROLES, { message: 'Role must be editor or reviewer' })
  role: (typeof ASSIGNABLE_ROLES)[number];
}
