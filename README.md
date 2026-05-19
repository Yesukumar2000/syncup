# SYNCUP — Realtime Coaching Feed

Small full-stack assessment: Node/Express + MongoDB + Redis + Socket.IO backend, Next.js frontend.

## Stack

- **Backend**: Node.js + Express, Mongoose (MongoDB), `ioredis` (Redis cache), Socket.IO
- **Frontend**: Next.js 14 (App Router) + TypeScript, `socket.io-client`
- **DB**: MongoDB (chose over Postgres for faster local setup; schema is trivial)
- **Realtime**: Socket.IO (built-in reconnect + transport upgrade)

## Project Layout

```
backend/    Express API + Socket.IO server
frontend/   Next.js app (Home + Admin)
```

## Prerequisites

- Node 18+
- MongoDB running locally on `27017` (or set `MONGO_URI`)
- Redis running locally on `6379` (or set `REDIS_URL`)

Quick Docker:
```
docker run -d --name mongo -p 27017:27017 mongo:7
docker run -d --name redis -p 6379:6379 redis:7
```

## Backend — run

```
cd backend
cp .env.example .env
npm install
npm run dev      # nodemon on :4000
```

Endpoints:
- `GET  /health` → `{ ok: true }`
- `GET  /feed`   → cached list (Redis, TTL 60s). Response header `X-Cache: HIT|MISS`.
- `POST /feed`   → `{ author, message }`. Invalidates cache and broadcasts `feed:new` via Socket.IO.

## Frontend — run

```
cd frontend
cp .env.local.example .env.local
npm install
npm run dev      # Next.js on :3000
```

Pages:
- `/`       — Home: live feed list (Socket.IO subscriber, no refresh required).
- `/admin`  — Admin: form to add a feed.

## How realtime works

1. Browser loads `/feed` over HTTP (cached in Redis).
2. Browser opens a Socket.IO connection to the backend.
3. `POST /feed` writes to Mongo → deletes the Redis cache key → emits `feed:new` to all clients.
4. Each connected client prepends the new item to its list.

## Notes on the assessment checklist

- **Redis caching** — `GET /feed` reads from `feed:list:v1` (TTL configurable). Cache is invalidated on writes; cache failures degrade gracefully to the DB.
- **WebSocket handling** — Socket.IO with `reconnection: true`, infinite attempts, exponential-ish delay (500ms → 5s cap). On reconnect, the client re-fetches `/feed` to backfill anything missed while offline.
- **Prevent duplicate socket events** — Client keeps a `Set<string>` of seen feed `_id`s; duplicate `feed:new` deliveries (e.g. from React StrictMode double-effect or reconnect replay) are ignored. Listeners are de-registered with `.off()` before re-registering and on unmount.
- **Loading / error handling** — Home shows skeletons during initial load, an inline error with a Retry button on failure, and a live/offline/connecting indicator. Admin form disables inputs during submission and surfaces server validation errors.
- **DB usage** — Mongoose model with `createdAt` index for the feed sort.
- **Scalability thinking** — Cache key versioned (`v1`) so the schema can evolve. Socket.IO `io.emit` is fine for a single node; for horizontal scale, swap in the `@socket.io/redis-adapter` so any pod can publish and all clients receive (Redis is already in the stack). Mongo writes are O(1); reads are bounded to 50 newest and served from cache on the hot path.

## Things deliberately left out (timebox)

- Auth (no users / admin gating)
- Pagination beyond `limit(50)`
- Tests (would add Vitest/Supertest for the route + a hook test)
- Rate limiting on `POST /feed`
