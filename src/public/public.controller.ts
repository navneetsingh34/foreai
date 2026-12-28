import { Controller, Get, Param, ParseUUIDPipe, Query, Res } from '@nestjs/common';
import { Response } from 'express';
import { Public } from '../common/decorators/public.decorator';
import { LISTING_TYPES, PROPERTY_TYPES, SALE_TYPES } from '../listings/listing-rules';
import { fileResponse } from '../media/media.controller';
import { PublicQuery, PublicService } from './public.service';

const SORTS = ['sale_date', 'newest', 'price_asc', 'price_desc'] as const;
const posInt = (v: string | undefined) => (v && /^\d+$/.test(v) ? Number(v) : undefined);
const posNum = (v: string | undefined) => (v && /^\d+(\.\d+)?$/.test(v) ? Number(v) : undefined);
const isoDate = (v: string | undefined) => (v && /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v)) ? v : undefined);

/** Read-only API for the public site (spec build step 9). No sign-in; privacy rules live in PublicService. */
@Public()
@Controller('public')
export class PublicController {
  constructor(private readonly svc: PublicService) {}

  @Get('listings')
  list(@Query() q: Record<string, string | undefined>) {
    const query: PublicQuery = {
      listingType: LISTING_TYPES.includes(q.listingType as never) ? q.listingType : undefined,
      saleType: SALE_TYPES.includes(q.saleType as never) ? q.saleType : undefined,
      countyId: posInt(q.countyId),
      q: q.q?.slice(0, 100),
      minBeds: posInt(q.minBeds),
      maxBeds: posInt(q.maxBeds),
      maxPrice: posInt(q.maxPrice),
      minPrice: posInt(q.minPrice),
      minBaths: posNum(q.minBaths),
      maxBaths: posNum(q.maxBaths),
      minSqft: posInt(q.minSqft),
      minLotAcres: posNum(q.minLotAcres),
      propertyType: PROPERTY_TYPES.includes(q.propertyType as never) ? q.propertyType : undefined,
      saleFrom: isoDate(q.saleFrom),
      saleTo: isoDate(q.saleTo),
      places: q.places?.slice(0, 300).split(',').map((p) => p.trim()).filter(Boolean).slice(0, 8),
      sort: SORTS.includes(q.sort as never) ? (q.sort as PublicQuery['sort']) : 'sale_date',
      page: Math.max(1, posInt(q.page) ?? 1),
      pageSize: Math.min(48, Math.max(1, posInt(q.pageSize) ?? 24)),
    };
    return this.svc.list(query);
  }

  @Get('plans')
  plans() {
    return this.svc.plans();
  }

  @Get('stats')
  stats() {
    return this.svc.stats();
  }

  @Get('listings/:id')
  get(@Param('id', ParseUUIDPipe) id: string) {
    return this.svc.get(id);
  }

  @Get('photos/:id')
  async photo(@Param('id', ParseUUIDPipe) id: string, @Res({ passthrough: true }) res: Response) {
    const f = await this.svc.photoFile(id);
    const out = fileResponse(res, f.stream, f.mime);
    res.setHeader('Cache-Control', 'public, max-age=3600');
    return out;
  }

  @Get('documents/:id')
  async document(@Param('id', ParseUUIDPipe) id: string, @Res({ passthrough: true }) res: Response) {
    const f = await this.svc.documentFile(id);
    return fileResponse(res, f.stream, f.mime, f.filename);
  }
}
