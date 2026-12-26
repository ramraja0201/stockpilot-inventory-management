import { env } from '../config/env';
import { logger } from '../config/logger';

export async function sendPasswordResetEmail(email: string, resetUrl: string): Promise<void> {
  // Never log raw secrets in production; integrate SMTP/Resend if configured via environment.
  if (env.isProd) {
    logger.info('Password reset email requested', { recipient: email, emailFrom: env.EMAIL_FROM });
  } else {
    logger.info('Development password reset link generated', { recipient: email, resetUrl });
  }
}
