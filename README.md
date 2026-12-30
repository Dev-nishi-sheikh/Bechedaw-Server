# Bechedaw Server

Express 5 and TypeScript API. Better Auth manages email/password sessions and JWTs; MongoDB stores users, categories, listings, orders, payments, reviews, seller applications, wishlists, and notifications.

## Local setup

1. Copy `.env.example` to `.env` and set `MONGODB_URI`, a unique 32+ character `BETTER_AUTH_SECRET`, and `BETTER_AUTH_URL`.
2. Run `npm install` and `npm run dev`.
3. The API listens at `http://localhost:4000/api`; Better Auth is mounted at `/api/auth`.
4. Create the first admin role through a controlled database operation. No shared admin credentials are provided.

## Features and routes

- Public catalog: `GET /api/health`, `/api/categories`, `/api/listings`, `/api/listings/:id`, `POST /api/assistant`.
- Buyer: profile, orders and order details, reviews after delivery, wishlist, seller application, and notification read state.
- Buyer payment history: `GET /api/payments/me` returns only the signed-in buyer's gateway transactions.
- Seller: application status, listing create/edit/delete, sales, shipping updates, and profile.
- Admin: overview/analytics, users and roles, seller applications and private documents, listing moderation, categories, orders, transactions, reviews, and refund workflows.
- Checkout: `POST /api/orders` creates a reserved order and initializes an SSLCommerz hosted session. Gateway callbacks are under `/api/payments/sslcommerz/*`; callback validation is server-side and idempotent. Risk flagged payments are held for review.
- Uploads: `POST /api/uploads/image` accepts listing/profile images; `POST /api/uploads/seller-document` stores private seller documents. Files are capped at 5 MB and checked by file signature.

Set `SERVER_PUBLIC_URL` to the public HTTPS API address for gateway callbacks. Set `SSLCOMMERZ_STORE_ID`, `SSLCOMMERZ_STORE_PASSWORD`, and `SSLCOMMERZ_IS_LIVE` to enable checkout. Set the Cloudinary variables to enable uploads; seller documents use private storage and short-lived admin access links. `GEMINI_API_KEY` enables optional assistant wording. Recommendations always come from matching approved database listings.

Without provider credentials, the respective checkout and upload routes return service unavailable; no fake transaction or stored file is created. Keep `.env` private.

## Verification

- `npm test` runs API integration tests against an ephemeral MongoDB replica set (`mongodb-memory-server`).
- `npm run typecheck` and `npm run build` check the TypeScript project.

Live Atlas, SSLCommerz, Gemini, and Cloudinary behavior needs the corresponding credentials and was not exercised by the local automated suite.

## Deployment preparation (Render)

The repository includes `render.yaml` for a Node web service. Create an Atlas cluster and database user first, then create a Render Blueprint from this repository. In the service environment, set `MONGODB_URI` to the Atlas connection string, `BETTER_AUTH_URL` and `SERVER_PUBLIC_URL` to the deployed API HTTPS URL, and `CLIENT_ORIGIN` to the deployed frontend origin (scheme and host only). The Render blueprint generates `BETTER_AUTH_SECRET`; keep it private. Add provider secrets in Render's environment settings. Keep `SSLCOMMERZ_IS_LIVE=false` until sandbox callbacks have been verified; switch it only after the merchant live account is ready.

For the Vercel frontend, import the client repository and set `NEXT_PUBLIC_API_URL` to `<API HTTPS URL>/api`. After deployment, set that exact Vercel origin in the backend `CLIENT_ORIGIN` and redeploy the API. Never put server credentials in the frontend environment. These are setup instructions only; no production resources or URLs have been created from this workspace.
