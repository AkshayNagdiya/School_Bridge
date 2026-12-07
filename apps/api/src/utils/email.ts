import nodemailer, { Transporter } from 'nodemailer';
import { env } from '../config/env';
import { logger } from '../config/logger';

let transporter: Transporter | null = null;

function getTransporter(): Transporter | null {
  if (env.EMAIL_DRIVER !== 'smtp' || !env.SMTP_HOST) return null;
  if (!transporter) {
    transporter = nodemailer.createTransport({
      host: env.SMTP_HOST,
      port: env.SMTP_PORT,
      secure: env.SMTP_PORT === 465,
      auth: env.SMTP_USER ? { user: env.SMTP_USER, pass: env.SMTP_PASS } : undefined,
    });
  }
  return transporter;
}

export async function sendEmail(to: string, subject: string, html: string): Promise<void> {
  const tx = getTransporter();
  if (!tx) {
    logger.info({ to, subject, html }, '[email:console] outgoing email');
    return;
  }
  try {
    await tx.sendMail({ from: env.EMAIL_FROM, to, subject, html });
  } catch (err) {
    logger.error({ err, to, subject }, 'failed to send email');
  }
}

export function emailTemplate(title: string, body: string, cta?: { label: string; url: string }) {
  return `
  <div style="font-family:Arial,sans-serif;max-width:560px;margin:0 auto;padding:24px;color:#1f2937">
    <h2 style="color:#0f766e">${title}</h2>
    <div style="font-size:15px;line-height:1.6">${body}</div>
    ${
      cta
        ? `<p style="margin-top:24px"><a href="${cta.url}" style="background:#0f766e;color:#fff;padding:10px 18px;border-radius:6px;text-decoration:none">${cta.label}</a></p>`
        : ''
    }
    <p style="margin-top:32px;font-size:12px;color:#9ca3af">School Supplies, Services &amp; Vacancy Platform</p>
  </div>`;
}
