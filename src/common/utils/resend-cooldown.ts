import { HttpException, HttpStatus } from '@nestjs/common';

/** Minimum gap between two "resend code" requests for the same account. */
export const RESEND_COOLDOWN_SECONDS = 60;

/** Throws 429 with the seconds left if the last resend was under a minute ago. */
export function assertResendAllowed(lastResentAt: Date | null) {
  if (!lastResentAt) return;
  const left = Math.ceil((lastResentAt.getTime() + RESEND_COOLDOWN_SECONDS * 1000 - Date.now()) / 1000);
  if (left > 0) {
    throw new HttpException(
      `Please wait ${left}s before requesting another code`,
      HttpStatus.TOO_MANY_REQUESTS,
    );
  }
}
