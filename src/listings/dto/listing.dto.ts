import { applyDecorators } from '@nestjs/common';
import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsEmail,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';
import {
  AUCTION_FORMATS,
  LISTING_STATUSES,
  LISTING_TYPES,
  OCCUPANCIES,
  PARTY_ROLES,
  PROPERTY_TYPES,
  SALE_TYPES,
  TIME_ZONES,
} from '../listing-rules';

// Blank strings from the form mean "not given" and are stored as NULL.
const blankToNull = Transform(({ value }) =>
  typeof value === 'string' ? (value.trim() === '' ? null : value.trim()) : value,
);

const Text = (max = 2000) => applyDecorators(blankToNull, IsOptional(), IsString(), MaxLength(max));
const Money = () =>
  applyDecorators(IsOptional(), IsNumber({ maxDecimalPlaces: 2 }, { message: '$property must be a number with up to 2 decimals' }), Min(0), Max(999_999_999_999));
const DateOnly = () =>
  applyDecorators(blankToNull, IsOptional(), Matches(/^\d{4}-\d{2}-\d{2}$/, { message: '$property must be a date (YYYY-MM-DD)' }));
const Enum = (values: readonly string[]) => applyDecorators(blankToNull, IsOptional(), IsIn(values));

class PropertyInput {
  @Text(200) addressStreet?: string | null;
  @Text(100) city?: string | null;

  @blankToNull
  @IsOptional()
  @Matches(/^\d{5}(-\d{4})?$/, { message: 'ZIP must be 5 digits or ZIP+4 (12345-6789)' })
  zip?: string | null;

  @Type(() => Number)
  @IsInt({ message: 'Choose a county' })
  countyId: number;

  @Text(60) parcelNumber?: string | null;
  @Text(4000) legalDescription?: string | null;

  @IsOptional() @IsNumber({ maxDecimalPlaces: 6 }) @Min(-90) @Max(90) latitude?: number | null;
  @IsOptional() @IsNumber({ maxDecimalPlaces: 6 }) @Min(-180) @Max(180) longitude?: number | null;

  @Enum(PROPERTY_TYPES) propertyType?: string | null;
  @IsOptional() @IsNumber({ maxDecimalPlaces: 1 }) @Min(0) @Max(99) beds?: number | null;
  @IsOptional() @IsNumber({ maxDecimalPlaces: 1 }) @Min(0) @Max(99) baths?: number | null;
  @IsOptional() @IsInt() @Min(1) @Max(2_000_000) sqft?: number | null;
  @IsOptional() @IsNumber({ maxDecimalPlaces: 3 }) @Min(0) @Max(9_999_999) lotAcres?: number | null;
  @IsOptional() @IsInt() @Min(1800) yearBuilt?: number | null;
  @Money() assessedValue?: number | null;
  @IsOptional() @IsInt() @Min(1800) @Max(2100) assessedYear?: number | null;
  @Text(300) ownerOfRecord?: string | null;
  @Enum(OCCUPANCIES) occupancy?: string | null;
  @Text(10_000) description?: string | null;
}

class PartyInput {
  @IsIn(PARTY_ROLES) role: string;

  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @IsNotEmpty({ message: 'Party name is required' })
  @MaxLength(300)
  name: string;

  @IsOptional() @IsBoolean() isPublic?: boolean;
}

class ListingInput {
  @IsIn(LISTING_TYPES, { message: 'Choose a listing type' }) listingType: string;
  @IsIn(SALE_TYPES, { message: 'Choose a sale type' }) saleType: string;
  @Enum(LISTING_STATUSES) status?: string | null;
  @Text(300) sourceStatusRaw?: string | null;

  @DateOnly() saleDate?: string | null;

  @blankToNull
  @IsOptional()
  @Matches(/^([01]\d|2[0-3]):[0-5]\d$/, { message: 'Sale time must be HH:MM (24-hour)' })
  saleTime?: string | null;

  @Enum(TIME_ZONES) saleTz?: string | null;
  @Text(500) saleLocation?: string | null;
  @Enum(AUCTION_FORMATS) auctionFormat?: string | null;

  @Money() openingBid?: number | null;
  @Text(200) openingBidNote?: string | null;
  @Money() listPrice?: number | null;
  @Money() reservePrice?: number | null;
  @Text(200) buyerPremium?: string | null;
  @Text(500) paymentTerms?: string | null;
  @IsOptional() @IsBoolean() financingAvailable?: boolean | null;
  @Text(300) redemptionPeriod?: string | null;
  @Money() finalSalePrice?: number | null;

  @Text(100) fileNumber?: string | null;
  @Text(100) caseNumber?: string | null;
  @Text(100) sheriffCaseNumber?: string | null;
  @Text(200) court?: string | null;
  @DateOnly() deedOfTrustDate?: string | null;
  @Text(100) deedOfTrustInstrument?: string | null;
  @DateOnly() nodRecordedDate?: string | null;
  @Text(100) nodInstrument?: string | null;
  @Money() amountOwing?: number | null;
  @DateOnly() amountOwingAsOf?: string | null;
  @Money() judgmentAmount?: number | null;
  @Text(1000) defaultReason?: string | null;
  @Text(100) loanType?: string | null;

  @Text(200) contactName?: string | null;
  @Text(50) contactPhone?: string | null;

  @blankToNull
  @IsOptional()
  @IsEmail({}, { message: 'Contact email is not valid' })
  contactEmail?: string | null;

  @IsUUID('all', { message: 'Choose a source' }) sourceId: string;

  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @Matches(/^https?:\/\/\S+$/, { message: 'Source URL must start with http:// or https://' })
  @MaxLength(2000)
  sourceUrl: string;

  @Text(200) sourceRef?: string | null;
  @Text(10_000) internalNotes?: string | null;
}

/** Create or update a listing together with its property and parties. */
export class SaveListingDto {
  /** Create only: attach the new listing to this existing property instead of creating one. */
  @IsOptional() @IsUUID() propertyId?: string;

  /** Create only: the staff member confirmed this is a different property from the suggested matches. */
  @IsOptional() @IsBoolean() confirmDifferentProperty?: boolean;

  @ValidateNested() @Type(() => PropertyInput) property: PropertyInput;
  @ValidateNested() @Type(() => ListingInput) listing: ListingInput;

  @IsArray() @ArrayMaxSize(50) @ValidateNested({ each: true }) @Type(() => PartyInput)
  parties: PartyInput[];
}

export class SetStatusDto {
  @IsIn(LISTING_STATUSES) status: string;
  @Text(500) note?: string | null;
}

const SOURCE_ROLES = ['listing_source', 'enrichment', 'partner_only', 'paid_future'] as const;

export class SourceDto {
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @IsNotEmpty({ message: 'Name is required' })
  @MaxLength(200)
  name: string;

  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @Matches(/^https?:\/\/\S+$/, { message: 'Website must start with http:// or https://' })
  @MaxLength(500)
  website: string;

  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @IsNotEmpty({ message: 'Category is required' })
  @MaxLength(100)
  category: string;

  @IsIn(SOURCE_ROLES, { message: 'Choose a role' }) role: (typeof SOURCE_ROLES)[number];
  @Text(200) feedsListingType?: string | null;
  @Text(200) accessMethod?: string | null;
  @IsOptional() @IsInt() @Min(0) @Max(100) priority?: number | null;
  @Text(100) mvp?: string | null;
  @Text(2000) notes?: string | null;
}
