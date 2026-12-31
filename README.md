# Bechedaw Server

Express 5 and TypeScript API for Bechedaw.com. Better Auth manages email/password sessions and JWTs; MongoDB stores marketplace data.

## Live API

- Base URL: https://bechedaw-api-70a6.onrender.com
- Health: https://bechedaw-api-70a6.onrender.com/api/health
- Render blueprint: `render.yaml`

## Local setup

1. Copy `.env.example` to `.env` and set `MONGODB_URI`, a unique random `BETTER_AUTH_SECRET` (32+ characters), `BETTER_AUTH_URL=http://localhost:4000`, and `CLIENT_ORIGIN=http://localhost:3000`.
2. Run `npm ci` and `npm run dev`.
3. API routes are under `/api`; Better Auth is mounted at `/api/auth`.
4. Production startup seeds starter categories only when the category collection is empty. Set `DEMO_DATA_ENABLED=true` to add 42 clearly marked sample listings across all six starter categories and their demo seller; seeding is idempotent and does not create orders or payments. Admins can create, rename, hide, reactivate, or remove categories from the dashboard.

## Main capabilities

- Better Auth email/password sessions, JWT verification, role middleware, seller approval checks, and account ownership enforcement.
- Public catalog search: title/description, category, location, condition, min/max price, sort, and pagination.
- Buyer profiles, orders, payment history, delivery confirmation, one review per delivered order, wishlist, notifications, and seller applications.
- Seller listing create/edit/remove, sales, shipping updates, and dashboard aggregation.
- Admin moderation and user, seller, listing, category, order, payment, and review management.
- Admin and seller analytics use MongoDB aggregation pipelines.
- SSLCommerz checkout and server-side callback validation, idempotent payment confirmation, risk hold, and refund checks.
- Cloudinary image uploads and private seller documents.
- Gemini assistant wording is optional; product matches come from approved database listings.

## First Admin

There are no default credentials. Configure `MONGODB_URI`, `BETTER_AUTH_URL`, and `BETTER_AUTH_SECRET`, then run `npm run bootstrap:admin` with `BOOTSTRAP_ADMIN_NAME`, `BOOTSTRAP_ADMIN_EMAIL`, and `BOOTSTRAP_ADMIN_PASSWORD` set in the environment. This one-time command refuses to create an admin when one already exists and does not print the password. Remove the temporary bootstrap variables afterwards. Never commit the account password.

## Provider environment

See `.env.example` for variable names. Keep all provider credentials server-side. Set `SERVER_PUBLIC_URL` to the public HTTPS API URL for SSLCommerz callbacks. In Render, configure the Vercel origin exactly in `CLIENT_ORIGIN`. Keep `SSLCOMMERZ_IS_LIVE=false` while testing sandbox flows; do not switch to live mode without a production merchant account and an approved release.

The deployed API health endpoint, SSLCommerz sandbox session creation, cancellation callback, and successful sandbox payment were checked. The buyer dashboard showed the test order as paid and the payment history showed success. Live shipment, delivery, and review still need verification with the seller and buyer accounts. Gemini and Cloudinary calls require their corresponding server environment variables.

## Verification

```sh
npm test
npm run typecheck
npm run build
```

Integration tests use an ephemeral MongoDB replica set. They do not substitute for an SSLCommerz sandbox transaction.

## Packages

Runtime: `@google/generative-ai`, `better-auth`, `cloudinary`, `cors`, `dotenv`, `express`, `express-rate-limit`, `file-type`, `helmet`, `mongoose`, `multer`, `zod`.
Development: `mongodb-memory-server`, `supertest`, `tsx`, `typescript`, and Express/Multer/CORS/Supertest/Node type packages.
