# crafty-keep-sakes

Online shop and business website for hand crafted wedding keepsakes. Customers can browse and buy products, read the journal, and follow their orders. Admins run the shop, content and reporting from the same app.

## Contents

- [Features](#features)
- [Tech stack](#tech-stack)
- [Project structure](#project-structure)
- [Local setup](#local-setup)
- [Scripts](#scripts)
- [Testing and CI](#testing-and-ci)
- [API overview](#api-overview)
- [Deployment](#deployment)
- [Database schema recovery](#database-schema-recovery)
- [Further documentation](#further-documentation)

## Features

### Everyone (signed out)

- **Home** with a hero, popular products, the latest journal posts and scrolling on-sale offers.
- **Shop**: browse products, view details and images, and see sale prices.
- **Journal (blog)**: read posts and see which are new.
- **Reviews**: customer feedback gathered from external sources, with a keyword search.
- **Register / sign in** (rate limited).

### Customers

- **Basket and checkout**: add items, then place an order. This creates an order and an invoice. With `PAYMENTS_PROVIDER` set, the customer is then sent to a hosted payment page and the invoice is marked paid automatically when the vendor's webhook confirms it (see [Payments](#payments)). Without it, no payment is taken online.
- **Delivery**: the basket shows the delivery charge and includes it in the order, invoice and payment. Small costs £4, medium £6, and large £10. One largest item costs £10; two or more cost £20. More than 20 items in the same original tier move that group up one tier, counting different products together. A promoted large group counts as one largest shipment, so it costs £10 on its own or £20 with a largest item. More than 50 items across the whole basket cost £20. Promotions do not cascade, and delivery never exceeds £20.
- **My invoices** (`/invoices`): invoice history with status, tracking and totals. Invoices changed since you last opened them are highlighted, and the five latest updates also appear on the home page.
- **Profile**: update account and delivery details.
- **Journal**: comment on posts and like or dislike them.
- **Notifications**: a bell in the header (refreshes every 60 seconds) for order, invoice and tracking updates.
- **Account menu** in the header: My profile, My invoices, Log out.

### Admins

All customer features, plus:

- **Admin Tools** (`/Admin`): manage products (create, update, images), users (create, update, delete), customer reviews (add, edit, remove), and view the audit log.
- **Invoices**: see every customer's invoices and email address (`/Reporting/invoices`), update the invoice status and add tracking in a single "Save Changes" action. New orders are highlighted until you open them.
- **Reporting** (`/Reporting`):
  - **Dashboard** (`/Reporting/dashboard`): orders, revenue, units sold, customers and new accounts, with charts for a chosen date range (the last 30 days by default).
  - **Product sales**, **User activity** (including dormant accounts) and **Blog stats** reports, each with date filters, charts, pagination (10, 20, 50, 100 or All rows) and CSV export of the full filtered table.
- **Notifications**: new orders, new registrations, blog comments, account changes and published posts. Admins receive an order notification when checkout creates an unpaid invoice, and a separate notification when payment is confirmed or the invoice is marked paid. Both open the relevant invoice. A registration notification opens the new user's details in Admin tools; if the user was deleted, the page displays an error instead.
- **Audit trail**: write actions are recorded server-side.

### Roles

| Role | Access |
|---|---|
| Signed out | Home, Shop, Journal (read), Reviews, Sign in, Register |
| `customer` | The above, plus Basket, Profile, My invoices, Notifications, comments and reactions |
| `admin` | Everything, plus Admin Tools and Reporting |

Admin routes are protected in the client and enforced on the server (`requireRole('admin')`).
Protected requests and the session endpoint verify the token and check the account's
current status, email verification and role in the database. A changed role requires
signing in again; inactive or deleted accounts are denied. Logging out revokes
all sessions for that account, as do password, status and role changes. Authentication
returns 503 if the account lookup fails. The `token_version` schema update must be
applied before deploying this server; existing sessions must sign in again.
See [the security audit](dev_docs/SECURITY_AUDIT.md) for deployment verification.

### Delivery setup

When adding a product, select its delivery tier. After deploying this feature, existing
products have no tier: use **Admin Tools > Products > Update** to assign one to each
product. Customers cannot check out with an unclassified item. Older guest baskets
may need those items removed and added again.

The Railway pre-deploy schema step adds the nullable delivery tier automatically.
For other databases, run `npm run db:apply-schema` from `server` before starting the
new API. Deploy the updated API and website together: checkout now requires the
displayed delivery fee, and rejects it if the server calculates a different amount.
During the gap between deployments, customers using the older website must refresh
to the new version before checking out.
The website's delivery calculation is a preview; the API recalculates it at checkout.
If the delivery rules change, update and test both calculations together.

## Tech stack

- **Client**: React 19 (Create React App), TypeScript, Redux Toolkit, React Router, Grommet. Styling uses the design tokens in `client/src/helpers/theme.ts`.
- **Server**: Node.js, Express, TypeScript, MySQL (`mysql2`), JWT auth in an httpOnly cookie, bcrypt password hashing, AES-256 encryption of personal user fields, helmet and rate limiting.
- **Tests**: Jest (client with React Testing Library, server with supertest).

## Project structure

```
client/                  React app
  src/features/          One folder per feature (landingPage, products, basket, blog,
                         invoices, reviews, notifications, profile, admin_tools, reporting)
  src/store/             Redux slices and thunks
  src/api/               API paths and per-domain v1/v2 switches
  src/helpers/theme.ts   Design tokens
server/                  Express API
  src/routes/v2/         API routes (auth, products, users, basket, blog, notifications,
                         reviews, reports, audit)
  src/notifications/     Notification registry and service
  src/ts-common/         Database, auth middleware, helpers
  scripts/               Schema bootstrap, user and key tools, seeding
dev_docs/                Feature todo list and the retheme guide
docker-compose.nas.yml   NAS deployment (API and Cloudflare Tunnel)
```

## Local setup

This project has separate frontend (`client`) and backend (`server`) apps.
Use Node.js 24 for local development and CI. The client supports Node.js 20.16 or later.

### 1) Create env files

- Backend: `cp server/.env.example server/.env`, then set your local database details and secrets.
- Frontend: create `client/.env` containing `REACT_APP_API_URL=http://localhost:3001` (there is no example file for the client).

Optional client flags `REACT_APP_API_<DOMAIN>_VERSION` (for example `REACT_APP_API_BLOG_VERSION`) choose between the legacy and v2 API for each area. They default to `v2`.

### 2) Install dependencies

- `cd client && npm install`
- `cd ../server && npm install`

### 3) Run backend and frontend

In one terminal:

- `cd server && npm run dev`

In another terminal:

- `cd client && npm start`

The frontend reads `REACT_APP_API_URL` from `client/.env` and should point to your backend URL (default: `http://localhost:3001`).

The schema must exist before the API will work, so run the bootstrap in [Database schema recovery](#database-schema-recovery) on a new database. To create your first admin, see [Create encrypted admin user](#create-encrypted-admin-user-manual-db-insert). Optional sample products: `cd server && npm run seed:products:v2`.

## Scripts

Run these from `client` or `server`.

| Where | Command | What it does |
|---|---|---|
| `client` | `npm start` | Dev server |
| `client` | `npm run build` | Production build |
| `client` | `npm run lint` | ESLint |
| `client` | `CI=true npm test -- --watchAll=false` | Run the tests once |
| `server` | `npm run dev` | API with auto-restart |
| `server` | `npm run build` / `npm start` | Compile, then run `dist/index.js` |
| `server` | `npm run lint` | ESLint |
| `server` | `npm test` | Run the tests |
| `server` | `npm run test:ci` | Tests with coverage and a per-domain coverage report |

Other server scripts (user creation, key generation and rotation, encrypted-data repair, product seeding) are covered in the sections below.

## Testing and CI

GitHub Actions (`.github/workflows/ci.yml`) runs on pull requests to, and pushes to, `main`. It runs four jobs: lint and test for the client, and lint and test for the server. Run the same commands locally before opening a pull request. Server tests mock the database, so they need no MySQL instance.

## API overview

All routes are under `/api/v2` and use the auth cookie. Unless noted, they need a signed-in user.

| Area | Base path | Notes |
|---|---|---|
| Auth | `/auth` | Login, register, `me`, logout, verify password, verify email, and resend verification, verify email, and resend verification. Login also records `last_login_at` and blocks unverified accounts and blocks unverified accounts |
| Products | `/products` | Public read, admin write, image upload |
| Users | `/users` | Profile access, admin management |
| Payments | `/payments` | `/webhook` (vendor, signature-verified), `/status/:invoiceId`, `/invoices/:id/pay` |
| Basket | `/basket` | Basket, checkout, `/orders` (own), `/orders/all` (admin), `/invoices/:id` |
| Blog | `/blog` | Posts, comments, reactions, NEW tracking |
| Notifications | `/notifications` | List and mark as read |
| Reviews | `/reviews` | Public read, admin write |
| Reports | `/reports` | Admin only: `overview`, `products`, `users`, `blog`, with `from` and `to` (`YYYY-MM-DD`) filters |
| Audit | `/audit` | Admin only |

Security notes: requests are limited to 100kb, login and registration are rate limited, CORS is limited to `CORS_ORIGIN` (defaults to `http://localhost:3000`).

## Deployment

The API is moving from a NAS to Railway. The full plan, status and cutover steps are in [dev_docs/RAILWAY_MIGRATION.md](dev_docs/RAILWAY_MIGRATION.md).

| Part | Where it runs |
| --- | --- |
| Client | Vercel (`https://craftykeepsakes.uk` is Production; `dev.craftykeepsakes.uk` is Preview) |
| API | Railway (`api-prd.craftykeepsakes.uk`) behind Cloudflare; `api-dev` is the documented NAS fallback |
| Database | Railway MySQL (private network). The schema is applied on every deploy by `server/scripts/apply-schema.js` |
| Images | MinIO bucket on Railway, served from `files.craftykeepsakes.uk` |

- **Railway:** built from `server/Dockerfile` with `railway.json` (pre-deploy schema script, health check at `/health`). It deploys manually from `main`. Set `ORIGIN_SECRET` and a matching Cloudflare Transform Rule that adds the `X-Origin-Secret` header, so the API only accepts traffic that came through Cloudflare. `/health` and the Square webhook paths are exempt.
- **Health diagnostics:** `/health` returns `200` when the database responds and `503` otherwise, without exposing connection details. API logs distinguish `HEALTH_DB_TIMEOUT` from `HEALTH_DB_UNAVAILABLE`. An external check of the public hostname is still needed to detect a tunnel or routing failure; this endpoint does not verify Square webhook delivery.
- **Environment:** see `server/.env.example` for the variables (database, `JWT_SECRET`, `CORS_ORIGIN`, `CLIENT_URL`, `RESEND_API_KEY`, `RESEND_VERIFICATION_FROM_EMAIL`, `RESEND_CONTACT_FROM_EMAIL`, `FRONTEND_URL`, `MINIO_*`, `ORIGIN_SECRET`, `SQUARE_*`). Keep the Resend key on the server only. `CORS_ORIGIN` takes a comma-separated list with no trailing slashes.
- **Email senders:** `RESEND_VERIFICATION_FROM_EMAIL` configures verification email; if unset, the legacy `RESEND_FROM_EMAIL` is used, followed by `verify@craftykeepsakes.uk`. Contact enquiries and order notifications use their separate sender below and never inherit the verification address. Sender domains must be verified in Resend.
- **Contact enquiries and orders:** The public Contact Us form and new-order notifications send to `craftykeepsakesprints@gmail.com` using Resend. The default sender is `enquires@craftykeepsakes.uk`; `RESEND_CONTACT_FROM_EMAIL` overrides it. Ensure the sender's domain is verified in Resend, and check any existing override in each environment. When supplied, the visitor's email is the enquiry reply-to address. A hidden bot-trap and five requests per IP per hour provide basic protection, not a guarantee against spam. Rate limits are per API process and can be shared by visitors behind the production Vercel proxy; review trusted client-IP and distributed rate limiting before real customer use.
- **Order emails:** After checkout commits an order, the server attempts to email the business its invoice, total, and items regardless of payment status. The invoice link uses `CLIENT_URL` (or the payment service's configured fallback). Email delivery failures are logged and do not interrupt checkout; there is no automatic retry. Checkout in staging or mock-payment environments also sends to the business address if Resend is configured.
- **Verification links:** `FRONTEND_URL` is the backend's default link destination (local default: `http://localhost:3000`). On a shared backend, set `VERIFICATION_FRONTEND_ORIGINS` to a comma-separated list of trusted frontend origins, such as `https://dev.craftykeepsakes.uk,https://craftykeepsakes.uk`. Registration and resend use the request's `Origin` only when it exactly matches this list; otherwise they use `FRONTEND_URL`. Add those frontend origins to `CORS_ORIGIN` as well. Restart or redeploy the backend after changing variables. Origins can be supplied by non-browser clients, so only allow frontend deployments trusted to handle verification tokens.
- **Local development:** `npm run dev` uses `server/.env`. `npm run dev:railway` loads `server/.env.railway` (copy `server/.env.railway.example`) to test against Railway. The server refuses a non-local `DB_HOST` outside production unless `ALLOW_REMOTE_DB=1`.
- **Vercel routing:** The old `craftykeepsakestorbay.co.uk` and `www` addresses temporarily redirect to `https://craftykeepsakes.uk`. The repository config has a same-origin `/api` rewrite to `api-prd.craftykeepsakes.uk`. A build without `REACT_APP_API_URL` uses that production API, including Preview builds. Verify Preview's separate staging API configuration. See the [custom-domain cutover record](dev_docs/RAILWAY_MIGRATION.md#custom-domain-cutover-19-december-2026).
- **Rate-limit limitation:** Through the rewrite, Cloudflare and the API may see Vercel proxy IPs instead of customer IPs; IP-based controls cannot be relied on per customer. Review the live-production security configuration, request path, authentication, payment redirects, email links and webhook delivery. Automated requests have also encountered Cloudflare Bot Fight Mode challenges; see the cutover record.
- **Release flow:** build on a feature branch, merge it into `dev` to test on `dev.craftykeepsakes.uk`, then merge the feature branch into `main` by PR. Do not merge `dev` into `main`, and merge `main` back into `dev` afterwards.
- **PR approval:** Obtain explicit approval before merging any PR or switching work to a different PR or branch. Keep related follow-up changes, such as styling, in the existing PR where appropriate, and agree any change of scope or separate PR before proceeding.
- **NAS (until cutover):** the API runs as a Docker image behind a Cloudflare Tunnel (`docker-compose.nas.yml`, whose header lists the build, push and `docker compose up` commands). It needs the database settings, `JWT_SECRET`, `CORS_ORIGIN` and `TUNNEL_TOKEN`.

## Database schema recovery

Apply or restore the v2 schema using the configured backend environment:

- `cd server && npm run db:apply-schema`

The bootstrap creates every v2 table (users and roles, products, baskets, orders, invoices and payments, notifications, blog, reviews, audit, and the view-tracking tables that drive NEW and Updated highlights). It also applies the email-verification column and token-table upgrades idempotently and marks admin-role accounts verified. Other existing-table changes still need to be migrated explicitly. The Railway pre-deploy runs this same script.

## Create an admin user (manual DB insert)

From `server`, generate a ready-to-paste SQL script for the v2 tables:

- `npm run user:generate-insert -- --email admin@example.com --password ChangeMe123! --firstName Admin --lastName User --role admin`

The command prints three SQL statements (`users_v2`, `user_roles_v2`, `customer_profiles_v2`) with no session variables. Run them in order in MySQL.

Notes:

- The password is bcrypt-hashed.
- Change the password immediately after first login if you use a temporary value.

## Payments

Payments sit behind a provider interface in `server/src/payments/`. Checkout creates a pending order and an unpaid invoice, asks the provider for a hosted payment link, and redirects the customer to it. The provider calls `POST /api/v2/payments/webhook`; the server verifies its signature, records the event once in `payments_v2`, checks the amount matches the invoice, then marks the invoice paid, confirms the order and notifies the customer and admins. Failed or abandoned payments leave the invoice unpaid, and the customer can retry from the payment result page.

| `PAYMENTS_PROVIDER` | Behaviour |
| --- | --- |
| empty | Payments off. Checkout only creates an unpaid invoice (the original behaviour). |
| `mock` | Local testing. The "payment page" is a simulated screen at `/payments/mock` with success and failure buttons. Refused when `NODE_ENV=production`. |
| `square` | Square hosted checkout (Payment Links). Needs the `SQUARE_*` values in `server/.env.example`. Use `SQUARE_ENVIRONMENT=sandbox` with sandbox credentials until going live. |

**Square environments.** Sandbox and production use separate credentials (`SQUARE_SANDBOX_*` and `SQUARE_PRODUCTION_*`: access token, location ID and webhook signature key), so a sandbox token can never be sent to the live host. The unprefixed `SQUARE_ACCESS_TOKEN`, `SQUARE_LOCATION_ID` and `SQUARE_WEBHOOK_SIGNATURE_KEY` still work for the sandbox.
- Locally, and anywhere `NODE_ENV` is not `production`, only the sandbox is used. `SQUARE_ENVIRONMENT=production` is refused with an error, so a development machine cannot take real payments.
- In production the sandbox stays active until `SQUARE_ENVIRONMENT=production` is set.

**Going live:**
1. In Square, create a production application and note its access token and location ID.
2. Create a production webhook subscription for `payment.updated` at `SQUARE_WEBHOOK_URL` and copy its signature key.
3. On the host running the API (Railway, or the NAS), set the three `SQUARE_PRODUCTION_*` values, `SQUARE_ENVIRONMENT=production` and `NODE_ENV=production`, then restart or redeploy the API. Make one small real payment and one real declined card to check it, and refund the payment from the Square dashboard.

The webhook URL must match the subscription exactly. Square sends customers back to `CLIENT_URL/payments/result` after paying.

Set `CLIENT_URL` to the storefront's public URL so payment redirects return to the right place.

**Payment troubleshooting:** Check Square's webhook delivery history and the receiving API's logs. Warnings prefixed `[payments]` include `signature_mismatch` (check the exact subscription URL and its signature key), `unknown_payment` (no matching payment link in this database), and `amount_mismatch` (the invoice remains unpaid). `unknown_payment` can occur when separate local and Railway subscriptions receive each other's sandbox events. These outcomes are acknowledged to Square but do not update the invoice. Never share keys, signatures or raw payloads.

If Square cannot reach a Cloudflare Tunnel, the API cannot log that request. Check the tunnel's connector is healthy, its published route points to the correct running API, and `https://<webhook-host>/health` responds. A healthy tunnel with a 502 response can indicate that the connector cannot reach its configured origin; a 530 can indicate a tunnel or DNS routing issue. Check Square's delivery status and Cloudflare's error details rather than assuming a specific cause. If a payment cannot be confirmed, check Square and the invoice before trying payment again.

## Further documentation

- `dev_docs/FEATURE_TODOS.md`: the feature, enhancement and bug backlog, with user stories.
- `dev_docs/RETHEME.md`: the visual design principles and tokens. Use the `ui` tokens rather than hard-coded colours.
