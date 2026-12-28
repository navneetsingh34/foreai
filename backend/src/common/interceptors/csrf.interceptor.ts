import {
  CallHandler,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  NestInterceptor,
} from '@nestjs/common';
import { Observable } from 'rxjs';
import { Request } from 'express';

const SAFE_METHODS = ['GET', 'HEAD', 'OPTIONS'];
// Routes that are called before a CSRF cookie can exist, or only rely on httpOnly cookies.
const EXEMPT_PATHS = ['/auth/login', '/auth/refresh', '/account/refresh', '/billing/webhook', '/internal/import/pioneer', '/internal/import/pioneer/photo']; // the import routes are guarded by their own token

/** Double-submit CSRF check: the x-csrf-token header must match the csrfToken cookie. */
@Injectable()
export class CsrfInterceptor implements NestInterceptor {
  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const request = context.switchToHttp().getRequest<Request>();
    if (SAFE_METHODS.includes(request.method)) return next.handle();

    const path = request.path || '';
    if (EXEMPT_PATHS.some((p) => path.endsWith(p) || path.includes('/internal/import/'))) return next.handle();

    const header = request.headers['x-csrf-token'];
    const cookie = request.cookies?.['csrfToken'];
    if (typeof header !== 'string' || typeof cookie !== 'string' || header !== cookie) {
      throw new ForbiddenException('Invalid CSRF token. Call /auth/csrf-token first.');
    }

    return next.handle();
  }
}
