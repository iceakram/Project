# DigiStore – Digital Products Store

A full-stack digital goods store featuring Stripe + PayPal payments, secure download links, and a simple admin UI.

## Stack

- Frontend: Vanilla HTML, CSS, JavaScript (responsive, semantic)
- Backend: Node.js + Express
- Database: SQLite (better-sqlite3)
- Auth: JWT (cookie + Bearer supported)
- Payments: Stripe Checkout, PayPal Orders API
- Email: Nodemailer (SMTP)

## Features

- Product catalog, product pages
- Cart & checkout (Stripe / PayPal)
- JWT auth (users + admin flag)
- Order history + on-demand re-download links
- One-time, expiring download links (24h, 1 use by default)
- Admin: upload/manage products, view orders & metrics
- Security: bcrypt, rate limiting, helmet, input validation, `.env` secrets

## Quick Start

```bash
git clone <repo> && cd digital-products-store
cp .env.example .env
npm install
npm run dev
```

Open http://localhost:3000

### Initialize DB

Tables are created automatically on first start (`server/db.js`). You can also run `db/schema.sql` manually if you prefer.

### Seed an Admin

Create a user via **Sign up**, then update in SQLite:

```sql
UPDATE users SET is_admin=1 WHERE email='you@example.com';
```

(Use a SQLite GUI or Node REPL with `better-sqlite3`.)

### Stripe Webhook (Recommended)

For reliable fulfillment, run Stripe CLI and point to your server:

```bash
stripe login
stripe listen --forward-to localhost:3000/api/webhooks/stripe
```

Copy the printed `whsec_...` into `.env` as `STRIPE_WEBHOOK_SECRET`.

### PayPal

Use a **Sandbox** app (Client ID/Secret) and set in `.env`:
- `PAYPAL_ENV=sandbox`
- `PAYPAL_CLIENT_ID=...`
- `PAYPAL_CLIENT_SECRET=...`

### Email

For local testing, the app logs emails to console when SMTP is missing. For real emails, set SMTP variables in `.env`. Services like Mailtrap, SendGrid, or your SMTP work fine.

### Deploy

- **Render/Heroku/VPS**: 
  - Set environment variables from `.env`.
  - Make sure `PUBLIC_BASE_URL` is your HTTPS domain.
  - Persist `db/store.db` and `storage/products/` via a persistent disk/volume.
  - Configure Stripe webhook to your public URL `/api/webhooks/stripe`.

### Security Notes

- Server verifies product prices (client cart is untrusted).
- JWT set as HttpOnly cookie; also returned for API clients.
- Rate limiting on auth routes; add more rules in production.
- Helmet enabled; add a tailored CSP before going live.
- Download links are one-time and expire; users can re-generate tokens from their account.

### Endpoints (Selection)

- `GET /api/products` – list
- `GET /api/products/:id` – detail
- `POST /api/auth/signup|login|logout`
- `GET /api/auth/me`
- `GET /api/payments/config`
- `POST /api/payments/stripe/create-checkout-session`
- `GET /api/payments/stripe/confirm?session_id=...`
- `POST /api/payments/paypal/create-order`
- `POST /api/payments/paypal/capture`
- `GET /api/orders/me` – user orders (JWT)
- `POST /api/orders/me/:orderItemId/new-token` – new download link (JWT)
- `GET /api/download/:token` – one-time downloads
- `POST /api/admin/products` – upload product (admin JWT)
- `GET /api/admin/orders|metrics` – admin

## License

MIT
