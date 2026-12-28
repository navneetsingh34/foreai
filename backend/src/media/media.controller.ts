import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Res,
  StreamableFile,
  UploadedFiles,
  UseInterceptors,
} from '@nestjs/common';
import { FilesInterceptor } from '@nestjs/platform-express';
import { Transform } from 'class-transformer';
import { ArrayMaxSize, IsArray, IsBoolean, IsIn, IsOptional, IsString, IsUUID, Matches, MaxLength } from 'class-validator';
import { Response } from 'express';
import { GetUser } from '../common/decorators/get-user.decorator';
import { RequestUser } from '../common/types/request-user.interface';
import { DOCUMENT_MAX_BYTES, MediaService, PHOTO_MAX_BYTES, UploadedFile } from './media.service';

const DOCUMENT_TYPES = [
  'notice_of_default', 'notice_of_trustee_sale', 'sheriff_notice', 'court_document',
  'tax_deed_list', 'trustees_deed', 'listing_sheet', 'other',
];

// Multipart fields arrive as strings.
const blankToNull = Transform(({ value }) => (typeof value === 'string' && value.trim() === '' ? null : value));
const toBool = Transform(({ value }) => (value === 'true' ? true : value === 'false' ? false : value));

class DocumentFieldsDto {
  @IsOptional() @IsIn(DOCUMENT_TYPES) type?: string;
  @blankToNull @IsOptional() @Matches(/^\d{4}-\d{2}-\d{2}$/) recordedDate?: string | null;
  @blankToNull @IsOptional() @IsString() @MaxLength(100) instrumentNumber?: string | null;
  @toBool @IsOptional() @IsBoolean() isPublic?: boolean;
}

class PhotoOrderDto {
  @IsArray() @ArrayMaxSize(200) @IsUUID('all', { each: true }) ids: string[];
}

class PhotoCaptionDto {
  @blankToNull @IsOptional() @IsString() @MaxLength(300) caption: string | null;
}

/** Staff uploads: notice PDFs per listing, photos per property. Files are served to staff only here. */
@Controller()
export class MediaController {
  constructor(private readonly media: MediaService) {}

  @Get('listings/:id/documents')
  async documents(@Param('id', ParseUUIDPipe) id: string) {
    return { documents: await this.media.listDocuments(id) };
  }

  @Post('listings/:id/documents')
  @UseInterceptors(FilesInterceptor('files', 10, { limits: { fileSize: DOCUMENT_MAX_BYTES } }))
  uploadDocuments(
    @Param('id', ParseUUIDPipe) id: string,
    @UploadedFiles() files: UploadedFile[],
    @Body() body: DocumentFieldsDto,
    @GetUser() user: RequestUser,
  ) {
    return this.media.uploadDocuments(id, files, { ...body, type: body.type ?? 'other' }, user);
  }

  @Patch('documents/:id')
  updateDocument(@Param('id', ParseUUIDPipe) id: string, @Body() body: DocumentFieldsDto, @GetUser() user: RequestUser) {
    return this.media.updateDocument(id, body, user);
  }

  @Delete('documents/:id')
  deleteDocument(@Param('id', ParseUUIDPipe) id: string, @GetUser() user: RequestUser) {
    return this.media.deleteDocument(id, user);
  }

  @Get('documents/:id/file')
  async documentFile(@Param('id', ParseUUIDPipe) id: string, @Res({ passthrough: true }) res: Response) {
    const f = await this.media.documentFile(id);
    return fileResponse(res, f.stream, f.mime, f.filename);
  }

  @Get('properties/:id/photos')
  async photos(@Param('id', ParseUUIDPipe) id: string) {
    return { photos: await this.media.listPhotos(id) };
  }

  @Post('properties/:id/photos')
  @UseInterceptors(FilesInterceptor('files', 20, { limits: { fileSize: PHOTO_MAX_BYTES } }))
  uploadPhotos(@Param('id', ParseUUIDPipe) id: string, @UploadedFiles() files: UploadedFile[], @GetUser() user: RequestUser) {
    return this.media.uploadPhotos(id, files, user);
  }

  @Patch('properties/:id/photos/order')
  reorder(@Param('id', ParseUUIDPipe) id: string, @Body() body: PhotoOrderDto, @GetUser() user: RequestUser) {
    return this.media.reorderPhotos(id, body.ids, user);
  }

  @Patch('photos/:id')
  updatePhoto(@Param('id', ParseUUIDPipe) id: string, @Body() body: PhotoCaptionDto, @GetUser() user: RequestUser) {
    return this.media.updatePhoto(id, body.caption ?? null, user);
  }

  @Delete('photos/:id')
  deletePhoto(@Param('id', ParseUUIDPipe) id: string, @GetUser() user: RequestUser) {
    return this.media.deletePhoto(id, user);
  }

  @Get('photos/:id/file')
  async photoFile(@Param('id', ParseUUIDPipe) id: string, @Res({ passthrough: true }) res: Response) {
    const f = await this.media.photoFile(id);
    return fileResponse(res, f.stream, f.mime);
  }
}

/** Streams a stored file inline. Uploaded files are never served as HTML or scripts. */
export function fileResponse(res: Response, stream: NodeJS.ReadableStream, mime: string, filename?: string) {
  res.setHeader('Content-Type', mime);
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Cache-Control', 'private, max-age=300');
  if (filename) {
    res.setHeader('Content-Disposition', `inline; filename*=UTF-8''${encodeURIComponent(filename)}`);
  }
  return new StreamableFile(stream as never);
}
