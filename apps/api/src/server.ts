import http from 'http';
import { Server as SocketServer } from 'socket.io';
import { createApp } from './app';
import { env } from './config/env';
import { logger } from './config/logger';
import { prisma } from './config/db';
import { registerRealtime, trackSocket, untrackSocket } from './config/realtime';
import { verifyAccessToken } from './utils/token';
import { startScheduler, stopScheduler } from './jobs/scheduler';

async function main() {
  const app = createApp();
  const server = http.createServer(app);

  const io = new SocketServer(server, {
    cors: { origin: env.clientUrls, credentials: true },
  });
  registerRealtime(io);

  io.use((socket, next) => {
    try {
      const token = (socket.handshake.auth?.token as string) || '';
      const payload = verifyAccessToken(token);
      socket.data.userId = payload.sub;
      next();
    } catch {
      next(new Error('unauthorized'));
    }
  });

  io.on('connection', (socket) => {
    const userId = socket.data.userId as string;
    trackSocket(userId, socket.id);
    socket.join(`user:${userId}`);
    socket.on('message', (payload) => {
      io.to(`user:${userId}`).emit('message:echo', payload);
    });
    socket.on('disconnect', () => untrackSocket(userId, socket.id));
  });

  startScheduler();

  server.listen(env.PORT, () => {
    logger.info({ port: env.PORT, env: env.NODE_ENV }, 'API server listening');
  });

  const shutdown = async (signal: string) => {
    logger.info({ signal }, 'shutting down');
    stopScheduler();
    io.close();
    server.close();
    await prisma.$disconnect().catch(() => undefined);
    process.exit(0);
  };
  process.on('SIGINT', () => void shutdown('SIGINT'));
  process.on('SIGTERM', () => void shutdown('SIGTERM'));
}

main().catch((err) => {
  logger.error({ err }, 'fatal startup error');
  process.exit(1);
});
