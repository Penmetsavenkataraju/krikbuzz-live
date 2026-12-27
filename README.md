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

Copy `backend/.env.example` to `backend/.env`, set `MONGODB_URI` to a MongoDB Atlas or local MongoDB connection string, and set `MONGODB_DB_NAME` (default: `krikbuzz`). The backend creates indexes and seeds a live demo match and an admin account:
- Email: `admin@krikbuzz.live`
- Password: `admin123` (override with `ADMIN_PASSWORD`)

Set `JWT_SECRET` to a strong secret in production. Set `NEXT_PUBLIC_API_URL` in the frontend environment to deploy the API separately.

The demo match starts a ball immediately and then emits one ball every `SIMULATOR_INTERVAL_MS` milliseconds (default `2500`, maximum `3000`). Set `SIMULATE=false` for a secondary API instance that only serves traffic and receives simulator events through Redis.

## Redis multi-instance scaling

Set `REDIS_URL=redis://localhost:6379` on every backend instance. The WebSocket hub publishes ball and chat events through Redis pub/sub, allowing fans connected to different instances to receive the same live events.

Example with two instances and the same MongoDB database:

```powershell
$env:REDIS_URL="redis://127.0.0.1:6379"
$env:MONGODB_URI="mongodb+srv://<username>:<password>@<cluster>.mongodb.net/?retryWrites=true&w=majority"
$env:MONGODB_DB_NAME="krikbuzz"
$env:INSTANCE_ID="instance-1"
$env:SIMULATE="true"
$env:PORT="3001"
npm run dev
```

Start the second instance in another terminal:

```powershell
$env:REDIS_URL="redis://127.0.0.1:6379"
$env:MONGODB_URI="mongodb+srv://<username>:<password>@<cluster>.mongodb.net/?retryWrites=true&w=majority"
$env:MONGODB_DB_NAME="krikbuzz"
$env:INSTANCE_ID="instance-2"
$env:SIMULATE="false"
$env:PORT="3002"
npm run dev
```


ARCHITECTUR
<img width="1206" height="575" alt="image" src="https://github.com/user-attachments/assets/a7075259-b11b-4d97-b35c-3fc6b606d88f" />


With Redis and both instances running, verify cross-instance fan-out:

```powershell
cd C:\Users\venka\krikbuzz-live\backend
npm run redis-test
```
