# Krikbuzz Live

A mobile-first real-time cricket match centre built with Next.js and Node.js.

## Run locally

```powershell
cd backend
npm install
npm run dev
```

In another terminal:

```powershell
cd frontend
npm install
npm run dev
```

- Backend: http://localhost:3001
- Frontend: http://localhost:3000
- Demo match: http://localhost:3000/matches/demo
- Health: http://localhost:3001/api/health

The backend creates `backend/data/krikbuzz.sqlite` automatically. It seeds a live demo match and an admin account:
- Email: `admin@krikbuzz.live`
- Password: `admin123` (override with `ADMIN_PASSWORD`)

Set `JWT_SECRET` to a strong secret in production. Set `NEXT_PUBLIC_API_URL` in the frontend environment to deploy the API separately.

The demo match starts a ball immediately and then emits one ball every `SIMULATOR_INTERVAL_MS` milliseconds (default `2500`, maximum `3000`). Set `SIMULATE=false` for a secondary API instance that only serves traffic and receives simulator events through Redis.

## Redis multi-instance scaling

Set `REDIS_URL=redis://localhost:6379` on every backend instance. The WebSocket hub publishes ball and chat events through Redis pub/sub, allowing fans connected to different instances to receive the same live events.

Example with two instances and a shared SQLite `DATA_DIR`:

```powershell
$env:REDIS_URL="redis://127.0.0.1:6379"
$env:DATA_DIR="C:\Users\venka\krikbuzz-live\backend\data"
$env:INSTANCE_ID="instance-1"
$env:SIMULATE="true"
$env:PORT="3001"
npm run dev
```

Start the second instance in another terminal:

```powershell
$env:REDIS_URL="redis://127.0.0.1:6379"
$env:DATA_DIR="C:\Users\venka\krikbuzz-live\backend\data"
$env:INSTANCE_ID="instance-2"
$env:SIMULATE="false"
$env:PORT="3002"
npm run dev
```

With Redis and both instances running, verify cross-instance fan-out:

```powershell
cd C:\Users\venka\krikbuzz-live\backend
npm run redis-test
```
