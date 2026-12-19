# Railway Migration

Steps and findings for moving the API and MySQL database from the NAS to Railway.

## Custom-domain cutover: 19 December 2026

The storefront is now available at `https://craftykeepsakes.uk`. The domain
changes below were made in provider dashboards, not through this repository.
This is a point-in-time record; check the dashboards and live responses before
making further changes.

### Changes made

- In Vercel, the production project has `craftykeepsakes.uk` as its website.
  `www.craftykeepsakes.uk`, `craftykeepsakestorbay.co.uk`, and
  `www.craftykeepsakestorbay.co.uk` each redirect to it with a temporary 307.
  The original `crafty-keep-sakes.vercel.app` address remains available.
- The old domain's DNS was updated at its existing provider: its apex A record
  points to Vercel and its `www` record is a CNAME to Vercel. Before the
  change, public DNS returned `103.169.142.6` for both names.
- In Cloudflare, DNS-only CNAME records were added for the new domain's apex
  and `www`. Cloudflare flattens the apex CNAME. Existing nameservers and
  unrelated API and email records were not intentionally changed.
- In Railway's production API service, `CLIENT_URL` was changed to
  `https://craftykeepsakes.uk`. The owner reported that `FRONTEND_URL` already
  had that value and `VERIFICATION_FRONTEND_ORIGINS` already included it. No
  Square webhook URL change was made.

### Checked

- Both old HTTPS hostnames returned a 307 to `https://craftykeepsakes.uk/`.
  Their HTTP addresses redirected to HTTPS. The `www` new-domain hostname also
  redirected to the apex, and HTTPS worked for all four hostnames.
- `/Shop?ref=test` on both old hostnames redirected to the same path and query
  on the new domain, and the new storefront returned HTTP 200.
- The direct production API health endpoint returned 200, and a direct
  products request with the new website origin received an appropriate
  `Access-Control-Allow-Origin` response.
- The owner reported successful browser checks for login/logout, products and
  images, basket, and checkout. Contact Us was tested separately.
- The owner reported that staging has a separate API and database and that
  Vercel Preview is configured to use the staging API. These dashboard reports
  have not been independently verified by inspecting preview network traffic.

### Outstanding checks and risks

- Registration and the verification email link were **not tested**. The Contact
  Us test does not verify the separate account-verification flow.
- Checkout was reported as passing, but the test payment mode, refund, invoice
  paid status, and Square webhook delivery were not independently confirmed.
- Automated requests to the products, reviews, and blog endpoints through the
  Vercel site received Cloudflare 403 challenges. The owner identified Bot Fight
  Mode in Cloudflare events, while a browser products request succeeded. Review
  the intermittent challenge before assuming all visitors and integrations
  can reliably reach the API; Bot Fight Mode was not changed.
- Review customer-IP handling and rate limits across the Vercel-to-API route.
  Also verify the staging browser request destination and sandbox payment mode.
- The redirects are temporary 307s. Review old-site deep-link mappings before
  choosing permanent redirects; only `/Shop` with a query string was checked.
  DNS caches can take time to update.

### Rollback

Keep the previous website and its provider settings available. If a rollback is
needed, restore the saved old-domain DNS records and Vercel redirect settings,
and restore the previous Railway `CLIENT_URL` if payment returns must use the
previous site. DNS and certificate changes may take time to propagate. Do not
remove unrelated MX, TXT, API, or verification records.

## Historical custom-domain cutover preparation: 15 November 2026

The new website address will be `https://craftykeepsakes.uk`. The client's
`craftykeepsakestorbay.co.uk` address will send visitors there.

**Before starting:** get the client's approval, save the current DNS and
forwarding settings, and keep the old website running in case you need to undo
the change. DNS is the set of records that tells browsers where to find a domain.
Also have someone review the production route's rate limits: the existing route
can hide visitors' IP addresses from the API, so those limits may not work
as intended for individual customers.

1. **Add the addresses in Vercel.** Open the production project, then
   **Settings > Domains**. Add `craftykeepsakes.uk` as the production website.
   Add these three addresses and set each to redirect to `craftykeepsakes.uk`:
   - `www.craftykeepsakes.uk`
   - `craftykeepsakestorbay.co.uk`
   - `www.craftykeepsakestorbay.co.uk`

   Vercel will show the DNS records needed for each address. Use the values it
   provides rather than copying records from another guide.

2. **Prepare Railway.** In the production API service, add
   `https://craftykeepsakes.uk` to `CORS_ORIGIN`, which lists website addresses
   allowed to use the API. Keep existing addresses needed during the change;
   separate them with commas, with no spaces or trailing slashes. Deploy the
   change before sending visitors to the new address.

3. **Switch the domains when approved.** Find which provider manages DNS for
   each domain, then enter the records shown in Vercel. Don't change nameservers
   or remove unrelated records, including email and verification records (such
   as MX and TXT records). Wait until Vercel shows the domains are configured
   and HTTPS is ready. Test HTTP and HTTPS for all three redirects, including a
   page address with a path and query string.

4. **Update website links in Railway.** Once the new website is reachable, set
   `CLIENT_URL` and `FRONTEND_URL` to `https://craftykeepsakes.uk`. Add the same
   address to `VERIFICATION_FRONTEND_ORIGINS`, keeping any other trusted
   addresses still needed. Deploy the changes. These settings control where
   Square returns customers and where verification emails send them.

5. **Check production and staging remain separate.** In Vercel, check the
   Production and Preview values of `REACT_APP_API_URL` before changing them.
   Production can leave this empty to use the existing route to the Railway
   production API. Preview must point to the separate staging API: if it is
   empty, it will use production instead. Redeploy Vercel after changing this
   setting, then check the Preview site's browser network requests to confirm
   they go to staging. Also confirm staging uses its own database and
   `SQUARE_ENVIRONMENT=sandbox`.

   Don't rely on unverified forwarded IP addresses when reviewing rate limits.

6. **Test and keep a way back.** Check login, registration and verification
   emails, products and images, basket and checkout. Make a small real payment,
   check the customer returns to the new site and the invoice shows as paid, then
   refund it. Changing the website address doesn't require changing
   `SQUARE_WEBHOOK_URL`; it must still exactly match the Square subscription.
   Keep the old Vercel address and hosting until everything is approved. If
   needed, restore the saved DNS and Railway/Vercel settings; DNS and redirects
   can take time to update.

The historical plans below may describe older hosts or shared test data; verify
current dashboard settings rather than treating those notes as deployment state.

## Historical P1 preparation: 11 November 2026

The agreed test-data configuration keeps the Vercel production address
`https://crafty-keep-sakes.vercel.app` and uses a same-origin `/api` rewrite to
`https://api-prd.craftykeepsakes.uk`. The repository rewrite is prepared but
has not been deployed or verified. The older progress log and runbook below
describe historical settings and should not be treated as confirmation of the
current deployment.

1. In Vercel project settings, remove `REACT_APP_API_URL` from the Production
   scope (or ensure it is empty), then deploy the updated `main` build. Keep the
   Preview setting for `dev.craftykeepsakes.uk` unchanged. The frontend reads the
   variable at build time; a redeploy is required.
2. Verify that `/api/v2/products` on the Vercel domain returns the Railway data,
   then test login, reload, logout, registration and verification email, images,
   basket and Square sandbox checkout. Confirm the payment returns to the
   intended frontend and Square's webhook marks the invoice paid. Check Railway's
   `CLIENT_URL`, `FRONTEND_URL`, and `VERIFICATION_FRONTEND_ORIGINS` without
   exposing their values; a shared backend may send payment returns to only one
   configured frontend.
3. This proxy can cause Cloudflare and the API to see Vercel proxy addresses
   instead of individual customers. Treat per-IP rate limiting as unverified and
   unsuitable as a live-production safeguard until the routing and trusted-client
   IP design are addressed. Do not trust client-supplied forwarding headers.
4. Preview and production currently share a Railway database containing test
   data. Isolate staging before real customer data is introduced. Keep the NAS
   available until the Railway cutover is verified and a rollback is agreed; do
   not delete services or data as part of this preparation.

## Priority 1: remove all dependencies on legacy tables (done)
Before migrating, the server must only use the `_v2` tables. This was done in this PR:

- **Login and verify-password** (`server/src/routes/v2/auth.ts`): removed the fallback to the old `users` table and the `AUTH_SOURCE` setting. Unknown emails now return 401 instead of 500.
- **Product queries** (`server/src/ts-common/product-queries.ts`): removed the `legacy` read source and the unused `createProductQuery` / `updateProductQuery`, which wrote to the old `products` table. Product reads use `products_v2` and `product_images_v2` only.
- **Encryption**: the AES helpers (`ts-common/helpers.ts`) only existed to read the old encrypted `users` rows, so they, `ENCRYPTION_KEY` and the key and repair scripts were removed. `_v2` data is not encrypted.
- **Admin script**: `generate-user-insert.js` only writes `users_v2` rows. The `:legacy` npm script is gone.
- **Config**: removed the unused `*_API_SOURCE` variables from `.env.example` and `docker-compose.nas.yml`.

A search of `server/src` and `server/scripts` finds no references to `users`, `products`, `product_images`, `invoices`, `sales`, `audit_logs`, `discount_codes` or `login_attempts`. Only the schema script's `_v2` tables are needed, so Railway starts with a clean database.

## Progress log

**Last updated 2026-11-02.**

Update (2026-11-02): Phases B, C, D and E pass on Railway through `api-prd.craftykeepsakes.uk` and `dev.craftykeepsakes.uk`.
- `CORS_ORIGIN` on Railway includes `https://dev.craftykeepsakes.uk`.
- Vercel: a `dev` Git branch builds a Preview with `REACT_APP_API_URL=https://api-prd.craftykeepsakes.uk` (Preview scope only), and `dev.craftykeepsakes.uk` is assigned to that branch (grey-cloud CNAME in Cloudflare). Production still uses the `/api` rewrite to the NAS. Vercel standard protection redirects `manifest.json` to SSO on previews, a harmless console error.
- Tested in the browser: login, session refresh, logout (the `auth_token` cookie is set for `api-prd`), product create and edit with a MinIO image, basket and checkout, admin pages, notifications.
- Square sandbox on Railway: `PAYMENTS_PROVIDER=square` with a second sandbox webhook subscription for `api-prd`. Checkout redirected to Square, and the invoice flipped to paid with a notification. A 401 `UNAUTHORIZED` from Square means a mistyped access token. The declined-card path is covered by server tests (the hosted sandbox page would not decline), so repeat it with a real declined card at go-live.
- Cloudflare Events show only inbound scanner traffic blocked, nothing on the webhook.
- Remaining: client agreement on the domain, secret rotation, the section 12 wipe, cutover (Phase F), the client-domain redirect.

Release flow: build on a feature branch, merge it into `dev` to test on `dev.craftykeepsakes.uk`, then merge the feature branch into `main` by PR (never `dev` into `main`). Afterwards merge `main` into `dev`. Railway deploys manually from `main`.

Earlier state (2026-11-01, end of day):

Working on Railway (all verified with curl or the local app):
- The API runs from `main` with the Dockerfile builder (`/server/Dockerfile`) at `crafty-keep-sakes-production.up.railway.app`. The pre-deploy `node scripts/apply-schema.js` runs on every deploy (`Applied phase1_schema_v2.sql: 24 tables`, `Roles: admin, customer`), and the health check path is `/health` (K3, C5).
- The API reaches the Railway MySQL over the private network (`mysql.railway.internal`). An admin user is seeded and `POST /api/v2/auth/login` works (cookie `HttpOnly; Secure; SameSite=Strict`).
- MinIO: the `MINIO_*` variables are set on the Railway API. Uploads go to the `images` bucket, are public-read, and the stored URL is the bucket public URL. `files.craftykeepsakes.uk` works for the image URLs.
- Cloudflare: `api-prd.craftykeepsakes.uk` (Railway, proxied, SSL Full (strict)) returns 200 for `/health` and `/api/v2/products` with `server: cloudflare`.
- Origin lock (K1, K4): a Cloudflare Transform Rule sets `X-Origin-Secret` on `api-prd`, and `ORIGIN_SECRET` is set on Railway. The direct `*.up.railway.app` URL now returns 403 except for `/health`, and the Square webhook paths are exempt (the webhook returns 404 `Payments are not enabled` until the Square variables are set, which proves it passes the guard). Cloudflare reserves header names starting with `x-cf-`.
- Local development: `npm run dev` uses `server/.env` (NAS). `npm run dev:railway` loads `server/.env.railway` (gitignored, template `.env.railway.example`) and sets `ALLOW_REMOTE_DB=1`. The server logs `Database target: ...`, and refuses a non-local `DB_HOST` outside production without `ALLOW_REMOTE_DB=1` (K5). Verified: login, product create with image upload, and user update and delete against Railway.
- Fixes made on the way: the login handler never wrote `users_v2.last_login_at` (behind the 3 failing server tests, now all pass), and the redundant client `POST /api/v2/audit` was removed because the server writes audit events itself.

NAS (still the live API):
- `api.craftykeepsakes.uk` and `api-dev.craftykeepsakes.uk` are two published routes on the same Cloudflare tunnel (`cks-api`), both verified returning 200. `api-dev` is the fallback and test-data API. The Vercel client still reaches the NAS through the `/api` rewrite in `client/vercel.json`, so nothing the client uses has changed.
- The NAS runs the old build: no `/health`, no origin guard, uploads on local disk. Before rebuilding it, run `npm run db:apply-schema` against its DB (it needs `invoice_views_v2`, `notifications_v2`, `reviews_v2`), and check its `DB_HOST` passes the K5 guard or set `NODE_ENV=production`.
- The tunnel shows 530 for both hostnames whenever the NAS or its `cloudflared` container is off.

Not yet done, in suggested order:
1. Done: `CORS_ORIGIN` on Railway (every origin that calls the API, comma-separated, no spaces, no trailing slash).
2. **Client domain.** Plan: keep the app and API on `craftykeepsakes.uk`, and redirect `craftykeepsakestorbay.co.uk` to it at go-live (section 11 "Client domain"). Confirm with the client that they agree, and that their DNS provider (phase8) supports pointing the apex and `www` at Vercel or a redirect.
3. Done (2026-11-02), Phase D: browser test from `dev.craftykeepsakes.uk` (or another `craftykeepsakes.uk` subdomain) against `api-prd`. More testing is planned, so the clean-up wipe (below) is the last step before go-live.
4. Done (2026-11-02), Phase E: Square sandbox on Railway (second webhook subscription, `SQUARE_WEBHOOK_URL` on `api-prd`).
5. Set `MINIO_PUBLIC_URL=https://files.craftykeepsakes.uk/images` on Railway before any real product is added, because full URLs are stored in the DB.
6. **No data move.** Everything in the NAS and Railway databases so far is mock data, so Railway starts clean. No image migration is needed either.
7. **Wipe the Railway test data, as the very last step before go-live** (section 12): the test products, product images, audit events and anything else created while testing, plus the test files in the `images` bucket. Keep the admin user and the roles.
8. Cutover (Phase F): repoint `api` to Railway, keep `api-dev` on the NAS as the fallback, then remove the `up.railway.app` domain, the Vercel `/api` rewrite and the unused TCP proxy.
9. Housekeeping: rotate the secrets that were exposed during setup (`JWT_SECRET`, the NAS DB password, `ENCRYPTION_KEY`, the Cloudflare tunnel token, the Square sandbox keys, the MinIO access key), delete the `CHANGELOG_PAT` secret, remove the test product and its image, and keep real secret values out of chat and logs.

Earlier status (2026-10-13):
- A MinIO template has been added to the Railway project. Nothing uses it yet (section 6).
- Cloudflare, domain, SSL and dev/prod separation are planned and documented (sections 7 and 8). No DNS, `.env` or Vercel changes have been made.
- An end-to-end review was done. Gaps are in section 9, split into service configuration and code changes.
- Whether the MySQL service and API variables below have been completed is not recorded here. Confirm in the Railway dashboard and update this log.

Done (as of 2026-10-12):
- [x] Server no longer depends on any legacy table (Priority 1).
- [x] Schema script and runner fixed and tested against the NAS database.
- [x] Railway project created from the repo. The build now works with `railway.json` (Dockerfile build from the repo root, no Root Directory).

Where it stopped: the build succeeds, then the deploy crashes on missing environment variables. The MySQL service has not been added yet, so the `DB_*` reference variables have nothing to point at.

Likely causes, in order:
1. `JWT_SECRET` is missing. In production the server throws at start unless it is set and at least 16 characters (`server/src/ts-common/jwt-secret.ts`). This is a certain crash if it is unset.
2. `DB_*` variables are missing. The pre-deploy schema step (`node scripts/apply-schema.js`) fails without them, so the deploy never starts.

Next steps, in order:
1. In the Railway project, add **New > Database > MySQL**.
2. On the API service, add variables:
   - `DB_HOST=${{MySQL.MYSQLHOST}}`, `DB_PORT=${{MySQL.MYSQLPORT}}`, `DB_USER=${{MySQL.MYSQLUSER}}`, `DB_PASSWORD=${{MySQL.MYSQLPASSWORD}}`, `DB_DATABASE=${{MySQL.MYSQLDATABASE}}` (if the MySQL service is named differently, use that name instead of `MySQL`)
   - `JWT_SECRET` set to a long random string, or the current NAS value to keep sessions valid
   - `CORS_ORIGIN` set to the site's public URL
   - `NODE_ENV=production`
3. Redeploy. The deploy logs should show `Applied phase1_schema_v2.sql: 24 tables` and `Roles: admin, customer`, then `Server running on port <n>`.
4. Generate a public domain and check `/api/v2/products` returns 200.
5. Create the first admin (section 1, "First admin and sample data").
6. Then continue with images (section 3), the client (section 4) and the data move (section 5).

## 0. Create the Railway project and link the repo

Do this first. The most common failure is setting the service's **Root Directory** to `/server`.

**Do not set a Root Directory.** [`server/Dockerfile`](../server/Dockerfile) is written to build from the repository root (its first line says so). It copies both `server/...` and `client/public/images`, and the image folder lives outside `server/`. With Root Directory set to `/server`, Railway only sees that folder, so `COPY server/package*.json` and `COPY client/public/images` fail and the build errors out.

1. In Railway, **New Project > Deploy from GitHub repo**, and pick `CFisher46/crafty-keep-sakes`. Authorise the Railway GitHub app for the repo if it isn't listed.
2. Add the database: **New > Database > MySQL** in the same project. This is the `MySQL` service the variable references below point to.
3. Open the API service (the one created from the repo) and set:
   - **Settings > Source > Root Directory:** leave empty (the repo root).
   - **Builder and Dockerfile path:** set by [`railway.json`](../railway.json) in the repo root (`builder: DOCKERFILE`, `dockerfilePath: server/Dockerfile`), so nothing needs setting in the dashboard. Railway only auto-detects a Dockerfile at the root. Without this file it uses Railpack on the repo root, which fails with `No start command detected`. If the build log still starts with `Railpack`, the file was not picked up: check it is on the branch Railway deploys, or set `RAILWAY_DOCKERFILE_PATH=server/Dockerfile` as a service variable, or choose Dockerfile under **Settings > Build**.
   - **Settings > Networking > Generate Domain** to get the public URL. Railway injects `PORT`, and the server reads it, so no port needs setting.
   - **Pre-deploy command:** `node scripts/apply-schema.js` is also set in `railway.json` (see Create the schema below). It needs the `DB_*` variables from section 2, so set them before the first deploy or the deploy fails on the missing database settings.
   - **Variables:** everything in section 2.
4. Watch paths (`/server/**` and `/client/public/images/**`) are also in `railway.json`, so docs-only commits do not trigger a deploy.
5. Deploy and read the **Build Logs** and **Deploy Logs**.

### If it still fails
| Symptom in the log | Cause |
|--------------------|-------|
| `COPY server/package*.json: not found` or `client/public/images: not found` | Root Directory is set. Clear it |
| `Railpack ... No start command detected` (or `Nixpacks was unable to generate a build plan`) | The Dockerfile is not being used. Make sure `railway.json` is on the deployed branch, or set `RAILWAY_DOCKERFILE_PATH=server/Dockerfile` |
| Build passes but the deploy is "crashed" with `ECONNREFUSED` or `ENOTFOUND` | `DB_*` variables missing or wrong. Use the reference variables in section 2 |
| `JWT_SECRET` or other missing-variable errors at start | Add the variable in section 2 |
| Healthy deploy but the site shows 502 | The domain was generated for the wrong port. Remove it and generate again, or check that the app logs `Server running on port <n>` |

## 1. Database

### Schema source of truth
[`server/scripts/migrations/phase1_schema_v2.sql`](../server/scripts/migrations/phase1_schema_v2.sql) creates all 24 `_v2` tables and seeds the `admin` and `customer` roles.
It was compared with the live database and with every SQL statement in `server/src`. Tables, columns and enum values all match, including:

- `invoices_v2.tracking_info` and the `billing_*` columns
- the blog tables (`blog_posts_v2`, `blog_post_views_v2`, `blog_post_images_v2`, `blog_post_comments_v2`, `blog_post_reactions_v2`)
- `invoice_views_v2`, `notifications_v2` and `reviews_v2`, added after the first 21 tables
- `payments_v2`, which the Square integration writes to (`provider`, `provider_ref`, `event_type`)

Re-run this comparison before migrating if the schema or queries have changed since.

### Do not migrate
The live database also contains tables the server no longer uses. Leave these out of Railway:

- `audit_logs`, `discount_codes`, `login_attempts`, `sales`
- `users_legacy_archive`, `products_legacy_archive`, `product_images_legacy_archive`, `invoices_legacy_archive`
- `server/scripts/archive-legacy-tables.sql` is only for the old database and is not needed
- No server code reads these tables any more (see Priority 1)

### Optional: connect to the Railway MySQL from your laptop
Railway's MySQL is only reachable on the private network (`mysql.railway.internal`) by default. To run scripts from your laptop, use the public TCP proxy:

1. In Railway, open the MySQL service and go to **Settings > Networking > TCP Proxy**. Enable it for port `3306`. Railway gives you a public host and port, for example `<name>.proxy.rlwy.net:12345`.
2. Open the service's **Variables** tab and note `MYSQLUSER`, `MYSQLPASSWORD`, `MYSQLDATABASE` (usually `railway`) and `MYSQL_PUBLIC_URL`. The public URL already contains the proxy host and port.
3. Install a client if you don't have one: `brew install mysql-client` (or use the Railway CLI below).
4. Test the connection:
   `mysql -h <proxy-host> -P <proxy-port> -u root -p --database railway`
   Enter `MYSQLPASSWORD` when prompted. Run `SELECT 1;` to confirm.

Alternative: install the Railway CLI (`brew install railway`), run `railway login`, `railway link`, then `railway connect MySQL`. It opens a `mysql` shell through the proxy without handling the host or port yourself.

Notes:
- The proxy is open to the internet and protected only by the password. Keep it enabled for the setup and data import, then **disable it** afterwards. The API on Railway uses the private address.
- Never commit the password or `MYSQL_PUBLIC_URL`. Use your shell or an untracked env file.
- The proxy counts as egress traffic on Railway, so avoid leaving large imports running repeatedly.

### Create the schema
The schema script is many statements, and Railway's web query editor only runs one statement at a time (pasting the file fails with a syntax error at the second `CREATE TABLE`). Use one of these instead.

**Option A (recommended, no egress): run it inside Railway.** The API image includes the runner (`server/scripts/apply-schema.js`) and the schema. `railway.json` sets the API service's pre-deploy command to `node scripts/apply-schema.js` (it can also be set under **Settings > Deploy > Pre-deploy Command**). Every deploy then applies the schema over Railway's private network using the service's `DB_*` variables. It is safe to repeat because every statement is `IF NOT EXISTS` or an upsert. The deploy fails if the schema fails. Check the deploy logs for `Applied phase1_schema_v2.sql: 24 tables` and `Roles: admin, customer`.

**Option B: from your laptop through the TCP proxy.** The schema setup sends a few KB out of Railway, so the egress cost is negligible. Egress only matters for large exports or leaving the proxy open. From `server/`:
`DB_HOST=<proxy-host> DB_PORT=<proxy-port> DB_USER=root DB_PASSWORD=<password> DB_DATABASE=railway npm run db:apply-schema`
or with the `mysql` client:
`mysql -h <proxy-host> -P <proxy-port> -u root -p railway < server/scripts/migrations/phase1_schema_v2.sql`

**Option C: the web editor.** Paste and run each `CREATE TABLE` block and the final role insert one at a time, in file order (24 tables, then the roles). Slow and easy to get wrong.

After applying it:
1. `SHOW TABLES;` should list 24 `_v2` tables on a fresh database.
2. `SELECT code FROM roles_v2;` should show `admin` and `customer`. Registration relies on `customer`.

### First admin and sample data
- A fresh database has no users, and self-registration only creates customers, so the first admin is created by hand.
- On your laptop, in `server/`, generate the SQL. It needs no database connection:
  `npm run user:generate-insert -- --email you@example.com --password '<strong password>' --firstName Chris --lastName Fisher --role admin`
- The output is three independent statements, separated by `-- next statement`, with no session variables. Paste and run them **one at a time, in order**, in Railway's MySQL **Data / Query** tab (or all at once with the `mysql` client or the schema runner's connection).
- Check it: `SELECT u.email, r.code FROM users_v2 u JOIN user_roles_v2 ur ON ur.user_id = u.id JOIN roles_v2 r ON r.id = ur.role_id;` should show your email with `admin`.
- Then log in on the site. Change the password after first login if you used a temporary one.
- If a statement fails part way, running the first one again fails with a duplicate email. Run `DELETE FROM users_v2 WHERE email = '<email>';` (this also removes dependent rows) and start again.
- Optional: `npm run seed:products:v2` loads sample products and categories. It reads the `DB_*` variables, so point them at the proxy for the run:
  `DB_HOST=<proxy-host> DB_PORT=<proxy-port> DB_USER=root DB_PASSWORD=<password> DB_DATABASE=railway npm run seed:products:v2`

## 2. API service

Settings to set on the Railway service:

| Variable | Notes |
|----------|-------|
| `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_DATABASE` | Use Railway reference variables, e.g. `${{MySQL.MYSQLHOST}}`, `${{MySQL.MYSQLPORT}}`, `${{MySQL.MYSQLUSER}}`, `${{MySQL.MYSQLPASSWORD}}`, `${{MySQL.MYSQLDATABASE}}`. This uses the private address, not the proxy |
| `JWT_SECRET` | Required. Reuse the current value to keep existing sessions valid |
| `CORS_ORIGIN` | The public URL of the site |
| `NODE_ENV` | `production` |
| `PORT` | Railway normally provides this |
| `CLIENT_URL` | The public site URL. Square redirects customers back to `/payments/result` on it. Defaults to the first `CORS_ORIGIN` |
| `PAYMENTS_PROVIDER` | `square`. Empty turns payments off. `mock` is refused when `NODE_ENV=production` |
| `SQUARE_ENVIRONMENT` | `sandbox` (default) until going live, then `production` |
| `SQUARE_SANDBOX_ACCESS_TOKEN`, `SQUARE_SANDBOX_LOCATION_ID`, `SQUARE_SANDBOX_WEBHOOK_SIGNATURE_KEY` | Sandbox credentials. Set these first, as on the NAS |
| `SQUARE_PRODUCTION_ACCESS_TOKEN`, `SQUARE_PRODUCTION_LOCATION_ID`, `SQUARE_PRODUCTION_WEBHOOK_SIGNATURE_KEY` | Live credentials. Only needed when `SQUARE_ENVIRONMENT=production`. Never put them in a local `.env` |
| `SQUARE_WEBHOOK_URL` | Exactly the URL in the Square webhook subscription (`https://api.craftykeepsakes.uk/api/v2/payments/webhook`). The signature check fails if it differs |

`ENCRYPTION_KEY` and the `*_API_SOURCE` variables are no longer read; leave them off Railway. Mark all the secrets above as Railway secrets, and see the README "Payments" and "Going live" sections for the Square steps.

### Database connection
`server/src/ts-common/database.ts` creates the pool from the `DB_*` variables only. If Railway's MySQL requires TLS or a connection limit, that needs adding there.

## 3. Images

Product and blog images are stored on disk, not in the database. Only the paths are in MySQL.

- Blog uploads go to `client/public/images/blog`, and product images go under `client/public/images`.
- The NAS compose file mounts a volume at `/app/client/public/images`.
- On Railway, attach a volume at the same path. Without it, uploaded images disappear on every deploy.
- Existing NAS images are mock data and are not copied.

## 4. Client

- Point the client's `REACT_APP_API_URL` at the new API URL.
- Make sure the API's `CORS_ORIGIN` matches the client's URL, because auth uses cookies (`credentials: include`).
- In production the auth cookie is `secure`, so both sides must be served over HTTPS.

## 5. Data move (not needed: only mock data exists, see section 12)

Skip this section. It is kept for reference in case real data ever needs moving.
Export from the NAS database and import into Railway after the schema is created. Do it in this order so foreign keys are satisfied:

1. `roles_v2`, `users_v2`, `user_roles_v2`, `customer_profiles_v2`
2. `categories_v2`, `products_v2`, `product_categories_v2`, `product_images_v2`
3. `baskets_v2`, `basket_items_v2`, `orders_v2`, `order_items_v2`
4. `invoices_v2`, `invoice_views_v2`, `invoice_items_v2`, `payments_v2`
5. `blog_posts_v2`, `blog_post_views_v2`, `blog_post_images_v2`, `blog_post_comments_v2`, `blog_post_reactions_v2`
6. `reviews_v2`
7. `notifications_v2`, `audit_events_v2`

`invoice_views_v2`, `notifications_v2` and `reviews_v2` are easy to forget: without them, admin "new invoice" highlighting, notification history and customer reviews start empty.

## 6. Object storage (MinIO) — adapter built, not yet verified end to end

The server can now store product and blog images in MinIO (`server/src/ts-common/image-storage.ts`). It is off unless `MINIO_ACCESS_KEY`, `MINIO_SECRET_KEY`, an endpoint and `MINIO_PUBLIC_URL` are all set; otherwise images are written to disk as before (tests always use disk).

| Variable | Notes |
|----------|-------|
| `MINIO_PRIVATE_ENDPOINT` | `host:port` on Railway's private network. Only resolves inside Railway |
| `MINIO_ENDPOINT` | Optional override that wins over the private endpoint. Use a public proxy or URL for local testing |
| `MINIO_ACCESS_KEY`, `MINIO_SECRET_KEY` | A dedicated access key, not the root credentials |
| `MINIO_BUCKET` | Defaults to `images` |
| `MINIO_PUBLIC_URL` | Required. The base URL browsers load images from. The stored DB value is `<MINIO_PUBLIC_URL>/<file>` (blog images under `blog/`), which fits the 1024-character columns |

The bucket must allow public read for browsers to load the stored URLs (planned at `files.craftykeepsakes.uk`). Images already stored as `/images/...` keep working from disk until they are migrated. Remaining before this is done: test an upload against the real bucket, a read-only public policy, and migrating existing paths.

Notes from the original plan:

- Keep API to MinIO traffic on the private network (`*.railway.internal`). Do not use the public proxy from the API.
- Never expose the MinIO console port (9001) publicly. Use it only through a temporary public domain or the Railway CLI, and remove it afterwards.
- Create a bucket for images and use a dedicated access key for the API, not the root credentials.
- Uploads should go through the API, which then writes to MinIO. Cloudflare's free plan limits proxied request bodies to 100 MB.
- If browsers load images directly, make only a read-only bucket or prefix public and serve it from `files.craftykeepsakes.uk` (see section 7). Otherwise have the API stream or presign them.
- Presigned URLs are signed for a specific host, so sign them against the public hostname that clients will actually use.
- When this is adopted, section 3 (disk volume) is replaced, and the image paths already stored in MySQL need a migration or a path-to-URL mapping.
- Dev and prod must use separate buckets (or separate MinIO services) and separate credentials.

## 7. Cloudflare, domains and SSL — planned, not yet in use

Goal: Cloudflare in front of Vercel (frontend) and Railway (API) acting as DNS and WAF. Nothing is moved yet. This is the runbook for when we do.

### Hostnames

| Hostname | Points to | Notes |
|----------|-----------|-------|
| `craftykeepsakes.uk`, `www` | Vercel | Add both under the Vercel project's Domains settings |
| `api.craftykeepsakes.uk` | NAS (Cloudflare Tunnel `cks-api`) until cutover, then Railway API | Stays on the NAS until cutover. Do not repoint it early |
| `api-prd.craftykeepsakes.uk` | Railway API service | Railway-behind-Cloudflare test hostname, set up first with DNS only, then proxied |
| `api-dev.craftykeepsakes.uk` | NAS (same tunnel `cks-api`, second published route) | Fallback and test-data API. Verified 2026-11-01. Add it to the NAS `CORS_ORIGIN` if browsers call it directly |
| `files.craftykeepsakes.uk` | Railway MinIO (bucket) service | Stable public image URL. Set `MINIO_PUBLIC_URL=https://files.craftykeepsakes.uk/images` before real data, because the DB stores full URLs |

For dev/prod separation, reserve a parallel set (for example `dev.`, `api-dev.`, `files-dev.`) and use separate Railway environments.

### SSL: avoiding conflicts

Vercel and Railway each issue their own certificate for their own hostname. Conflicts come from Cloudflare's SSL mode and from enabling the proxy too early.

1. Set Cloudflare SSL/TLS mode to **Full (strict)**. Do not use Flexible, which causes redirect loops with both providers.
2. Add DNS records as **DNS only (grey cloud)** first:
   - Railway: CNAME `api` to the `*.up.railway.app` target, plus the `_railway-verify` TXT record shown in Railway.
   - Vercel: the records shown in Vercel. `www` is a CNAME to `cname.vercel-dns.com`. The apex uses an A record or CNAME flattening.
3. Wait until both dashboards show the domain as valid and the certificate as issued.
4. Switch the records to **Proxied (orange cloud)**. Leave "Always Use HTTPS" on and add no extra redirects at Cloudflare for these hosts.
5. Vercel discourages proxying its hostnames. It works in Full (strict), but it means two CDNs/WAFs. Recommended: proxy `api` and `files`, and decide separately whether to proxy the Vercel hostnames.

### Making the WAF see real traffic

Today `client/vercel.json` rewrites `/api/*` to `https://api.craftykeepsakes.uk`. That makes Vercel's servers the caller, so Cloudflare sees Vercel IPs and per-IP rules and rate limits are ineffective. When moving over:

- Set `REACT_APP_API_URL=https://api.craftykeepsakes.uk` in Vercel environment variables (read at build time by `client/src/api/apiPath.ts`) so browsers call the API directly.
- Set `CORS_ORIGIN` on the API to the site origin. Auth uses cookies with `credentials: include`.
- Both hosts share the registrable domain, so `SameSite` cookie behaviour should be fine. Confirm during testing.
- Remove the `/api` rewrite from `client/vercel.json` once verified.

### Locking the origin to Cloudflare

Railway has no IP allowlist, so the `*.up.railway.app` URL can bypass the WAF.

- Add a Cloudflare Transform Rule (Rules > Overview > Create rule > Modify Request Header) that sets a static request header `X-Origin-Secret` on requests where the hostname is `api-prd.craftykeepsakes.uk` (later `api.`). Cloudflare rejects header names starting with `x-cf-`, so do not use that prefix. Generate the value with `openssl rand -hex 32`.
- Set the same value as `ORIGIN_SECRET` on the Railway API. The middleware (`ts-common/origin-guard.ts`, built, K4) rejects other requests with 403, and is inactive while the variable is unset. `/health` and the Square webhook paths are exempt.
- Client IP (K1, built): only a request with the valid secret is trusted to have come through Cloudflare, so only then is `CF-Connecting-IP` used as `req.ip`. The rate limiters therefore see the real client. `trust proxy` stays at 1 for the non-Cloudflare case.
- Rollout order: deploy the code, add the Transform Rule, confirm `curl https://api-prd.../api/v2/products` still returns 200, then set `ORIGIN_SECRET` on Railway. Setting the variable before the rule exists locks you out (403), and the fix is to unset it.
- Remove or disable the generated `*.up.railway.app` domain once `ORIGIN_SECRET` is enforced.
- **Exempt the Square webhook** (`POST /api/v2/payments/webhook` and `/api/payments/webhook`) from the secret-header check, WAF challenges, bot fight mode and body-modifying rules. Square sends no secret header and calls from its own IPs. The route is protected by Square's HMAC signature over the raw body, so do not add any rule that rewrites or compresses the body. Rate limit it loosely, and never let it share the per-IP bucket used for logins.

### Suggested WAF baseline

- Managed rules enabled, and bot fight mode on.
- Rate limit `/api/auth/*` (login and registration) and checkout endpoints. Do not rate limit or challenge the Square webhook (see above).
- Cache rule for `files.*` images. Bypass cache for `api.*`.

### Cutover order

1. Add the Railway custom domain and verify it with the proxy off.
2. Turn the proxy on and set SSL to Full (strict).
3. Update `REACT_APP_API_URL`, `CORS_ORIGIN` and the secret header, then redeploy both sides.
4. Test login, basket, checkout (including a Square sandbox payment that marks the invoice paid via the webhook) and image loading end to end.
5. Turn off the NAS cloudflared tunnel (`docker-compose.nas.yml`) only after everything is verified.

### Rollback

Switch the affected DNS records back to DNS only, or repoint `api` to the NAS tunnel. Keep the NAS running until sign-off.

## 8. Local development vs production databases

Goal: local development keeps using the NAS database and never touches the production Railway database. That keeps the NAS database safe to add, change and wipe test data in, and keeps the production database free of test data. Only the production deployment uses the Railway database. No code change is needed for this, only configuration discipline. No `.env` changes have been made yet; this section is notes for the cutover.

### How it works today

- The API reads `DB_*` only from environment variables (`server/src/ts-common/database.ts`). `dotenv.config()` loads `server/.env` locally and never overrides variables that are already set.
- `server/.env` and `client/.env` are git-ignored, so each machine chooses its own database.
- On Railway, the `DB_*` variables are set in the service (reference variables to the Railway MySQL). There is no `.env` file in the image, so production always uses Railway's values.
- So: keep `DB_*` in `server/.env` pointing at the NAS, and never put Railway credentials there.

### Rules to keep them separate

- Do not run local code through `railway run` or `railway shell` and do not use `railway variables --kv > .env`. These inject Railway's `DB_*` into the local process, and because dotenv does not override, local would silently hit production.
- If the Railway MySQL TCP proxy is enabled for schema setup (section 1), use it only for that task, in a separate shell or client, and disable it afterwards. Never save its host or password in `server/.env`.
- Local `JWT_SECRET` must differ from the production one so local tokens are not valid in production.
- Do not commit credentials. `server/.env.example` should keep placeholders only.
- The NAS database must not be reachable from the internet. Local development reaches it over the LAN or VPN.

### Frontend: which API a build calls

The Vercel deployment is only the frontend. It reaches the Railway database indirectly, through whichever API `REACT_APP_API_URL` points to (or the `/api` rewrite in `client/vercel.json`, which is currently hard-coded to `api.craftykeepsakes.uk`).

- In Vercel, scope `REACT_APP_API_URL` per environment: **Production** to the production API, **Preview** and **Development** to a non-production API (or the NAS-backed one).
- Local `client/.env` should use `http://localhost:3001`, so `npm start` talks to the local API and therefore the NAS database.
- The hard-coded rewrite in `client/vercel.json` applies to every Vercel deployment including previews, so previews would hit the production API and the Railway database. Remove it, or replace it with per-environment config, as part of the cutover in section 7.
- Set `CORS_ORIGIN` separately per API environment.

### Open items for the dev/prod split

- Decide what Preview deployments should use: a second Railway environment with its own MySQL, or the NAS.
- Decide whether the NAS API remains as the long-term dev backend or is retired after cutover. If it stays, it also needs its own bucket or volume for images (section 6).
- Add a startup log or guard that prints the DB host (never the password) and refuses to start with `NODE_ENV=development` if the host matches the Railway MySQL host. This would catch accidental use of production from a laptop.

## 9. Review findings: gaps to close before cutover

Found in an end-to-end review. Split into **service configuration** (dashboards, DNS, env vars, no repo change) and **code changes** (a PR in this repo). Nothing here has been done yet.

### A. Service configuration (no code change)

| # | Gap | Action |
|---|-----|--------|
| C1 | **No backups for the Railway MySQL.** Once real orders exist it is the only copy | Enable Railway volume backups on the MySQL service if the plan supports it, and take a manual `mysqldump` right after the clean-up wipe and before launch. Record where dumps are kept and test one restore |
| C2 | **Cutover timing** | There is no data to move, so no write freeze is needed for a data import. Still pick a quiet time, switch DNS and `REACT_APP_API_URL`, and keep the NAS as the rollback. **Payments:** if the NAS has any real unpaid invoices with a recent `payment_link_created` row in `payments_v2`, let them settle first. A Square webhook that reaches Railway for an invoice that only exists on the NAS finds no invoice. If the webhook URL changes, update `SQUARE_WEBHOOK_URL` and the Square subscription together |
| C3 | **`CORS_ORIGIN` is a comma-separated list** (`app.ts` splits on `,`) | Set it to every real origin, for example `https://craftykeepsakes.uk,https://www.craftykeepsakes.uk`, not a single URL. Set separately per Railway environment |
| C4 | **Cookie behaviour once the browser calls `api.` directly.** The auth cookie is `httpOnly`, `secure` in production and `sameSite: 'strict'` with no `domain` (`routes/v2/auth.ts`). `api.craftykeepsakes.uk` and `www.craftykeepsakes.uk` are same-site, so this works | It will **not** work from `*.vercel.app` preview URLs, because they are cross-site to the API and the cookie is dropped. Test logins on the real domain only, or give previews a subdomain of `craftykeepsakes.uk` (for example `dev.`) |
| C5 | **Railway deploy health** | After the code change in K3, set the health check path on the Railway service (or in `railway.json`) so a failing deploy is not promoted and rollback works |
| C6 | **Local runs of `apply-schema.js`** read `DB_*` from `server/.env`. If that ever held Railway values, a local run would change production | Same rule as section 8: `server/.env` stays on the NAS. The script is safe to repeat (see K2) but should still never run against production by accident |
| C7 | **Stale `*.up.railway.app` domain** | Remove it once the custom domain works and the origin secret header is enforced (section 7) |
| C8 | **Images baked into the Docker image and mounted as a volume at the same path.** A Railway volume mounted at `/app/client/public/images` hides the files baked in at build time | Seed the volume by copying the NAS files in (section 3), or skip the volume by moving to MinIO (section 6). Do not rely on the baked-in copy once a volume is attached |

### B. Code changes (repo PRs)

| # | Change | Why |
|---|--------|-----|
| K1 | **Fix `trust proxy`** (also keep the Square webhook out of the shared limiter buckets). `app.set("trust proxy", 1)` in `server/src/app.ts` assumes one proxy. With Cloudflare then Railway there are two hops | Otherwise `req.ip` is a Cloudflare address and the auth, register and failed-login rate limiters share a bucket across all users. Use the real client IP (`CF-Connecting-IP`, trusted only when the origin secret header is valid) as the limiter key, or raise the hop count. Add a test |
| K2 | **Schema runner repeatability: no change needed.** All 24 tables use `CREATE TABLE IF NOT EXISTS` and the roles seed uses `ON DUPLICATE KEY UPDATE`, so the pre-deploy command is safe on every deploy | Keep it that way. Any future schema change must be additive and idempotent, or it will block every deploy |
| K3 | **Add a health endpoint** (for example `GET /health` that checks the DB with `SELECT 1`) | Needed for C5. Keep it out of the rate limiters and the auth |
| K4 | **Origin secret header middleware** (reject `api.*` requests without the Cloudflare-set `X-Origin-Secret`, value from a Railway variable) | Section 7. Exempt `/health` so Railway's checks pass, and the Square webhook paths (`/api/payments/webhook`, `/api/v2/payments/webhook`), which carry no secret header |
| K5 | **Startup guard for the DB host** (log host only, never the password; refuse to start in non-production if the host is the Railway MySQL host) | Section 8. Prevents local use of the production DB |
| K6 | **Remove or replace the `/api` rewrite in `client/vercel.json`** and move to per-environment `REACT_APP_API_URL` | Sections 7 and 8. Previews must not call the production API |
| K7 | **MinIO storage adapter** replacing disk writes in `image-upload.ts` / `upload-images-directory.ts`, plus an image-path migration for existing rows | Section 6. Larger piece of work, do it as its own PR |
| K8 | **Explicit cookie settings reviewed** if previews or a different parent domain are ever needed (`sameSite`, `domain`) | C4. Only change if the testing in C4 shows a problem |

### Order of work

1. Code PRs that are safe before any move: K1, K3, K4 (inactive until the variable is set), K5, K6 (behind per-environment config).
2. Service configuration that does not affect production: C1, C3, C5, and the Cloudflare DNS-only records from section 7.
3. Dry run on a second Railway environment (dev) with a copy of the NAS data, including C4 and the WAF rules.
4. Production cutover with C2, then C7.
5. K7 (MinIO) separately, after the move is stable.

## 10. Checklist
- [x] Railway project created from the repo with Dockerfile path `/server/Dockerfile`
- [x] Railway MySQL created
- [x] Schema script applied, 24 `_v2` tables present (pre-deploy runs it every deploy)
- [x] `roles_v2` has `admin` and `customer`
- [x] First admin user created
- [x] API variables set
- [ ] Payment variables set (`PAYMENTS_PROVIDER=square`, `SQUARE_ENVIRONMENT=sandbox`, `SQUARE_SANDBOX_*`, `SQUARE_WEBHOOK_URL`, `CLIENT_URL`)
- [ ] Square webhook URL still matches `SQUARE_WEBHOOK_URL` after the move; a sandbox payment flips the invoice to paid on Railway
- [ ] No pending Square payment links on the NAS at cutover (only matters if the NAS has real invoices)
- [ ] Square webhook exempted from the origin-secret check and WAF rules
- [ ] Image volume attached and files copied
- [ ] Client points at the new API and CORS matches
- [ ] Login, registration, shop, basket, checkout and blog checked on the new environment
- [ ] TCP proxy (if enabled) disabled once setup and data import are done
- [ ] NAS left running until Railway is verified
- [x] MinIO bucket, access key and private-network connection set up (no image migration needed, mock data only)
- [x] Railway custom domain (`api-prd`, `files`) verified, then proxied with SSL mode Full (strict)
- [ ] (Planned) Vercel domains added; `REACT_APP_API_URL` and `CORS_ORIGIN` updated; `/api` rewrite removed
- [x] Origin secret header enforced; `*.up.railway.app` bypass closed (domain can now be removed)
- [ ] (Planned) WAF baseline and rate limits applied
- [ ] (Planned) Local `server/.env` confirmed to point at the NAS DB with a separate `JWT_SECRET`, and Railway credentials absent from local files
- [ ] (Planned) Vercel `REACT_APP_API_URL` scoped per environment (Production vs Preview/Development)
- [ ] (Planned) Dev/prod split reviewed across domains, environments, buckets and credentials
- [ ] (Planned) Config: Railway MySQL backups enabled, a dump taken after the clean-up wipe, restore tested (C1)
- [ ] (Planned) Config: cutover time agreed (C2)
- [ ] (Planned) Last step before go-live: Railway test data wiped (section 12)
- [ ] (Planned) Config: `CORS_ORIGIN` lists apex and `www`; login tested on the real domain (C3, C4)
- [ ] (Planned) Config: image volume seeded or replaced by MinIO (C8)
- [x] Code: `trust proxy` / client IP fix for rate limiters (K1) and origin secret middleware (K4), built and inactive until `ORIGIN_SECRET` is set (section 7)
- [x] Code: DB host startup guard (K5), built (`ts-common/db-target.ts`, `ALLOW_REMOTE_DB=1` set by `npm run dev:railway`)
- [x] Code: `/health` endpoint (K3), built. It is also set as the Railway health check path in `railway.json` (C5); confirm the dashboard shows `/health` after the first deploy
- [x] Code: MinIO storage adapter (K7). Image path migration is not needed

## 11. Switchover test plan (temporary)

Temporary runbook for proving Railway works end to end before `api.craftykeepsakes.uk` is repointed. Remove or fold into section 10 once the cutover is done. The NAS stays the live API throughout. Test against a temporary hostname such as `api-prd.craftykeepsakes.uk`, never the live `api.` name, until phase E.

### Is MinIO needed now?
Yes, and it is connected. Uploads on Railway go to the `images` bucket (adapter in `ts-common/image-storage.ts`, `MINIO_*` variables set). Existing NAS images are mock data and will not be migrated.

### Client domain (plan, to confirm with the client)
The client owns `craftykeepsakestorbay.co.uk`, which currently serves their existing site from `103.169.142.6` (DNS at `ns0/1/2.phase8.net`, with something Cloudflare-like in front of the site). We do not control that DNS.

**Plan:** run the app and API on `craftykeepsakes.uk`, which we control, and redirect the client's domain to it at go-live.
- App: `craftykeepsakes.uk` and `www` on Vercel. API: `api.craftykeepsakes.uk` (`api-prd` until cutover). Images: `files.craftykeepsakes.uk`. All same-site, so the `sameSite: strict` cookie works with no code change, and Cloudflare, the origin lock and the WAF already apply.
- Test hostname for Phase D: a subdomain of `craftykeepsakes.uk` such as `dev.craftykeepsakes.uk`, pointed at a Vercel build with `REACT_APP_API_URL=https://api-prd.craftykeepsakes.uk`.
- The client's current site is untouched until go-live.

**Redirect at go-live (needs the client's DNS provider):**
1. Add `craftykeepsakestorbay.co.uk` and `www` as domains on the Vercel project, set to redirect (301) to `craftykeepsakes.uk`. Vercel then shows the DNS records needed.
2. The provider at phase8 changes the apex and `www` records to those values (no nameserver move). Lower the TTL a day before.
3. Leave their MX/TXT (email) records alone.
4. Rollback: restore the old apex and `www` records (`103.169.142.6`). Keep the old hosting running until sign-off.

**Registrar:** the client's domain is with names.co.uk, whose panel supports A, CNAME and TXT records plus service records, so the Vercel record approach above works without moving nameservers. Before relying on it, confirm in the panel which nameservers the domain uses (currently `ns0/1/2.phase8.net`) and that the DNS panel is the authoritative one. After a change, check with `dig +short A craftykeepsakestorbay.co.uk`. If the DNS is hosted elsewhere, make the change there.

**Findings (2026-11-02):** the panel shows no nameserver setting, and the live NS records are `ns0/1/2.phase8.net`, which looks like names.co.uk's own DNS (MX is `fwd0/1/2.hosts.co.uk`, their mail forwarding), so the panel's records are probably authoritative. Prove it before go-live by adding a harmless TXT record (for example `cks-test`) and checking `dig +short TXT cks-test.craftykeepsakestorbay.co.uk`, then delete it. The domain also has a `canva-domain-verify` TXT record, so the current site is probably hosted on Canva: keep that TXT and the MX records, change only the apex and `www` records, note the old values first, and unlink the domain in Canva once the new records are live.

**To confirm with the client before relying on this:**
- They agree customers will see `craftykeepsakes.uk` as the address, rather than their own domain.
- The phase8 provider can change the apex and `www` records to point at Vercel (an apex needs an A or ALIAS/ANAME record, and some providers cannot do that), or can do a redirect another way (for example a URL forward to `https://craftykeepsakes.uk`, which is simpler but does not keep paths).
- Who is allowed to request DNS changes, and the lead time.
- SEO: the 301 passes most ranking over but the old results take time to update. Consider adding the new domain in Google Search Console.

**Phase 2 (after go-live): make the client domain the main address.** names.co.uk appears to support external nameservers. Once the site is live on `craftykeepsakes.uk`, redirecting and working, move the client domain's nameservers to a Cloudflare zone and switch the public address to `craftykeepsakestorbay.co.uk`. Steps: confirm names.co.uk allows custom nameservers; add the zone in Cloudflare and copy every existing record first (MX, the Canva TXT, anything else) so email is not interrupted; change the nameservers at names.co.uk; create `api`, `files` and the app records on the new zone (Railway custom domains, grey cloud first, then proxied) and re-create the `X-Origin-Secret` rule, SSL Full (strict) and WAF rules; update `CORS_ORIGIN`, `CLIENT_URL`, `SQUARE_WEBHOOK_URL`, `MINIO_PUBLIC_URL`, `REACT_APP_API_URL` and the Square subscription; add the apex and `www` in Vercel; then reverse the redirect so `craftykeepsakes.uk` forwards to the client domain. Stored image URLs embed the files hostname, so decide the `files` hostname before real products are added, or plan a rewrite of `product_images_v2.image_path` and `blog_post_images_v2.image_url`. No code change is expected.

**If this is redesigned later** (client domain as the main address): put the API on a subdomain of that domain behind Cloudflare, then change `REACT_APP_API_URL`, `CORS_ORIGIN`, `CLIENT_URL`, `SQUARE_WEBHOOK_URL`, the Cloudflare secret-header rule and the Vercel domains together. A nameserver move to Cloudflare would be needed for the WAF to cover it.

### Phase A: seed the admin on Railway
1. On your laptop, in `server/`, generate the SQL (needs no database): `npm run user:generate-insert -- --email <admin email> --password '<strong temporary password>' --firstName <first> --lastName <last> --role admin`. Do not paste the password into chat or commit it.
2. Run the three statements one at a time, in order, in the Railway MySQL **Data / Query** tab.
3. Verify: `SELECT u.email, r.code FROM users_v2 u JOIN user_roles_v2 ur ON ur.user_id = u.id JOIN roles_v2 r ON r.id = ur.role_id;` shows the email with `admin`.
4. Optional sample data: `npm run seed:products:v2`, with `DB_*` pointed at the TCP proxy for the run (section 1). Disable the proxy afterwards.

### Phase B: API on Railway (no Cloudflare yet)
Run against `https://crafty-keep-sakes-production.up.railway.app` with curl or Postman, since cookies from the Vercel site will not stick to a cross-site host (C4).
- [x] `GET /api/v2/products` returns 200
- [x] Log in as the admin: `POST /api/v2/auth/login` returns 200 and sets the auth cookie
- [ ] An authenticated admin call works (for example users or audit list), and an unauthenticated one returns 401
- [ ] Register a test customer, then log in as them
- [ ] Add to basket and check out. With `PAYMENTS_PROVIDER` unset the order is placed without payment
- [ ] Check the server logs for errors and for the schema line once the pre-deploy command is re-enabled

### Phase C: Cloudflare in front of the temporary hostname
1. In Railway, add custom domain `api-prd.craftykeepsakes.uk` to the API service. In Cloudflare add the CNAME and the verification TXT as **DNS only**.
2. Wait for Railway to show the domain valid with a certificate, then switch to **Proxied** and confirm SSL/TLS is **Full (strict)**.
3. Checks:
- [x] `curl -i https://api-prd.craftykeepsakes.uk/api/v2/products` returns 200 and the response has `cf-ray` and `server: cloudflare` (traffic is passing through Cloudflare)
- [ ] No redirect loop, and no certificate warning
- [x] The direct `*.up.railway.app` URL is blocked (403) now that K4 is enforced
- [ ] Cloudflare **Security > Events** shows the test requests
- [ ] A WAF custom rule or rate limit rule for `/api/v2/auth/login` can be hit deliberately, and shows as blocked or challenged in Events
- [ ] Bot fight mode and managed rules are on, and do not block normal curl or browser calls to the API
- [ ] Caching: `api-prd` responses are not cached (`cf-cache-status: DYNAMIC` or `BYPASS`)
- [ ] Client IP: confirm in the server logs which address is seen. If it is a Cloudflare IP, K1 (`trust proxy` and `CF-Connecting-IP`) is needed before rate limits are meaningful
- [x] Secret header (K4): requests without `X-Origin-Secret` are rejected (403), `/health` and the Square webhook paths are exempt

### Phase D: browser and Vercel test
Use a Vercel build or preview that sets `REACT_APP_API_URL` to the API hostname, served from a hostname that is same-site with it (see "Client domain" above, `dev.craftykeepsakes.uk`). A `*.vercel.app` preview is cross-site and will drop the `sameSite: strict` auth cookie (C4).
- [x] Add the origin to Railway `CORS_ORIGIN` (comma-separated, apex and `www` as needed)
- [x] Log in, refresh the page (session restore), log out
- [x] Browse products, add to basket, check out (the logged-in checkout redirect works)
- [x] Admin pages: invoices, users, reporting, notifications and their links
- [x] Image loading (an upload is served from `files.craftykeepsakes.uk`)
- [x] Blog posts, comments and reviews
- [x] Check the browser console and Network tab for CORS or cookie errors

### Phase E: Square on Railway (sandbox)
1. Set on Railway: `PAYMENTS_PROVIDER=square`, `SQUARE_ENVIRONMENT=sandbox`, the `SQUARE_SANDBOX_*` values, `CLIENT_URL`, and `SQUARE_WEBHOOK_URL=https://api-prd.craftykeepsakes.uk/api/v2/payments/webhook`.
2. In the Square sandbox console add a **second** webhook subscription for that URL (events `payment.created` and `payment.updated`) and use its signature key. Keep the NAS subscription as it is.
3. Check:
- [x] Checkout redirects to the Square sandbox page, and a test card payment returns to `/payments/result`
- [x] Square shows webhook deliveries with status 200 (not 401, 403 or 404)
- [x] The invoice flips to `paid`, and admin and customer notifications are created
- [x] A declined test card leaves the invoice unpaid and creates a `payment_failed` notification (server tests only; repeat with a real declined card at go-live)
- [x] Cloudflare Events show no blocks or challenges on `POST /api/v2/payments/webhook` (only inbound scanner traffic is blocked)
- [x] The webhook is not affected by rate limits or the secret header

### Phase F: cutover and rollback
Do these in order, and keep the NAS running until sign-off.
1. Before: rotate the exposed secrets (see the housekeeping item in the progress log), finish testing, take a Railway backup, and check there are no real unpaid NAS invoices with recent payment links (C2). Confirm the client agrees to the `craftykeepsakes.uk` address.
2. Wipe the test data (section 12). Railway then holds the schema, roles and admin user only. There is no data or image import.
3. API: repoint `api.craftykeepsakes.uk` from the NAS tunnel to Railway (DNS only first, then proxied, SSL Full strict). Extend the Transform Rule that adds `X-Origin-Secret` to cover the `api` hostname. Keep `api-dev` on the NAS as the fallback.
4. Client: in Vercel set `REACT_APP_API_URL` for Production to the API hostname, remove the `/api` rewrite from `client/vercel.json`, add `craftykeepsakes.uk` and `www` as Production domains, and put the final origins in Railway `CORS_ORIGIN`. Redeploy.
5. Square production: set `SQUARE_ENVIRONMENT=production`, the three `SQUARE_PRODUCTION_*` values, `NODE_ENV=production`, `CLIENT_URL` and `SQUARE_WEBHOOK_URL` on Railway, and create the production webhook subscription (`payment.created`, `payment.updated`) for the same URL. Make one small real payment and one real declined card, then refund the payment.
6. Verify the live site (Phases B to E on the live names, including the Cloudflare Events check).
7. Rollback: repoint `api` back to the NAS tunnel and restore the Vercel rewrite.
8. Client domain redirect: ask the client's DNS provider to point `craftykeepsakestorbay.co.uk` and `www` at the redirect (section 11 "Client domain").
9. Clean up: disable the MySQL TCP proxy, remove the `*.up.railway.app` domain, re-enable backups, rebuild the NAS (run `npm run db:apply-schema` first), and delete this section.

### Gaps found by this plan
- **`/health` endpoint** (K3) is built: `GET /health` runs `SELECT 1` (3 s timeout) and returns `{"status":"ok"}` or 503 `{"status":"unavailable"}`, with no auth and no rate limit. Railway's health check path is set to `/health` in `railway.json`.
- **Rate limiters and client IP** (K1) are fixed in code: the real IP comes from `CF-Connecting-IP`, trusted only on requests with a valid `X-Origin-Secret`. This needs the Transform Rule and `ORIGIN_SECRET` (section 7) to take effect.
- **No origin lock** (K4), so the `*.up.railway.app` host bypasses Cloudflare.
- **Uploads are not durable** on Railway without a volume or MinIO (C8, K7).
- **Pre-deploy schema step is off** until this PR merges.

## 12. Clean-up wipe before go-live (last step)

All data so far, on the NAS and on Railway, is mock or test data, so nothing is migrated. Do this only after all testing is finished, because it removes the test data the checks rely on. Keep `roles_v2` and the admin user (`users_v2`, `user_roles_v2`, `customer_profiles_v2` rows for that user).

1. Take a Railway backup first, in case something needed is removed.
2. Check what exists: `SELECT COUNT(*) FROM <table>` for each table below.
3. Delete in this order so foreign keys are satisfied (RESTRICT constraints block parent deletes). Run each statement separately in the Railway MySQL query tab:
   - Orders and payments: `payments_v2`, `invoice_items_v2`, `invoice_views_v2`, `invoices_v2`, `order_items_v2`, `orders_v2`, `basket_items_v2`, `baskets_v2`
   - Products: `product_images_v2`, `product_categories_v2`, `products_v2`, and `categories_v2` if the test categories should go
   - Content: `blog_post_reactions_v2`, `blog_post_comments_v2`, `blog_post_images_v2`, `blog_post_views_v2`, `blog_posts_v2`, `reviews_v2`
   - Other: `notifications_v2`, `audit_events_v2`
   - Test users: delete any test customer users other than the admin, from `users_v2` (`user_roles_v2` and `customer_profiles_v2` rows cascade)
   Use `DELETE FROM`, not `TRUNCATE`, because `TRUNCATE` fails on tables that are referenced by foreign keys.
4. Delete the test files from the `images` bucket (the MinIO console, or the S3 API with the access key). Product images from the DB rows are no longer referenced once the rows are gone.
5. Delete the test product's leftover local file `client/public/images/1793563700578-test_button.jpg` if it exists in a working copy.
6. Verify: row counts are zero, the admin can log in, and `GET /api/v2/products` returns an empty list with `total_count: 0`. Add a first real product and check its image loads from `files.craftykeepsakes.uk`.
7. Take a final Railway backup or dump. Disable the MySQL TCP proxy and remove the `up.railway.app` domain if not already done.
