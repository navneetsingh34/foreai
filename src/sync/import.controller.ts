import { BadRequestException, Body, ConflictException, Controller, Headers, HttpCode, NotFoundException, Param, Post, Query, Req, UnauthorizedException } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { Request } from 'express';
import { timingSafeEqual } from 'crypto';
import { Public } from '../common/decorators/public.decorator';
import { ImportBody, ImportService } from './import.service';

const MAX_PHOTO_BYTES = 12 * 1024 * 1024;

/**
 * Entry points for the standalone `pioneer-sync` service. Off unless IMPORT_TOKEN is set; every call must carry it.
 * (Staff sign-in needs an emailed code, so a machine can't use the admin login.)
 */
@Public()
@Controller('internal/import')
export class ImportController {
  private busy = false;

  constructor(private readonly imports: ImportService) {}

  private check(token?: string) {
    const expected = process.env.IMPORT_TOKEN?.trim();
    if (!expected) throw new NotFoundException(); // feature switched off
    const a = Buffer.from(token ?? '');
    const b = Buffer.from(expected);
    if (a.length !== b.length || !timingSafeEqual(a, b)) throw new UnauthorizedException();
  }

  @Post('pioneer')
  @HttpCode(200)
  @Throttle({ default: { limit: 20, ttl: 60_000 } })
  async pioneer(@Headers('x-import-token') token: string | undefined, @Body() body: ImportBody) {
    this.check(token);
    const ok = body && body.source && typeof body.source.name === 'string' && Array.isArray(body.sales) && body.sales.length > 0 && body.sales.length <= 500;
    if (!ok) throw new BadRequestException('Expected { source, sales[] }');
    for (const s of body.sales) if (!s || typeof s.file !== 'string' || typeof s.street !== 'string' || typeof s.saleDate !== 'string') throw new BadRequestException('A sale is missing required fields');
    if (this.busy) throw new ConflictException('An import is already running');
    this.busy = true;
    try { return await this.imports.applyPioneer(body); } finally { this.busy = false; }
  }

  /** Raw image bytes in the body (Content-Type image/*). */
  @Post('pioneer/photo/:file')
  @HttpCode(200)
  @Throttle({ default: { limit: 60, ttl: 60_000 } })
  async photo(@Headers('x-import-token') token: string | undefined, @Param('file') file: string, @Query('source') source: string, @Query('name') name: string | undefined, @Req() req: Request) {
    this.check(token);
    if (!source) throw new BadRequestException('source is required');
    const chunks: Buffer[] = [];
    let size = 0;
    for await (const chunk of req as AsyncIterable<Buffer>) {
      size += chunk.length;
      if (size > MAX_PHOTO_BYTES) throw new BadRequestException('Photo is larger than 12 MB');
      chunks.push(chunk);
    }
    if (!size) throw new BadRequestException('Empty body');
    return this.imports.attachPhoto(source, file, name || `${file}.jpg`, Buffer.concat(chunks));
  }
}
