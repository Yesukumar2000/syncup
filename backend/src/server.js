import 'dotenv/config';
import express from 'express';
import http from 'http';
import cors from 'cors';
import { Server as SocketIOServer } from 'socket.io';

import { connectMongo } from './lib/mongo.js';
import { getRedis } from './lib/redis.js';
import feedRoutes from './routes/feed.js';

const PORT = parseInt(process.env.PORT || '4000', 10);
const MONGO_URI = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/syncup';
const CORS_ORIGIN = process.env.CORS_ORIGIN || 'http://localhost:3000';

async function main() {
  await connectMongo(MONGO_URI);
  getRedis();

  const app = express();
  app.use(cors({ origin: CORS_ORIGIN, credentials: true }));
  app.use(express.json({ limit: '64kb' }));

  app.get('/health', (_req, res) => res.json({ ok: true }));
  app.use('/feed', feedRoutes);

  const server = http.createServer(app);
  const io = new SocketIOServer(server, {
    cors: { origin: CORS_ORIGIN, credentials: true },
  });

  io.on('connection', (socket) => {
    console.log('[ws] client connected', socket.id);
    socket.on('disconnect', (reason) =>
      console.log('[ws] client disconnected', socket.id, reason)
    );
  });

  app.set('io', io);

  server.listen(PORT, () => {
    console.log(`[http] listening on :${PORT}`);
  });

  const shutdown = async (signal) => {
    console.log(`\n[shutdown] ${signal} received`);
    server.close(() => console.log('[http] closed'));
    io.close(() => console.log('[ws] closed'));
    try { await getRedis().quit(); } catch {}
    process.exit(0);
  };
  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

main().catch((err) => {
  console.error('[fatal]', err);
  process.exit(1);
});
