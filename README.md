# Manage-Money

A Money Management System supporting daily income/expense tracking, currency envelopes (USD & KHR), saving goals, and the 50/30/20 budgeting rule.

## Project Structure

```text
Manage-Money/
├── client-user/    # Personal finance web & PWA app (Vite + React, port 5173)
├── client-admin/   # Administrator user-management portal (Vite + React, port 5174)
├── shared/         # Shared AuthContext, fetch interceptor, UI components & design tokens
└── backend/        # Express + MongoDB REST API (port 5000 / Render)
```

## Local Development

1. Install dependencies:
   ```powershell
   npm install
   cd backend; npm install; cd ..
   ```
2. Configure `.env` in the repository root (`MongoDB_URI_Money`, `JWT_SECRET`).
3. Start services:
   - Everything (backend + user app + admin app): `npm run dev:all`
   - User app only (`https://localhost:5173`): `npm run dev:user`
   - Admin app only (`https://localhost:5174`): `npm run dev:admin`
   - Backend API only (`http://localhost:5000`): `npm run server`

## Production Deployment

| Service | Host | Root Directory | Build Command | Output | Environment Variables |
|---|---|---|---|---|---|
| `client-user` | Vercel (Project 1) | `client-user` | `npm run build` | `dist` | `VITE_API_BASE_URL` |
| `client-admin` | Vercel (Project 2) | `client-admin` | `npm run build` | `dist` | `VITE_API_BASE_URL` |
| `backend` | Render | `backend` | `npm install` | — | `MongoDB_URI_Money`, `JWT_SECRET`, `NODE_ENV=production`, `CORS_ORIGINS` |
