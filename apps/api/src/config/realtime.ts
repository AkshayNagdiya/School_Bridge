import { Server } from 'socket.io';

let io: Server | null = null;
const userSockets = new Map<string, Set<string>>();

export function registerRealtime(server: Server) {
  io = server;
}

export function trackSocket(userId: string, socketId: string) {
  if (!userSockets.has(userId)) userSockets.set(userId, new Set());
  userSockets.get(userId)!.add(socketId);
}

export function untrackSocket(userId: string, socketId: string) {
  userSockets.get(userId)?.delete(socketId);
}

export function emitToUser(userId: string, event: string, payload: unknown) {
  const sockets = userSockets.get(userId);
  if (!io || !sockets) return;
  for (const socketId of sockets) {
    io.to(socketId).emit(event, payload);
  }
}

export function emitToAll(event: string, payload: unknown) {
  io?.emit(event, payload);
}
