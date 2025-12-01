# Community Kitchen Inventory

A lightweight inventory management system for a community kitchen with a Node.js/Express API, React dashboard, and JSON-file storage to keep hosting costs minimal.

## Features
- Google SSO for secure sign-in (with a dev-only email login fallback for local testing).
- Role-based access (admin, staff, viewer) for CRUD operations, user management, and public read-only access.
- JSON-backed data storage (`server/data`) for inventory and user accounts.
- Dashboard with inventory counts, low-stock alerts, and category breakdowns.
- RESTful API secured with JWTs and ready for deployment on a local server.

## Project structure
```
.
├── server          # Express API and JSON persistence
└── frontend        # React + Vite UI
```

## Getting started
### Prerequisites
- Node.js 18+
- npm

### Backend (API)
1. Install dependencies and seed an optional admin:
   ```bash
   cd server
   npm install
   # optional: create a .env file (see below) before starting
   npm run dev
   ```
2. Default port: `4000`.

#### Environment variables (`server/.env`)
- `PORT` (default `4000`)
- `JWT_SECRET` (recommended to override the default dev secret)
- `ADMIN_EMAIL` (optional; seeds an admin user on boot)
- `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_CALLBACK_URL` (required for real Google SSO)
- `AUTH_REDIRECT_BASE` (frontend origin, defaults to `http://localhost:5173`)

> For local testing without Google SSO, use the `POST /auth/dev-login` route to receive a JWT by email.

### Frontend (React dashboard)
1. Install and run the dev server:
   ```bash
   cd frontend
   npm install
   npm run dev
   ```
2. Default port: `5173`. Vite proxies `/api` and `/auth` to the backend for local development.

### Key API routes
- `GET /api/dashboard` — public dashboard summary.
- `GET /api/inventory` — public inventory list.
- `POST /api/inventory` — add item (roles: staff, admin).
- `PUT /api/inventory/:id` — update item (roles: staff, admin).
- `DELETE /api/inventory/:id` — delete item (role: admin).
- `GET /api/users` — list users (role: admin).
- `PUT /api/users/:id` — update role/metadata (role: admin).
- `POST /auth/dev-login` — local-only email login for testing.

### Data storage
Inventory and user records persist to JSON files under `server/data/` so you can run entirely on a local filesystem without standing up a separate database.

## Google SSO configuration
1. Create OAuth 2.0 credentials in the Google Cloud console.
2. Set the authorized redirect URI to your callback (e.g., `http://localhost:4000/auth/google/callback`).
3. Populate `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, and `GOOGLE_CALLBACK_URL` in `server/.env`.
4. Start both servers; sign-in will redirect back to the frontend with a JWT.

## Scripts
- `server`: `npm run dev` (nodemon) or `npm start`
- `frontend`: `npm run dev` (Vite), `npm run build`, `npm run preview`

## Notes
- Public viewers can browse inventory and dashboard data without authentication.
- Role updates are persisted to `server/data/users.json`.
- Replace the dev JWT secret before deploying anywhere beyond local use.
