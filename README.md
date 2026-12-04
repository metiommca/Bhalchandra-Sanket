# MediStock — Smart Pharmacy Management System

City-level multi-tenant MERN platform connecting independent pharmacy inventory (FEFO), atomic counter billing (POS), supplier purchase orders, categorized expenses & P&L, daily reconciliation, demand forecasting, platform governance, and local patient medicine availability discovery.

## Tech Stack
- **Backend:** Node.js v22, TypeScript (ESM), Express 4, Mongoose (MongoDB 8.x replica set), Zod, Helmet, CORS, JWT + rotating HttpOnly refresh sessions
- **Frontend:** React 19, Vite, Tailwind CSS v4, jsPDF
- **Testing:** Vitest, Supertest

## Requirements
- Node.js >= 20
- MongoDB >= 7.0 configured as a replica set (`rs0`) for multi-document ACID transactions

## Installation & Environment Setup
1. Install dependencies:
   ```bash
   npm install
   ```
2. Copy `.env.example` to `.env` and configure `MONGODB_URI`, `JWT_SECRET`, and `CORS_ORIGINS`.

## Running Locally
- Development (Express API + Vite HMR):
  ```bash
  npm run dev
  ```
- Type-check:
  ```bash
  npm run lint
  ```
- Production build & start:
  ```bash
  npm run build
  NODE_ENV=production npm start
  ```

## Testing
```bash
npm test
```
Integration tests automatically launch a local `mongod` single-node replica set (`rs0`) on port `27019` (override with `MONGOD_PATH` or `TEST_MONGODB_URI`).

## Documentation & Project Structure
- Persistent AI & Engineering Context: [docs/CONTEXT.md](file:///D:/Bhalchandra%20MCA/zip/docs/CONTEXT.md)
- API Contract: [docs/API_CONTRACT.md](file:///D:/Bhalchandra%20MCA/zip/docs/API_CONTRACT.md)
- Database Schema: [docs/DATABASE.md](file:///D:/Bhalchandra%20MCA/zip/docs/DATABASE.md)
- `server.ts` — Application bootstrap & Vite/static integration
- `backend/` — Modular backend (`config/`, `constants/`, `models/`, `repositories/`, `services/`, `controllers/`, `routes/`, `middlewares/`, `validators/`, `jobs/`, `seeds/`, `utils/`)
- `src/` — React portals (Patient Discovery, Store Portal, Platform Admin)
- `tests/` — Unit and integration test suites
