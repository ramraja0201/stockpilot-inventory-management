import http from 'http';
import { Server, Socket } from 'socket.io';
import { env } from '../config/env';
import { logger } from '../config/logger';
import { prisma } from '../config/prisma';
import { verifyAuthToken } from '../utils/jwt';

let ioInstance: Server | null = null;

function parseCookies(cookieHeader?: string): Record<string, string> {
  if (!cookieHeader) return {};
  // Simple safe cookie parser without adding extra dependency
  return cookieHeader.split(';').reduce<Record<string, string>>((acc, pair) => {
    const idx = pair.indexOf('=');
    if (idx > -1) {
      const key = pair.slice(0, idx).trim();
      const val = pair.slice(idx + 1).trim();
      acc[key] = decodeURIComponent(val);
    }
    return acc;
  }, {});
}

export function initSocketServer(httpServer: http.Server): Server {
  const io = new Server(httpServer, {
    cors: {
      origin: env.allowedOrigins,
      credentials: true,
      methods: ['GET', 'POST'],
    },
    transports: ['websocket', 'polling'],
  });

  io.use(async (socket: Socket, next) => {
    try {
      const cookies = parseCookies(socket.handshake.headers.cookie);
      const token =
        cookies[env.COOKIE_NAME] ||
        (typeof socket.handshake.auth?.token === 'string' ? socket.handshake.auth.token : null);

      if (!token) {
        return next(new Error('Unauthorized'));
      }

      const payload = verifyAuthToken(token);
      const membership = await prisma.businessMember.findFirst({
        where: {
          userId: payload.sub,
          businessId: payload.businessId,
          isActive: true,
          user: { isActive: true },
        },
        select: { userId: true, businessId: true, role: true },
      });

      if (!membership) {
        return next(new Error('Unauthorized'));
      }

      socket.data.userId = membership.userId;
      socket.data.businessId = membership.businessId;
      socket.data.role = membership.role;
      return next();
    } catch {
      return next(new Error('Unauthorized'));
    }
  });

  io.on('connection', (socket: Socket) => {
    const { businessId, userId } = socket.data as { businessId: string; userId: string };
    const businessRoom = `business:${businessId}`;
    const userRoom = `user:${userId}`;

    socket.join(businessRoom);
    socket.join(userRoom);
    logger.debug('Socket connected', { socketId: socket.id, businessId, userId });

    socket.on('disconnect', () => {
      logger.debug('Socket disconnected', { socketId: socket.id });
    });
  });

  ioInstance = io;
  return io;
}

export function emitToBusiness(businessId: string, event: string, payload: unknown): void {
  if (!ioInstance) return;
  ioInstance.to(`business:${businessId}`).emit(event, payload);
}

export function emitToUser(userId: string, event: string, payload: unknown): void {
  if (!ioInstance) return;
  ioInstance.to(`user:${userId}`).emit(event, payload);
}
