import dotenv from 'dotenv';
import path from 'path';
import { z } from 'zod';

dotenv.config({ path: path.resolve(process.cwd(), '../../.env') });
dotenv.config({ path: path.resolve(process.cwd(), '.env') });

const bool = (def: boolean) =>
  z
    .string()
    .optional()
    .transform((v) => (v === undefined ? def : v === 'true' || v === '1'));

const schema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().default(5000),
  API_URL: z.string().default('http://localhost:5000'),
  CLIENT_URLS: z.string().default('http://localhost:5173'),
  DATABASE_URL: z.string().min(1, 'DATABASE_URL is required'),
  JWT_ACCESS_SECRET: z.string().min(16).default('dev-access-secret-change-me-123456'),
  JWT_REFRESH_SECRET: z.string().min(16).default('dev-refresh-secret-change-me-12345'),
  ACCESS_TTL: z.string().default('15m'),
  REFRESH_TTL: z.string().default('7d'),
  STORAGE_DRIVER: z.enum(['local', 's3']).default('local'),
  UPLOAD_DIR: z.string().default('./uploads'),
  S3_BUCKET_PUBLIC: z.string().optional(),
  S3_BUCKET_RESUMES: z.string().optional(),
  AWS_REGION: z.string().optional(),
  AWS_ACCESS_KEY_ID: z.string().optional(),
  AWS_SECRET_ACCESS_KEY: z.string().optional(),
  EMAIL_DRIVER: z.enum(['console', 'smtp']).default('console'),
  SMTP_HOST: z.string().optional(),
  SMTP_PORT: z.coerce.number().default(587),
  SMTP_USER: z.string().optional(),
  SMTP_PASS: z.string().optional(),
  EMAIL_FROM: z.string().default('no-reply@school-platform.local'),
  CAPTCHA_SECRET: z.string().optional(),
  CAPTCHA_ENABLED: bool(false),
  PAYMENT_DRIVER: z.enum(['mock', 'razorpay']).default('mock'),
  PAYMENT_WEBHOOK_SECRET: z.string().default('mock-webhook-secret'),
  PLATFORM_GST_RATE_BPS: z.coerce.number().default(1800),
  SETTLEMENT_HOLD_HOURS: z.coerce.number().default(0),
});

const parsed = schema.safeParse(process.env);

if (!parsed.success) {
  // eslint-disable-next-line no-console
  console.error('Invalid environment configuration:', parsed.error.flatten().fieldErrors);
  process.exit(1);
}

if (parsed.data.NODE_ENV === 'production') {
  const insecureSecrets = [
    parsed.data.JWT_ACCESS_SECRET.startsWith('dev-') ? 'JWT_ACCESS_SECRET' : null,
    parsed.data.JWT_REFRESH_SECRET.startsWith('dev-') ? 'JWT_REFRESH_SECRET' : null,
  ].filter(Boolean);
  if (insecureSecrets.length) {
    // eslint-disable-next-line no-console
    console.error(`Refusing to start in production with default secrets: ${insecureSecrets.join(', ')}`);
    process.exit(1);
  }
  if (parsed.data.CAPTCHA_ENABLED && !parsed.data.CAPTCHA_SECRET) {
    // eslint-disable-next-line no-console
    console.error('CAPTCHA_ENABLED requires CAPTCHA_SECRET in production');
    process.exit(1);
  }
}

export const env = {
  ...parsed.data,
  isProd: parsed.data.NODE_ENV === 'production',
  isTest: parsed.data.NODE_ENV === 'test',
  clientUrls: parsed.data.CLIENT_URLS.split(',').map((u) => u.trim()).filter(Boolean),
};
