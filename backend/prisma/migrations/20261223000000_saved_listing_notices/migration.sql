-- Remembers which "your saved listing is now sold" emails were sent. Adds one table; nothing existing is changed.
CREATE TABLE "saved_listing_notices" (
    "user_id" TEXT NOT NULL,
    "listing_id" UUID NOT NULL,
    "status" TEXT NOT NULL,
    "sent_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "saved_listing_notices_pkey" PRIMARY KEY ("user_id","listing_id","status")
);

CREATE INDEX "saved_listing_notices_listing_id_idx" ON "saved_listing_notices"("listing_id");

ALTER TABLE "saved_listing_notices" ADD CONSTRAINT "saved_listing_notices_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "saved_listing_notices" ADD CONSTRAINT "saved_listing_notices_listing_id_fkey" FOREIGN KEY ("listing_id") REFERENCES "listings"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Listings that are already sold today were saved before this feature existed: mark them as handled
-- so nobody gets a flood of old news.
INSERT INTO "saved_listing_notices" ("user_id", "listing_id", "status")
SELECT DISTINCT c."user_id", sl."listing_id", 'sold'
FROM "saved_listings" sl
JOIN "collections" c ON c."id" = sl."collection_id"
JOIN "listings" l ON l."id" = sl."listing_id"
WHERE l."status" = 'sold'
ON CONFLICT DO NOTHING;
