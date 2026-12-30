# AgriMart — Final Integration, Testing & Deployment Guide

## 1. Installation Guide (Local Development)

1. **Prerequisites:** Node.js 20+ (`v26.15.0` verified), npm 10+ (`11.21.3` verified), Git.
2. **Install dependencies:**
   ```bash
   npm install
   ```
   *(On Windows PowerShell if script execution policy blocks `npm.ps1`, use `npm.cmd install`.)*
3. **Configure environment variables:**
   Copy `.env.example` to `.env.local` and populate your public Supabase and Razorpay Test Mode keys.
4. **Run local dev server:**
   ```bash
   npm run dev
   ```

---

## 2. Database Setup Guide (Supabase PostgreSQL)

Apply the SQL migrations in `supabase/migrations/` in **exact numerical order** via the Supabase SQL Editor or `supabase db push`:

1. `0001_phase1_phase2_identity.sql` — `roles`, `profiles`, `user_roles`, `addresses`, `farmer_profiles`, `seller_profiles`, `equipment_owners`, `verification_documents`, `platform_settings`, `audit_logs`, `handle_new_user()` trigger, `has_role()`, and RLS.
2. `0002_phase3_ecommerce.sql` — `categories`, `products`, `inventory`, `product_images`, `carts`, `cart_items`, `wishlist_items`, `checkout_groups`, `orders`, `order_items`, `delivery_details`, `create_supply_checkout()`, `cancel_order()`, and RLS.
3. `0003_phase4_farm_direct.sql` — `farm_products`, `is_certification_valid()`, `create_farm_order()`, `decide_farm_order()`, `advance_order_status()`, and RLS.
4. `0004_phase5_rental.sql` — `equipment`, `equipment_images`, `equipment_availability` (with GiST `EXCLUDE` overlap constraint), `rental_bookings`, `quote_rental()`, `request_rental_booking()`, `decide_rental_booking()`, `cancel_rental_booking()`, and RLS.
5. `0005_phase6_payments_support.sql` — `payments`, `refunds`, `settlements`, `webhook_events`, `reviews`, `complaints`, `notifications`, and RLS.
6. `0006_phase7_admin_rpc.sql` — `admin_decide_verification()` RPC with self-approval prevention and audit logging.
7. `0007_storage_and_integration_fixes.sql` — `public-listings` & `private-records` Storage buckets, `storage.objects` RLS policies, and `advance_rental_status()` RPC for equipment handover/return.

---

## 3. Environment Variable Guide

### Frontend (Vercel / `.env.local` — Public Only)
| Variable | Purpose |
| :--- | :--- |
| `VITE_SUPABASE_URL` | Your Supabase project URL (`https://<ref>.supabase.co`) |
| `VITE_SUPABASE_ANON_KEY` | Supabase public `anon` key (protected by RLS) |
| `VITE_RAZORPAY_KEY_ID` | Razorpay **Test Mode** Key ID (`rzp_test_...`) |

> **Security Rule:** Never place `SUPABASE_SERVICE_ROLE_KEY`, `RAZORPAY_KEY_SECRET`, or `RAZORPAY_WEBHOOK_SECRET` in `VITE_*` variables.

### Backend (Supabase Edge Function Secrets)
Set via `supabase secrets set` or Supabase Dashboard → Edge Functions → Secrets:
- `SUPABASE_URL`
- `SUPABASE_ANON_KEY`
- `SUPABASE_SERVICE_ROLE_KEY`
- `RAZORPAY_KEY_ID` (`rzp_test_...`)
- `RAZORPAY_KEY_SECRET` (Test Mode secret)
- `RAZORPAY_WEBHOOK_SECRET`

---

## 4. Admin Usage Guide

1. **Bootstrap the First Admin:**
   Register a normal user account in `/register`, then run in Supabase SQL Editor:
   ```sql
   INSERT INTO public.user_roles (user_id, role_id, status)
   SELECT p.id, r.id, 'active'
   FROM public.profiles p, public.roles r
   WHERE p.email = 'your-admin@example.com' AND r.code = 'admin'
   ON CONFLICT DO NOTHING;
   ```
2. **Verify Providers:**
   Sign in and navigate to `/dashboard/admin`. Review pending Farmer, Seller, and Equipment Owner applications, click **Approve**, or enter a 10–500 character reason and click **Reject**.
3. **Accessibility View:**
   Use the **View as table** toggle on the Admin metrics panel for tabular/screen-reader inspection.

---

## 5. Testing Report (Observed Local Results)

- **Security Scan (`Select-String` on `src/`):** `0` matches for `SERVICE_ROLE`, `KEY_SECRET`, `WEBHOOK_SECRET`, or `rzp_live_`.
- **Unit & Component Tests (`npm.cmd test`):**
  - `src/test/phase2.test.tsx`: **6 passed** (validation rules, HomePage 3-CTA hero & honest empty states, generic PasswordResetPage response, RoleGuard guest redirect & `403`, FileUploadField type/size rejection).
  - `src/test/phase3.test.tsx`: **3 passed** (`formatINR`, ProductsPage search/Out-of-Stock/Clear filters, CartPage price/stock change lock).
  - `src/test/phase4_to_7.test.tsx`: **5 passed** (Farm Direct per-kg calculation, manual District/PIN fallback, Rental date validation, PaymentStatusPage Test Mode guidance, Admin Dashboard accessible table toggle).
  - **Total:** **3 test files passed, 14 tests passed**.
- **TypeScript & Production Build (`npm.cmd run build`):** `tsc -b && vite build` passed with exit code `0`.

---

## 6. Deployment Guide (Supabase + Razorpay Test Mode + Vercel)

1. **Supabase:** Create project → run `0001`–`0007` migrations → deploy Edge Functions (`create-razorpay-order`, `verify-razorpay-payment`, `razorpay-webhook`) → set Edge Function secrets.
2. **Razorpay Test Mode:** In Razorpay Dashboard (Test Mode), create a Webhook pointing to `https://<ref>.supabase.co/functions/v1/razorpay-webhook` for `payment.captured` and copy the webhook secret to `RAZORPAY_WEBHOOK_SECRET`.
3. **Vercel:** Connect repository → Framework Preset `Vite` → Build Command `npm run build` → Output Directory `dist` → add `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `VITE_RAZORPAY_KEY_ID` → Deploy. `vercel.json` is preconfigured with SPA rewrites and security headers.

---

## 7. Known Issues & Pending Manual Tasks

1. **Live Credentials Required:** `.env` / `.env.local` and `supabase` / `vercel` CLI logins are not present in this local environment; therefore live Supabase migration push, live RLS integration tests against PostgreSQL, live Razorpay Test Mode checkout, and Vercel deployment could not be executed yet.
2. **Scheduled Expiry (`pg_cron`):** Enable `pg_cron` in your Supabase project to schedule automatic expiry of 30-minute unpaid orders/bookings and 24-hour unanswered requests.
3. **Bundle Size Optimization (Low Priority):** Vite reports the main JS chunk at ~617 kB (`173 kB` gzipped); route-level `React.lazy()` code-splitting can reduce initial load size for 2G/3G users.
