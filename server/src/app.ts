import { existsSync } from 'node:fs';
import { createServer, type Server as HttpServer } from 'node:http';
import { join } from 'node:path';
import express from 'express';
import { Server } from 'socket.io';
import type { ServerInfo } from '@shared/types/index';
import { defaultSettings } from './config/defaults';
import type { AppConfig } from './config/env';
import { RoomManager } from './core/RoomManager';
import { createGameRegistry } from './games/index';
import { ContentService } from './services/ContentService';
import { lanAddresses } from './services/network';
import { TunnelService } from './services/TunnelService';
import { type AppServer, createTransport, registerSocketHandlers } from './sockets/registerHandlers';
import { cryptoRng, type Rng } from './utils/random';

export interface BroMafiaServer {
  http: HttpServer;
  io: AppServer;
  rooms: RoomManager;
  content: ContentService;
  tunnel: TunnelService;
  listen(): Promise<number>;
  close(): Promise<void>;
}

export function createBroMafiaServer(config: AppConfig, opts: { rng?: Rng } = {}): BroMafiaServer {
  const app = express();
  app.disable('x-powered-by');
  // Cloudflare Tunnel / reverse proxy mögött a valódi kliens IP-hez.
  app.set('trust proxy', 'loopback');

  const http = createServer(app);
  const io: AppServer = new Server(http, {
    // Productionben azonos origin; fejlesztéskor a Vite proxyzza.
    cors: config.devMode ? { origin: true } : undefined,
    maxHttpBufferSize: 256 * 1024,
    pingInterval: 20_000,
    pingTimeout: 25_000,
  });

  const content = new ContentService(config.contentDir, config.contentLang);
  const registry = createGameRegistry();
  const rooms = new RoomManager({
    registry,
    content,
    rng: opts.rng ?? cryptoRng,
    transport: createTransport(io),
    devMode: config.devMode,
    defaultSettings: () => defaultSettings(content.packSummaries().map((p) => p.id)),
  });
  rooms.startCleanup();

  const tunnel = new TunnelService({
    mode: config.tunnelMode,
    port: config.port,
    token: config.tunnelToken,
    name: config.tunnelName,
    publicUrl: config.publicUrl,
  });

  registerSocketHandlers(io, { rooms, content, devMode: config.devMode });

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, rooms: rooms.size });
  });

  app.get('/api/info', (_req, res) => {
    const info: ServerInfo = {
      publicUrl: tunnel.url ?? config.publicUrl,
      lanUrls: lanAddresses().map((ip) => `http://${ip}:${config.port}`),
      tunnelMode: config.tunnelMode,
      tunnelStatus: tunnel.status,
      devMode: config.devMode,
      enabledGames: content.enabledGames(),
      packs: content.packSummaries(),
    };
    res.set('Cache-Control', 'no-store').json(info);
  });

  if (existsSync(config.staticDir)) {
    app.use(
      express.static(config.staticDir, {
        index: false,
        setHeaders: (res, path) => {
          if (path.includes(`${join('assets', '')}`)) res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
        },
      }),
    );
    // SPA fallback (a /dev oldal csak fejlesztői módban).
    app.get(/^(?!\/(api|socket\.io)\/).*/, (req, res) => {
      if (!config.devMode && req.path.startsWith('/dev')) {
        res.status(404).send('Not found');
        return;
      }
      res.sendFile(join(config.staticDir, 'index.html'));
    });
  }

  return {
    http,
    io,
    rooms,
    content,
    tunnel,
    listen: () =>
      new Promise((resolve) => {
        http.listen(config.port, config.host, () => {
          const addr = http.address();
          resolve(typeof addr === 'object' && addr ? addr.port : config.port);
          tunnel.start();
        });
      }),
    close: async () => {
      tunnel.stop();
      rooms.dispose();
      await new Promise<void>((resolve) => io.close(() => resolve()));
    },
  };
}
