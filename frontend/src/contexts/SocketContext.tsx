import React, { createContext, useContext, useEffect, useState } from 'react';
import { io, Socket } from 'socket.io-client';
import { useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { SOCKET_URL } from '@/services/api';
import { useAuth } from './AuthContext';
import type { NotificationItem } from '@/types';

interface SocketContextValue {
  connected: boolean;
}

const SocketContext = createContext<SocketContextValue>({ connected: false });

export function SocketProvider({ children }: { children: React.ReactNode }) {
  const { user, business } = useAuth();
  const queryClient = useQueryClient();
  const [connected, setConnected] = useState(false);

  useEffect(() => {
    if (!user || !business) {
      setConnected(false);
      return;
    }

    // Only open persistent Socket.IO when a dedicated WebSocket server URL is configured or in local dev
    const shouldConnectSocket = Boolean(import.meta.env.VITE_SOCKET_URL) || import.meta.env.DEV;
    if (!shouldConnectSocket) {
      setConnected(false);
      const timer = setInterval(() => {
        queryClient.invalidateQueries({ queryKey: ['notifications'] });
      }, 25000);
      return () => clearInterval(timer);
    }

    const socket: Socket = io(SOCKET_URL, {
      withCredentials: true,
      transports: ['websocket', 'polling'],
      reconnectionAttempts: 5,
    });

    socket.on('connect', () => setConnected(true));
    socket.on('disconnect', () => setConnected(false));

    socket.on('notification:new', (notification: NotificationItem) => {
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
      if (notification.type === 'OUT_OF_STOCK') {
        toast.error(notification.title, { description: notification.message });
      } else if (notification.type === 'LOW_STOCK') {
        toast.warning(notification.title, { description: notification.message });
      } else {
        toast.info(notification.title, { description: notification.message });
      }
    });

    socket.on('inventory:updated', () => {
      queryClient.invalidateQueries({ queryKey: ['products'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      queryClient.invalidateQueries({ queryKey: ['transactions'] });
      queryClient.invalidateQueries({ queryKey: ['restock'] });
    });

    socket.on('sale:completed', () => {
      queryClient.invalidateQueries({ queryKey: ['sales'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      queryClient.invalidateQueries({ queryKey: ['products'] });
      queryClient.invalidateQueries({ queryKey: ['restock'] });
    });

    return () => {
      socket.disconnect();
    };
  }, [user, business, queryClient]);

  return (
    <SocketContext.Provider value={{ connected }}>
      {children}
    </SocketContext.Provider>
  );
}

export function useSocket() {
  return useContext(SocketContext);
}
