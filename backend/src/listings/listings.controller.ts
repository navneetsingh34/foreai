import { Body, Controller, Delete, Get, HttpCode, HttpStatus, Param, ParseUUIDPipe, Patch, Post, Put, Query } from '@nestjs/common';
import { Roles } from '../common/decorators/roles.decorator';
import { GetUser } from '../common/decorators/get-user.decorator';
import { RequestUser } from '../common/types/request-user.interface';
import { SaveListingDto, SetStatusDto, SourceDto } from './dto/listing.dto';
import { ChecklistDraft } from './listing-rules';
import { ListingQuery, ListingsService } from './listings.service';

/** Admin-panel listing API. Every signed-in staff member can create and edit; publishing is checked in the service. */
@Controller()
export class ListingsController {
  constructor(private readonly listings: ListingsService) {}

  /** Counties, sources and the form rules (sale-type defaults, status suggestions). */
  @Get('lookups')
  lookups() {
    return this.listings.lookups();
  }

  @Get('listings')
  list(@Query() q: Record<string, string | undefined>) {
    const query: ListingQuery = {
      listingType: q.listingType || undefined,
      saleType: q.saleType || undefined,
      status: q.status || undefined,
      countyIds: q.countyIds ? q.countyIds.split(',').map(Number).filter(Number.isInteger) : undefined,
      published: q.published === 'true' ? true : q.published === 'false' ? false : undefined,
      sourceId: q.sourceId || undefined,
      saleFrom: isDate(q.saleFrom) ? q.saleFrom : undefined,
      saleTo: isDate(q.saleTo) ? q.saleTo : undefined,
      flag: q.flag === 'needs_recheck' || q.flag === 'sale_date_passed' ? q.flag : undefined,
      q: q.q?.slice(0, 200),
      page: Number(q.page) || 1,
    };
    return this.listings.list(query);
  }

  @Post('listings')
  create(@Body() dto: SaveListingDto, @GetUser() user: RequestUser) {
    return this.listings.create(dto, user);
  }

  /** Live publish checklist for the form's current (possibly incomplete) values. Not validated on purpose. */
  @Post('listings/checklist')
  @HttpCode(HttpStatus.OK)
  checklist(@Body() draft: ChecklistDraft & { listingId?: string; propertyId?: string }) {
    return this.listings.checklist(draft);
  }

  @Get('listings/:id')
  get(@Param('id', ParseUUIDPipe) id: string) {
    return this.listings.get(id);
  }

  @Put('listings/:id')
  update(@Param('id', ParseUUIDPipe) id: string, @Body() dto: SaveListingDto, @GetUser() user: RequestUser) {
    return this.listings.update(id, dto, user);
  }

  @Post('listings/:id/verify')
  @HttpCode(HttpStatus.OK)
  verify(@Param('id', ParseUUIDPipe) id: string, @GetUser() user: RequestUser) {
    return this.listings.markVerified(id, user);
  }

  @Patch('listings/:id/status')
  setStatus(@Param('id', ParseUUIDPipe) id: string, @Body() dto: SetStatusDto, @GetUser() user: RequestUser) {
    return this.listings.setStatus(id, dto.status, dto.note, user);
  }

  @Post('listings/:id/publish')
  @HttpCode(HttpStatus.OK)
  publish(@Param('id', ParseUUIDPipe) id: string, @GetUser() user: RequestUser, @Body() body?: { allowWithoutNotice?: boolean }) {
    return this.listings.publish(id, user, { allowWithoutNotice: body?.allowWithoutNotice === true });
  }

  @Post('listings/:id/unpublish')
  @HttpCode(HttpStatus.OK)
  unpublish(@Param('id', ParseUUIDPipe) id: string, @GetUser() user: RequestUser) {
    return this.listings.unpublish(id, user);
  }

  @Delete('listings/:id')
  remove(@Param('id', ParseUUIDPipe) id: string, @GetUser() user: RequestUser) {
    return this.listings.remove(id, user);
  }

  /** Sources page: every source with how many listings came from it. */
  @Get('sources')
  sources() {
    return this.listings.sources();
  }

  @Roles('ADMIN')
  @Post('sources')
  createSource(@Body() dto: SourceDto, @GetUser() user: RequestUser) {
    return this.listings.saveSource(null, sourceData(dto), user);
  }

  @Roles('ADMIN')
  @Put('sources/:id')
  updateSource(@Param('id', ParseUUIDPipe) id: string, @Body() dto: SourceDto, @GetUser() user: RequestUser) {
    return this.listings.saveSource(id, sourceData(dto), user);
  }

  /** Live duplicate check while typing in the Add form. */
  @Get('properties/match')
  match(@Query() q: Record<string, string | undefined>) {
    return this.listings.matchProperties({
      countyId: q.countyId ? Number(q.countyId) : undefined,
      parcel: q.parcel?.slice(0, 60),
      address: q.address?.slice(0, 200),
      excludePropertyId: q.excludePropertyId,
    });
  }

  @Get('properties/:id')
  property(@Param('id', ParseUUIDPipe) id: string) {
    return this.listings.getProperty(id);
  }
}

const sourceData = (d: SourceDto) => ({
  name: d.name,
  website: d.website,
  category: d.category,
  role: d.role,
  feedsListingType: d.feedsListingType ?? null,
  accessMethod: d.accessMethod ?? null,
  priority: d.priority ?? null,
  mvp: d.mvp ?? null,
  notes: d.notes ?? null,
});

const isDate = (v: string | undefined): v is string => !!v && /^\d{4}-\d{2}-\d{2}$/.test(v);
