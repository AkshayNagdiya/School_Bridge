import express, { Application } from 'express';
import helmet from 'helmet';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import pinoHttp from 'pino-http';
import { env } from './config/env';
import { logger } from './config/logger';
import { globalLimiter } from './middlewares/rateLimit';
import { errorHandler, notFoundHandler } from './middlewares/errorHandler';
import { maintenanceGuard } from './middlewares/guards';
import authRoutes from './modules/auth/auth.routes';
import publicRoutes from './modules/public/public.routes';
import adminRoutes from './modules/admin/index';
import schoolRoutes from './modules/school/index';
import vendorRoutes from './modules/vendor/vendor.routes';
import messageRoutes from './modules/messages/messages.routes';
import notificationRoutes from './modules/notifications/notifications.routes';
import fileRoutes from './modules/files/files.routes';
import healthRoutes from './modules/health/health.routes';
import webhookRoutes from './modules/webhooks/webhooks.routes';

export function createApp(): Application {
  const app = express();

  app.set('trust proxy', 1);
  app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
  app.use(
    cors({
      origin: (origin, cb) => {
        if (!origin || !env.isProd || env.clientUrls.includes(origin)) return cb(null, true);
        return cb(new Error('Not allowed by CORS'));
      },
      credentials: true,
    }),
  );
  app.use(express.json({ limit: '2mb' }));
  app.use(express.urlencoded({ extended: true }));
  app.use(cookieParser());
  app.use(pinoHttp({ logger }));

  if (!env.isTest) app.use(globalLimiter);
  app.use(maintenanceGuard);

  app.get('/', (_req, res) => {
    res.json({ success: true, data: { name: 'School Supplies, Services & Vacancy Platform API', version: 'v1' } });
  });

  app.use('/', healthRoutes);
  app.use('/api/v1', healthRoutes);
  app.use('/api/v1/auth', authRoutes);
  app.use('/api/v1/public', publicRoutes);
  app.use('/api/v1/admin', adminRoutes);
  app.use('/api/v1/school', schoolRoutes);
  app.use('/api/v1/vendor', vendorRoutes);
  app.use('/api/v1/messages', messageRoutes);
  app.use('/api/v1/notifications', notificationRoutes);
  app.use('/api/v1', fileRoutes);
  app.use('/api/v1/webhooks', webhookRoutes);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
