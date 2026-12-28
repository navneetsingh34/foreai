import { applyDecorators } from '@nestjs/common';
import { Transform } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

export const PLAN_INTERVALS = ['month', 'quarter', 'year', 'one_time'] as const;
export const PLAN_STATUSES = ['draft', 'active', 'archived'] as const;

const trim = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value);
/** Blank optional text is stored as null. */
const trimOrNull = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() || null : value);
const cleanList = ({ value }: { value: unknown }) =>
  Array.isArray(value) ? value.map((v) => (typeof v === 'string' ? v.trim() : v)).filter((v) => v !== '') : value;

/** Blank or null = no limit. */
const blankToNull = ({ value }: { value: unknown }) => (value === '' || value === null ? null : value);

const Name = () => applyDecorators(Transform(trim), IsString(), IsNotEmpty(), MaxLength(60));
const Slug = () =>
  applyDecorators(
    Transform(({ value }) => (typeof value === 'string' ? value.trim().toLowerCase() || undefined : value)),
    Matches(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, { message: 'Slug may only contain lowercase letters, numbers and hyphens' }),
    MaxLength(60),
  );
const OptionalText = (max: number) => applyDecorators(Transform(trimOrNull), IsString(), MaxLength(max));
/** Minor units (cents). 0 makes the plan free. */
const Price = () => applyDecorators(IsInt(), Min(0), Max(10_000_000_000));
const Currency = () =>
  applyDecorators(
    Transform(({ value }) => (typeof value === 'string' ? value.trim().toUpperCase() : value)),
    Matches(/^[A-Z]{3}$/, { message: 'Currency must be a 3-letter code such as USD or EUR' }),
  );
const Features = () =>
  applyDecorators(IsArray(), ArrayMaxSize(30), Transform(cleanList), IsString({ each: true }), MaxLength(120, { each: true }));

export class CreatePlanDto {
  @Name() name: string;

  /** Omit to derive it from the name. */
  @IsOptional() @Slug() slug?: string;

  @IsOptional() @OptionalText(160) tagline?: string | null;
  @Price() priceAmount: number;
  @IsOptional() @Currency() currency?: string;
  @IsOptional() @IsIn(PLAN_INTERVALS) interval?: (typeof PLAN_INTERVALS)[number];
  @IsOptional() @IsInt() @Min(0) @Max(365) trialDays?: number;
  /** AI assistant messages per billing period; null = unlimited. */
  @IsOptional() @Transform(blankToNull) @IsInt() @Min(0) @Max(10_000_000) aiMessagesPerMonth?: number | null;
  /** AI tokens (input + output) per billing period; null = unlimited. */
  @IsOptional() @Transform(blankToNull) @IsInt() @Min(0) @Max(2_000_000_000) aiTokensPerMonth?: number | null;
  @IsOptional() @Features() features?: string[];
  @IsOptional() @OptionalText(30) badge?: string | null;
  @IsOptional() @OptionalText(30) ctaLabel?: string | null;
  @IsOptional() @IsIn(PLAN_STATUSES) status?: (typeof PLAN_STATUSES)[number];
  @IsOptional() @IsInt() @Min(0) @Max(10_000) sortOrder?: number;
}

/** Every field optional on edit. */
export class UpdatePlanDto {
  @IsOptional() @Name() name?: string;
  @IsOptional() @Slug() slug?: string;
  @IsOptional() @OptionalText(160) tagline?: string | null;
  @IsOptional() @Price() priceAmount?: number;
  @IsOptional() @Currency() currency?: string;
  @IsOptional() @IsIn(PLAN_INTERVALS) interval?: (typeof PLAN_INTERVALS)[number];
  @IsOptional() @IsInt() @Min(0) @Max(365) trialDays?: number;
  /** AI assistant messages per billing period; null = unlimited. */
  @IsOptional() @Transform(blankToNull) @IsInt() @Min(0) @Max(10_000_000) aiMessagesPerMonth?: number | null;
  /** AI tokens (input + output) per billing period; null = unlimited. */
  @IsOptional() @Transform(blankToNull) @IsInt() @Min(0) @Max(2_000_000_000) aiTokensPerMonth?: number | null;
  @IsOptional() @Features() features?: string[];
  @IsOptional() @OptionalText(30) badge?: string | null;
  @IsOptional() @OptionalText(30) ctaLabel?: string | null;
  @IsOptional() @IsIn(PLAN_STATUSES) status?: (typeof PLAN_STATUSES)[number];
  @IsOptional() @IsInt() @Min(0) @Max(10_000) sortOrder?: number;
}
