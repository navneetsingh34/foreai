import { Injectable, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { Prisma, PrismaClient } from '@prisma/client';

// Neon suspends idle compute and drops pooled connections: P1017 (server closed the connection),
// P1001 (can't reach server) and P2024 (pool timeout) are all transient, so retry them.
const TRANSIENT = new Set(['P1017', 'P1001', 'P2024']);
const MAX_RETRIES = 3;

@Injectable()
export class PrismaService extends PrismaClient implements OnModuleInit, OnModuleDestroy {
  constructor() {
    super();
    // Returning the extended client makes every query on this service retry transient failures.
    return this.$extends({
      query: {
        async $allOperations({ args, query }) {
          for (let attempt = 0; ; attempt++) {
            try {
              return await query(args);
            } catch (err) {
              const transient =
                err instanceof Prisma.PrismaClientKnownRequestError && TRANSIENT.has(err.code);
              if (!transient || attempt >= MAX_RETRIES) throw err;
              await new Promise((r) => setTimeout(r, 300 * (attempt + 1)));
            }
          }
        },
      },
    }) as unknown as this;
  }

  async onModuleInit() {
    await this.$connect();
  }

  async onModuleDestroy() {
    await this.$disconnect();
  }
}
