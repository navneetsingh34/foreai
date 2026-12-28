-- Extensions: pg_trgm for fuzzy address matching (de-dup), pgcrypto for gen_random_uuid() on older Postgres.
CREATE EXTENSION IF NOT EXISTS pgcrypto;
CREATE EXTENSION IF NOT EXISTS pg_trgm;

-- CreateEnum
CREATE TYPE "user_role" AS ENUM ('admin', 'editor', 'reviewer');

-- CreateEnum
CREATE TYPE "listing_type" AS ENUM ('defaulted_auction', 'foreclosure', 'open_for_sale');

-- CreateEnum
CREATE TYPE "sale_type" AS ENUM ('trustee_sale', 'sheriff_sale', 'tax_deed', 'reo', 'online_auction', 'open_market');

-- CreateEnum
CREATE TYPE "listing_status" AS ENUM ('active', 'on_hold', 'under_offer', 'sold', 'withdrawn');

-- CreateEnum
CREATE TYPE "auction_format" AS ENUM ('in_person', 'online', 'not_applicable');

-- CreateEnum
CREATE TYPE "property_type" AS ENUM ('single_family', 'condo_townhome', 'multi_family', 'manufactured', 'land', 'commercial', 'other');

-- CreateEnum
CREATE TYPE "occupancy" AS ENUM ('occupied', 'vacant', 'unknown');

-- CreateEnum
CREATE TYPE "party_role" AS ENUM ('borrower', 'lender', 'trustee', 'plaintiff', 'defendant', 'attorney', 'listing_agent');

-- CreateEnum
CREATE TYPE "document_type" AS ENUM ('notice_of_default', 'notice_of_trustee_sale', 'sheriff_notice', 'court_document', 'tax_deed_list', 'trustees_deed', 'listing_sheet', 'other');

-- CreateEnum
CREATE TYPE "source_role" AS ENUM ('listing_source', 'enrichment', 'partner_only', 'paid_future');

-- AlterTable
ALTER TABLE "Staff" ADD COLUMN     "removedAt" TIMESTAMP(3),
ADD COLUMN     "role" "user_role" NOT NULL DEFAULT 'editor';

-- CreateTable
CREATE TABLE "counties" (
    "id" SMALLSERIAL NOT NULL,
    "name" TEXT NOT NULL,
    "default_tz" TEXT NOT NULL,
    "is_mvp" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "counties_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sources" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "name" TEXT NOT NULL,
    "website" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "role" "source_role" NOT NULL,
    "feeds_listing_type" TEXT,
    "access_method" TEXT,
    "priority" SMALLINT,
    "mvp" TEXT,
    "notes" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "sources_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "properties" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "address_street" TEXT,
    "city" TEXT,
    "state" CHAR(2) NOT NULL DEFAULT 'ID',
    "zip" VARCHAR(10),
    "county_id" SMALLINT NOT NULL,
    "parcel_number" TEXT,
    "legal_description" TEXT,
    "latitude" DECIMAL(9,6),
    "longitude" DECIMAL(9,6),
    "normalized_address" TEXT NOT NULL DEFAULT '',
    "property_type" "property_type",
    "beds" DECIMAL(3,1),
    "baths" DECIMAL(3,1),
    "sqft" INTEGER,
    "lot_acres" DECIMAL(10,3),
    "year_built" SMALLINT,
    "assessed_value" DECIMAL(14,2),
    "assessed_year" SMALLINT,
    "owner_of_record" TEXT,
    "occupancy" "occupancy" NOT NULL DEFAULT 'unknown',
    "description" TEXT,
    "deleted_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "properties_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "listings" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "property_id" UUID NOT NULL,
    "listing_type" "listing_type" NOT NULL,
    "sale_type" "sale_type" NOT NULL,
    "status" "listing_status" NOT NULL DEFAULT 'active',
    "source_status_raw" TEXT,
    "sale_date" DATE,
    "sale_time" TIME(6),
    "sale_tz" TEXT,
    "sale_location" TEXT,
    "auction_format" "auction_format" NOT NULL DEFAULT 'not_applicable',
    "opening_bid" DECIMAL(14,2),
    "opening_bid_note" TEXT,
    "list_price" DECIMAL(14,2),
    "reserve_price" DECIMAL(14,2),
    "buyer_premium" TEXT,
    "payment_terms" TEXT,
    "financing_available" BOOLEAN,
    "redemption_period" TEXT,
    "final_sale_price" DECIMAL(14,2),
    "file_number" TEXT,
    "case_number" TEXT,
    "sheriff_case_number" TEXT,
    "court" TEXT,
    "deed_of_trust_date" DATE,
    "deed_of_trust_instrument" TEXT,
    "nod_recorded_date" DATE,
    "nod_instrument" TEXT,
    "amount_owing" DECIMAL(14,2),
    "amount_owing_as_of" DATE,
    "judgment_amount" DECIMAL(14,2),
    "default_reason" TEXT,
    "loan_type" TEXT,
    "contact_name" TEXT,
    "contact_phone" TEXT,
    "contact_email" TEXT,
    "source_id" UUID NOT NULL,
    "source_url" TEXT NOT NULL,
    "source_ref" TEXT,
    "captured_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "captured_by" TEXT NOT NULL,
    "last_verified_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "published" BOOLEAN NOT NULL DEFAULT false,
    "published_at" TIMESTAMPTZ(6),
    "published_by" TEXT,
    "internal_notes" TEXT,
    "deleted_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "listings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "parties" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "listing_id" UUID NOT NULL,
    "role" "party_role" NOT NULL,
    "name" TEXT NOT NULL,
    "is_public" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "parties_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "documents" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "listing_id" UUID NOT NULL,
    "type" "document_type" NOT NULL,
    "storage_key" TEXT NOT NULL,
    "filename" TEXT NOT NULL,
    "mime" TEXT NOT NULL,
    "size_bytes" INTEGER NOT NULL,
    "recorded_date" DATE,
    "instrument_number" TEXT,
    "extracted_text" TEXT,
    "is_public" BOOLEAN NOT NULL DEFAULT true,
    "uploaded_by" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "documents_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "photos" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "property_id" UUID NOT NULL,
    "storage_key" TEXT NOT NULL,
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "caption" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "photos_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "listing_events" (
    "id" BIGSERIAL NOT NULL,
    "listing_id" UUID NOT NULL,
    "field" TEXT NOT NULL,
    "old_value" TEXT,
    "new_value" TEXT,
    "note" TEXT,
    "changed_by" TEXT,
    "changed_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "listing_events_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "audit_log" (
    "id" BIGSERIAL NOT NULL,
    "user_id" TEXT,
    "action" TEXT NOT NULL,
    "entity" TEXT NOT NULL,
    "entity_id" TEXT NOT NULL,
    "diff" JSONB,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "audit_log_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "counties_name_key" ON "counties"("name");

-- CreateIndex
CREATE UNIQUE INDEX "sources_name_key" ON "sources"("name");

-- CreateIndex
CREATE INDEX "properties_addr_trgm" ON "properties" USING GIN ("normalized_address" gin_trgm_ops);

-- CreateIndex
CREATE INDEX "listings_sale_date" ON "listings"("sale_date");

-- CreateIndex
CREATE INDEX "listings_status" ON "listings"("status", "published");

-- AddForeignKey
ALTER TABLE "properties" ADD CONSTRAINT "properties_county_id_fkey" FOREIGN KEY ("county_id") REFERENCES "counties"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "listings" ADD CONSTRAINT "listings_property_id_fkey" FOREIGN KEY ("property_id") REFERENCES "properties"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "listings" ADD CONSTRAINT "listings_source_id_fkey" FOREIGN KEY ("source_id") REFERENCES "sources"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "listings" ADD CONSTRAINT "listings_captured_by_fkey" FOREIGN KEY ("captured_by") REFERENCES "Staff"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "listings" ADD CONSTRAINT "listings_published_by_fkey" FOREIGN KEY ("published_by") REFERENCES "Staff"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "parties" ADD CONSTRAINT "parties_listing_id_fkey" FOREIGN KEY ("listing_id") REFERENCES "listings"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "documents" ADD CONSTRAINT "documents_listing_id_fkey" FOREIGN KEY ("listing_id") REFERENCES "listings"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "documents" ADD CONSTRAINT "documents_uploaded_by_fkey" FOREIGN KEY ("uploaded_by") REFERENCES "Staff"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "photos" ADD CONSTRAINT "photos_property_id_fkey" FOREIGN KEY ("property_id") REFERENCES "properties"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "listing_events" ADD CONSTRAINT "listing_events_listing_id_fkey" FOREIGN KEY ("listing_id") REFERENCES "listings"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "listing_events" ADD CONSTRAINT "listing_events_changed_by_fkey" FOREIGN KEY ("changed_by") REFERENCES "Staff"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "audit_log" ADD CONSTRAINT "audit_log_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "Staff"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- ---------------------------------------------------------------------------
-- Rules from the spec (Appendix A) that Prisma can't express.
-- ---------------------------------------------------------------------------

-- counties
ALTER TABLE "counties" ADD CONSTRAINT "counties_default_tz_check"
  CHECK ("default_tz" IN ('America/Boise', 'America/Los_Angeles'));

-- properties
ALTER TABLE "properties"
  ADD CONSTRAINT "properties_zip_check" CHECK ("zip" IS NULL OR "zip" ~ '^\d{5}(-\d{4})?$'),
  ADD CONSTRAINT "properties_beds_check" CHECK ("beds" >= 0),
  ADD CONSTRAINT "properties_baths_check" CHECK ("baths" >= 0 AND "baths" * 2 = floor("baths" * 2)),
  ADD CONSTRAINT "properties_sqft_check" CHECK ("sqft" > 0),
  ADD CONSTRAINT "properties_lot_acres_check" CHECK ("lot_acres" >= 0),
  ADD CONSTRAINT "properties_year_built_check" CHECK ("year_built" BETWEEN 1800 AND 2100),
  ADD CONSTRAINT "properties_assessed_value_check" CHECK ("assessed_value" >= 0);

-- Parcel numbers are unique per county when present (primary de-dup key).
CREATE UNIQUE INDEX "properties_parcel_uq" ON "properties" ("county_id", "parcel_number")
  WHERE "parcel_number" IS NOT NULL AND "deleted_at" IS NULL;

-- listings
ALTER TABLE "listings"
  ADD CONSTRAINT "listings_sale_tz_check" CHECK ("sale_tz" IN ('America/Boise', 'America/Los_Angeles')),
  ADD CONSTRAINT "listings_opening_bid_check" CHECK ("opening_bid" >= 0),
  ADD CONSTRAINT "listings_list_price_check" CHECK ("list_price" >= 0),
  ADD CONSTRAINT "listings_reserve_price_check" CHECK ("reserve_price" >= 0),
  ADD CONSTRAINT "listings_final_sale_price_check" CHECK ("final_sale_price" >= 0),
  ADD CONSTRAINT "listings_amount_owing_check" CHECK ("amount_owing" >= 0),
  ADD CONSTRAINT "listings_judgment_amount_check" CHECK ("judgment_amount" >= 0),
  ADD CONSTRAINT "listings_source_url_check" CHECK ("source_url" ~ '^https?://'),
  ADD CONSTRAINT "listings_sale_tz_with_time_check" CHECK ("sale_time" IS NULL OR "sale_tz" IS NOT NULL),
  ADD CONSTRAINT "listings_amount_owing_as_of_check" CHECK ("amount_owing" IS NULL OR "amount_owing_as_of" IS NOT NULL);

-- One open auction per property at a time.
CREATE UNIQUE INDEX "one_open_auction_per_property" ON "listings" ("property_id")
  WHERE "listing_type" = 'defaulted_auction' AND "status" IN ('active', 'on_hold') AND "deleted_at" IS NULL;

-- documents: PDF/JPG/PNG up to 25 MB
ALTER TABLE "documents" ADD CONSTRAINT "documents_size_bytes_check" CHECK ("size_bytes" <= 26214400);

-- The .env admin gets a staff row (id 'admin') so captured_by / published_by / audit_log can point at it.
-- Its password is managed in .env, so the stored hash is a placeholder that never verifies.
INSERT INTO "Staff" ("id", "name", "email", "passwordHash", "role", "verified", "updatedAt")
VALUES ('admin', 'Admin', 'admin@localhost', '!managed-in-env', 'admin', true, CURRENT_TIMESTAMP)
ON CONFLICT ("id") DO NOTHING;
