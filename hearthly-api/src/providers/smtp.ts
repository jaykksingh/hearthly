import nodemailer from 'nodemailer';
import type { Logger } from '../http/logger.js';
import type { EmailProvider } from './types.js';

/** No answer from the SMTP server in this long: the send fails (the request is not held). */
const SMTP_TIMEOUT_MS = 10_000;

/**
 * Email over SMTP (nodemailer): the local Supabase stack's Mailpit in development
 * (`SMTP_URL=smtp://127.0.0.1:55425`, inbox on http://127.0.0.1:55424), a vendor's SMTP in
 * staging and production. Message text is never logged: it can hold one-time links.
 */
export function createSmtpEmail(opts: {
  url: string;
  from: string;
  logger: Logger;
}): EmailProvider {
  const transport = nodemailer.createTransport({
    url: opts.url,
    connectionTimeout: SMTP_TIMEOUT_MS,
    greetingTimeout: SMTP_TIMEOUT_MS,
    socketTimeout: SMTP_TIMEOUT_MS,
    logger: false,
    debug: false,
  });
  return {
    deliverable: true,
    async send({ to, subject, text }) {
      const info = await transport.sendMail({ from: opts.from, to, subject, text });
      opts.logger.info('email sent', { message_id: info.messageId, subject });
    },
  };
}
