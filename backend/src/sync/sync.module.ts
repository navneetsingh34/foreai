import { Module } from '@nestjs/common';
import { ListingsModule } from '../listings/listings.module';
import { MediaModule } from '../media/media.module';
import { ImportController } from './import.controller';
import { ImportService } from './import.service';

@Module({ imports: [ListingsModule, MediaModule], controllers: [ImportController], providers: [ImportService] })
export class SyncModule {}
