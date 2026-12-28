import { BadGatewayException, Controller, Get, HttpCode, Post } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { Roles } from '../common/decorators/roles.decorator';

type Remote = { running?: boolean; last?: unknown; log?: string[] };

/**
 * Lets an admin start the Pioneer sync from the panel. The sync runs as its own service (pioneer-sync); this only
 * forwards the request to it, so the trigger token stays on the server and never reaches the browser.
 * Off until SYNC_URL and SYNC_TRIGGER_TOKEN are set.
 */
@Roles('ADMIN')
@Controller('sync/pioneer')
export class SyncControlController {
  private conf() {
    const url = process.env.SYNC_URL?.trim().replace(/\/$/, '');
    const token = process.env.SYNC_TRIGGER_TOKEN?.trim();
    return url && token ? { url, token } : null;
  }

  private async call(path: string, method: 'GET' | 'POST', timeoutMs: number) {
    const c = this.conf()!;
    try {
      const res = await fetch(`${c.url}${path}`, { method, headers: { 'x-trigger-token': c.token }, signal: AbortSignal.timeout(timeoutMs) });
      const body = (await res.json().catch(() => ({}))) as Record<string, unknown>;
      return { status: res.status, body };
    } catch {
      throw new BadGatewayException('The sync service did not answer. It may be waking up; try again in a minute.');
    }
  }

  @Get('status')
  async status() {
    if (!this.conf()) return { configured: false };
    const { status, body } = await this.call('/status', 'GET', 70_000);
    if (status !== 200) throw new BadGatewayException('The sync service refused the request. Check its trigger token.');
    const r = body as Remote;
    return { configured: true, running: !!r.running, last: r.last ?? null, log: Array.isArray(r.log) ? r.log.slice(-40) : [] };
  }

  @Post('run')
  @HttpCode(202)
  @Throttle({ default: { limit: 6, ttl: 60_000 } })
  async run() {
    if (!this.conf()) return { configured: false };
    const { status } = await this.call('/run', 'POST', 70_000);
    if (status === 401) throw new BadGatewayException('The sync service refused the request. Check its trigger token.');
    if (status !== 202 && status !== 409) throw new BadGatewayException('The sync service could not start a run.');
    return { configured: true, started: status === 202, alreadyRunning: status === 409 };
  }
}
