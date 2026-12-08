# CKS-2-033: Immediate Actions Required

**Goal:** Prepare for Vercel production migration to Railway  
**Target Completion:** Before executing P1 cutover  
**Effort:** ~2 hours total

---

## Action 1: Fix Environment Documentation (5 min)

### Edit `server/.env.example`
Add CORS_ORIGIN documentation. Find the section with CLIENT_URL and add above it:

```bash
# Browser origins allowed to call this API (comma-separated, no spaces, no trailing slash)
# For production, include the Vercel address and new custom domain
CORS_ORIGIN=http://localhost:3000,https://crafty-keep-sakes.vercel.app,https://craftykeepsakes.uk
```

**Current location:** Line 24-26 (before CLIENT_URL comment)

---

## Action 2: Complete Railway Configuration Template (10 min)

### Edit `server/.env.railway.example`
Add these production configuration sections at the end:

```bash
# Frontend and verification configuration (required for email and Square redirects)
CORS_ORIGIN=https://craftykeepsakes.uk,https://www.craftykeepsakes.uk
CLIENT_URL=https://craftykeepsakes.uk
FRONTEND_URL=https://craftykeepsakes.uk
VERIFICATION_FRONTEND_ORIGINS=https://craftykeepsakes.uk

# Square webhook URL must match subscription (use same domain as API endpoint)
SQUARE_WEBHOOK_URL=https://api-prd.craftykeepsakes.uk/api/v2/payments/webhook
```

**Why needed:**
- CORS_ORIGIN: Allows Vercel frontend to call Railway API
- CLIENT_URL: Square payment redirects return here
- FRONTEND_URL: Email verification links point here
- VERIFICATION_FRONTEND_ORIGINS: Trusted origins for verification tokens
- SQUARE_WEBHOOK_URL: Webhook subscription must match exactly

---

## Action 3: Create Production Verification Checklist (30 min)

### Create `dev_docs/CKS-2-033_PRODUCTION_VERIFICATION.md`

```markdown
# CKS-2-033: Production Verification Checklist

Execute this checklist after Railway cutover to verify all features work.

**Timeline:** ~1 hour per section  
**Environment:** Production (https://craftykeepsakes.uk or https://crafty-keep-sakes.vercel.app)  

## Pre-Cutover

- [ ] Database backup taken
- [ ] Cloudflare origin protection verified (api-prd.craftykeepsakes.uk)
- [ ] Railway CORS_ORIGIN, CLIENT_URL, FRONTEND_URL configured
- [ ] Square webhook URL and sandbox credentials set on Railway
- [ ] Vercel production deployed (REACT_APP_API_URL unset or empty)
- [ ] DNS change scheduled (if doing custom domain)

## Authentication

- [ ] **Login existing user**
  - Navigate to login page
  - Enter test user credentials
  - Verify redirect to dashboard
  - Check auth_token cookie set for api-prd.craftykeepsakes.uk

- [ ] **Register new account**
  - Navigate to registration
  - Create new email address
  - Verify email format validation works
  - Verify account created as `email_verified=0`

- [ ] **Email verification**
  - Check email inbox for verification link
  - Click link and verify account
  - Attempt login; should succeed
  - Verify last_login_at timestamp set

- [ ] **Logout**
  - Log out from dashboard
  - Verify auth_token cleared
  - Try accessing /api/v2/products directly; should return 200 (public endpoint)

## Product Browsing

- [ ] **View products list**
  - Navigate to Products page
  - Verify products load
  - Verify product images load from files.craftykeepsakes.uk

- [ ] **View single product**
  - Click product card
  - Verify product details load
  - Verify sale price calculation correct
  - Verify images display properly

## Basket and Checkout

- [ ] **Add to basket**
  - Add product to basket
  - Verify quantity input works
  - Verify total price calculates correctly (including sale price)

- [ ] **Modify basket**
  - Change quantity
  - Verify price updates
  - Remove item
  - Verify empty basket displays

- [ ] **Checkout**
  - Verify address prompt appears (or requires profile address)
  - Enter delivery address
  - Proceed to payment

- [ ] **Square Sandbox Payment**
  - Use test card: 4532015112830366
  - Verify redirect to Square checkout
  - Verify redirect back to success page
  - Verify invoice marked as `paid`
  - Verify payment notification sent

- [ ] **Failed Payment**
  - Try again with declined card: 4000000000000002
  - Verify error message
  - Verify invoice remains unpaid

## Admin Features

- [ ] **Create product**
  - Navigate to admin > Products > Create
  - Add product with image upload
  - Verify image uploaded to MinIO/S3
  - Verify product appears in list

- [ ] **Edit product**
  - Edit existing product
  - Change price/stock/details
  - Save and verify changes

- [ ] **Blog**
  - Create new blog post
  - Add images inline
  - Add product links
  - Verify post appears on blog page

- [ ] **Reviews**
  - Browse reviews
  - Add/edit/delete review
  - Verify audit logs record actions

- [ ] **Reporting**
  - Run product report (last 30 days)
  - Run user report
  - Run blog stats report
  - Export to CSV

## Security and Monitoring

- [ ] **Cloudflare WAF**
  - Verify no false positives in logs
  - Verify blocked scanner traffic recorded

- [ ] **Rate Limiting**
  - Verify checkout rate limiting applied
  - Verify contact form rate limiting applied

- [ ] **API Logs**
  - Check server logs for errors
  - Verify audit events recorded

- [ ] **Email Logs**
  - Verify verification emails sent
  - Verify delivery status in Resend

## Rollback Readiness

- [ ] **Database Backup**
  - Confirm backup was taken and is restorable
  - Document backup location and restore procedure

- [ ] **NAS Fallback**
  - Keep NAS running during transition period
  - Document how to revert Vercel rewrite if needed
  - Document how to restore api-dev.craftykeepsakes.uk

- [ ] **Secret Rotation**
  - Plan when to rotate: JWT_SECRET, DB password, Cloudflare token, Square keys
  - Execute after verification complete and backup confirmed good

## Sign-Off

- [ ] All checks passed
- [ ] Issues logged and severity assessed
- [ ] Rollback practiced (at least mentally)
- [ ] Team notified production is stable
- [ ] NAS can be safely disabled
```

---

## Action 4: Create Rollback Procedure (20 min)

### Create `dev_docs/CKS-2-033_ROLLBACK.md`

```markdown
# CKS-2-033: Rollback Procedure

If production issues occur during/after Railway cutover, follow this procedure.

## Decision Criteria

Rollback when:
- API is returning 5xx errors
- Checkout is failing
- Database connectivity lost
- Persistent CORS errors

Do NOT rollback for:
- Transient errors (refresh and retry)
- Single-user issues (may need direct investigation)
- Configuration errors (fix config and redeploy instead)

## Immediate (2 min)

1. **Notify team** – Post to #dev-alerts or similar
2. **Check status** – Test https://api-prd.craftykeepsakes.uk/health
3. **Review logs** – Check Railway and Vercel deployment logs

## Revert Vercel Rewrite (5 min)

If routing is the issue:

1. Edit `client/vercel.json`
   - Change: `"destination": "https://api-prd.craftykeepsakes.uk/api/:path*"`
   - To: `"destination": "https://api-dev.craftykeepsakes.uk/api/:path*"` (NAS fallback)

2. Deploy to Vercel
   - `git push origin main` triggers auto-deploy
   - Wait for Vercel build to complete
   - Verify frontend loads

3. Test: Navigate to https://crafty-keep-sakes.vercel.app/api/v2/products

## Revert Cloudflare DNS (10 min)

If DNS is the issue:

1. Cloudflare Dashboard > DNS
2. For `api-prd.craftykeepsakes.uk`:
   - Change CNAME target back to NAS IP/hostname
   - Or disable the record and use api-dev.craftykeepsakes.uk

3. Clear Cloudflare cache (if needed)
4. Wait for DNS propagation (up to 5 min)

## Restore from Backup (30+ min)

If database corruption occurred:

1. **Stop all services** – Shut down Railway API service
2. **Restore database** – Use Railway's snapshot restore feature
   - Admin panel > Services > Database > Restore from snapshot
   - Select pre-migration backup
   
3. **Restart services** – Start Railway API service
4. **Verify connectivity** – Test /health endpoint
5. **Re-run verification checklist** – From start

## If All Fails

1. Take detailed logs/screenshots
2. Post to #dev-alerts
3. Revert to known-good state (NAS):
   - Change Vercel rewrite to point to `api-dev.craftykeepsakes.uk`
   - Deploy
   - Test
4. Investigate root cause in separate session

## Post-Rollback

1. Document what failed
2. Fix the issue
3. Test locally with `npm run dev:railway`
4. Plan next cutover attempt
```

---

## Action 5: Document Secret Rotation (15 min)

### Add to `dev_docs/RAILWAY_MIGRATION.md`

After section 9 "Housekeeping", add:

```markdown
## Secret Rotation Procedure (Post-Go-Live)

**When:** After production verification complete and backup confirmed good  
**Who:** Ops lead with database admin access  
**Risk:** High – old secrets will stop working immediately

### Secrets to Rotate

1. **JWT_SECRET** – Invalidates all existing auth tokens
   - Warn users they may need to log in again
   - Set new value on Railway BEFORE deploying frontend
   - Deploy backend service
   - Deploy frontend
   - Monitor login issues

2. **Database Password** – Requires Railway and local dev .env update
   - Set new password on Railway MySQL admin
   - Update `DB_PASSWORD` on Railway API service
   - Update local `server/.env` for dev testing
   - Restart API service
   - Test connection

3. **Cloudflare Tunnel Token** – Cloudflare > Dashboard > Tunnels > Edit
   - Generate new token
   - Update NAS cloudflared config
   - Restart NAS (brief API outage expected)

4. **Square API Keys** – After production verification
   - Login to Square Dashboard
   - Regenerate sandbox AND production tokens
   - Update `SQUARE_PRODUCTION_*` on Railway
   - Test payment flow immediately

5. **Resend API Key** – If exposed during setup
   - Resend Dashboard > API Keys
   - Revoke old key
   - Generate new key
   - Update `RESEND_API_KEY` on Railway
   - Test email verification immediately

### Verification After Rotation

- [ ] JWT rotation: User can login/logout without errors
- [ ] DB password: Database queries execute successfully
- [ ] Cloudflare: API still responds via tunnel
- [ ] Square: Sandbox payment completes successfully
- [ ] Resend: Verification email receives and link works
```

---

## Action 6: Execute End-to-End Test (1+ hour)

### Prerequisite
Ensure Railway is running and Vercel points to it (vercel.json correctly configured)

### Steps
1. **Follow Production Verification Checklist** (Action 3 above)
2. **Document any issues** found
3. **Fix issues** or create tickets
4. **Repeat verification**

**Expected Time:** 45 min to 2 hours depending on issues found

---

## Completion Checklist

Before starting P1 cutover:

- [ ] Action 1: CORS_ORIGIN added to `server/.env.example`
- [ ] Action 2: Railway config template updated with production variables
- [ ] Action 3: Production verification checklist created
- [ ] Action 4: Rollback procedure documented
- [ ] Action 5: Secret rotation procedure documented
- [ ] Action 6: End-to-end test executed (all checks pass)
- [ ] All team members briefed on procedures

**Green Light:** Proceed to P1 cutover

---

**Created:** December 8, 2026  
**Repository:** CFisher46/crafty-keep-sakes  
**Related:** CKS-2-033, RAILWAY_MIGRATION.md
