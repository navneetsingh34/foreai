import { Controller, Logger, NotFoundException, Post, Headers, HttpCode, UnauthorizedException, ConflictException } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { execFile } from 'child_process';
import { timingSafeEqual } from 'crypto';
import { existsSync } from 'fs';
import { resolve } from 'path';
import { Public } from '../common/decorators/public.decorator';

/**
 * Lets an outside timer (e.g. cron-job.org) start the daily Pioneer import on hosts with no cron, such as
 * Render's free tier. Off unless SYNC_TOKEN is set. The import itself is the `pioneer-sync` folder at the repo root.
 */
@Public()
@Controller('internal/sync')
export class SyncController {
  private readonly logger = new Logger('Sync');
  private running = false;

  @Post('pioneer')
  @HttpCode(202)
  @Throttle({ default: { limit: 6, ttl: 60_000 } })
  start(@Headers('x-sync-token') token?: string) {
    const expected = process.env.SYNC_TOKEN?.trim();
    if (!expected) throw new NotFoundException(); // feature switched off
    const a = Buffer.from(token ?? '');
    const b = Buffer.from(expected);
    if (a.length !== b.length || !timingSafeEqual(a, b)) throw new UnauthorizedException();
    if (this.running) throw new ConflictException('A sync is already running');

    const script = resolve(process.env.PIONEER_SYNC_SCRIPT?.trim() || resolve(process.cwd(), '..', 'pioneer-sync', 'src', 'sync.js'));
    if (!existsSync(script)) throw new NotFoundException('pioneer-sync is not deployed with this service');

    this.running = true;
    this.logger.log('Pioneer sync started');
    // A separate process, so a slow photo download never blocks the API. SAVED_ALERTS=off: this server already runs the sweep.
    execFile(
      process.execPath,
      [script],
      { cwd: resolve(script, '..', '..'), env: { ...process.env, SAVED_ALERTS: 'off', BACKEND_DIR: process.cwd() }, timeout: 15 * 60_000, maxBuffer: 5 * 1024 * 1024 },
      (err, stdout, stderr) => {
        this.running = false;
        const tail = (stdout + stderr).split('\n').filter((l) => l.trim() && !/Not on the calendar/.test(l)).slice(-12).join('\n');
        if (err) this.logger.error(`Pioneer sync failed: ${err.message}\n${tail}`);
        else this.logger.log(`Pioneer sync finished\n${tail}`);
      },
    );
    return { started: true };
  }
}
