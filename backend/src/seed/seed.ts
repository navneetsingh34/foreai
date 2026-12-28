// Seeds lookups (counties, sources) and, unless --no-examples, the Appendix D example listings.
// Safe to run repeatedly. Usage: npm run db:seed  (or: npm run db:seed -- --no-examples)
import * as dotenv from 'dotenv';
dotenv.config();

import { Prisma, PrismaClient } from '@prisma/client';
import { normalizeAddress } from '../listings/normalize-address';
import { toDbDate, toDbTime } from '../listings/values';
import { COUNTIES, EXAMPLES, SOURCES } from './seed-data';

const prisma = new PrismaClient();

async function main() {
  // Keep the admin's staff row in line with .env (the app also does this on startup).
  const adminEmail = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  if (adminEmail) {
    await prisma.staff.update({
      where: { id: 'admin' },
      data: { email: adminEmail, name: process.env.ADMIN_NAME?.trim() || 'Admin' },
    });
  }

  for (const c of COUNTIES) {
    await prisma.county.upsert({ where: { name: c.name }, create: c, update: c });
  }
  for (const s of SOURCES) {
    await prisma.source.upsert({ where: { name: s.name }, create: s, update: s });
  }
  console.log(`counties: ${await prisma.county.count()}, sources: ${await prisma.source.count()}`);

  if (process.argv.includes('--no-examples')) return;

  const counties = new Map((await prisma.county.findMany()).map((c) => [c.name, c.id]));
  const sources = new Map((await prisma.source.findMany()).map((s) => [s.name, s.id]));

  for (const ex of EXAMPLES) {
    const { county, ...propertyFields } = ex.property;
    const { source, saleDate, saleTime, amountOwingAsOf, ...listingFields } = ex.listing;
    const countyId = counties.get(county)!;
    const normalizedAddress = normalizeAddress(propertyFields.addressStreet as string);
    const label = `${propertyFields.addressStreet} (${county})`;

    const existing = await prisma.property.findFirst({ where: { countyId, normalizedAddress, deletedAt: null } });
    if (existing) {
      console.log(`skip   ${label}: already loaded`);
      continue;
    }

    try {
      await prisma.$transaction(async (tx) => {
        const property = await tx.property.create({
          data: { ...(propertyFields as Prisma.PropertyUncheckedCreateInput), countyId, normalizedAddress },
        });
        await tx.listing.create({
          data: {
            ...(listingFields as Omit<Prisma.ListingUncheckedCreateInput, 'propertyId' | 'sourceId' | 'capturedById'>),
            propertyId: property.id,
            sourceId: sources.get(source)!,
            saleDate: toDbDate(saleDate as string | undefined),
            saleTime: toDbTime(saleTime as string | undefined),
            amountOwingAsOf: toDbDate(amountOwingAsOf as string | undefined),
            capturedById: 'admin',
            published: false,
            parties: ex.parties ? { create: ex.parties as Prisma.PartyCreateWithoutListingInput[] } : undefined,
          },
        });
      });
      console.log(`loaded ${label}`);
    } catch (err) {
      const text = err instanceof Error ? err.message : String(err);
      const msg = /violates check constraint \\?"(\w+)\\?"/.exec(text)?.[0].replace(/\\/g, '') ?? text.slice(0, 200);
      // Appendix D #1 is meant to fail (amount owing without an "as of" date).
      if (ex.test?.includes('must fail')) console.log(`failed ${label} (expected: ${ex.test}) -> ${msg}`);
      else throw err;
    }
  }
}

main()
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
