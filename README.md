# PalayFlow

Rice sales, inventory and supply-chain management for a Philippine rice supplier.
React + Tailwind (Vite) front end, Node.js + Express REST API, PostgreSQL via Prisma.
One service serves both the API (`/api`) and the built web app.

## Local setup
```bash
cp .env.example .env            # set DATABASE_URL and JWT_SECRET
docker compose up -d            # local Postgres (user/pass/db: palay/palay/palayflow)
npm install
npx prisma migrate deploy       # create tables
npm run seed                    # sample data
npm run dev                     # web on :8080, API on :3001
```
Seed accounts (testing only; passwords are bcrypt-hashed in the database):
- Supplier: `supplier@palayflow.test` / `Supplier@123` (the only supplier account, created by the seed script)
- Customers: `aling.nena@palayflow.test`, `mercedes@palayflow.test`, `bacolod.grains@palayflow.test`, all `Customer@123`

## Access model
- One Login page. Role decides the panel: supplier -> `/supplier/dashboard`, customer -> `/customer/dashboard`. There is no panel switcher; switch accounts by logging out.
- Retail stores sign up at `/register` (`POST /api/auth/register`). The endpoint only creates `customer` users and ignores any `role` in the request.
- API namespaces: `/api/supplier/*` (supplier JWT only) and `/api/customer/*` (customer JWT only), checked on the server for every route. Customers only receive their own orders, trips and notifications, and never cost prices.
- Opening the other panel's URL shows a 403 page. Logged-out visitors are sent to Login. 30 minutes of inactivity logs the user out.
- Suppliers can suspend a customer (Customers & Suppliers > customer > Suspend). Suspended accounts cannot log in.

## Deploy on Railway
1. Add the **PostgreSQL** template to the project.
2. Create a service from this repo and set variables:
   - `DATABASE_URL` = `${{Postgres.DATABASE_URL}}`
   - `JWT_SECRET` = a long random string
3. Build command `npm run build`, start command `npm start` (runs `prisma migrate deploy`, then the server). Railway provides `PORT`.
4. The first start seeds the sample data automatically when the database has no users (supplier admin, three customers, products, orders). Later starts skip it. To reset manually: `railway run npm run seed`.

## Business rules enforced by the API
- Creating an order decrements stock (atomically, rejects insufficient stock) and logs an OUT movement.
- Cancelling an order returns its stock.
- Marking a procurement record Received increases stock and logs an IN movement.
- Passwords are bcrypt-hashed; JWT auth with role checks; customers cannot see cost prices or other customers' data.

## Tables
users, products, customers, suppliers, orders, order_items, procurement, stock_movements, delivery_trips, notifications, sales_history (12 weeks for charts and forecasting).
