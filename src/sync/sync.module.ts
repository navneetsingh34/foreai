import { Module } from '@nestjs/common';
import { ListingsModule } from '../listings/listings.module';
import { MediaModule } from '../media/media.module';
import { ImportController } from './import.controller';
import { ImportService } from './import.service';
import { SyncControlController } from './sync-control.controller';

@Module({ imports: [ListingsModule, MediaModule], controllers: [ImportController, SyncControlController], providers: [ImportService] })
export class SyncModule {}
