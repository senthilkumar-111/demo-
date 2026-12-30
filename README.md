# AgriMart

Responsive agricultural e-commerce, equipment rental, and direct farmer-to-customer marketplace.

## Tech Stack
- **Frontend:** React + TypeScript + Tailwind CSS (deployed on Vercel)
- **Backend / Database / Auth / Storage:** Supabase (PostgreSQL + RLS + Atomic RPCs + Edge Functions)
- **Payments:** Razorpay (Test Mode via Supabase Edge Functions)

## Local Setup
1. Install dependencies:
   ```bash
   npm install
   ```
2. Copy `.env.example` to `.env` and fill in your public Supabase & Razorpay test keys:
   ```env
   VITE_SUPABASE_URL=https://your-project-ref.supabase.co
   VITE_SUPABASE_ANON_KEY=your-supabase-anon-key
   VITE_RAZORPAY_KEY_ID=rzp_test_your_key_id
   ```
   > **Security:** Never place `SUPABASE_SERVICE_ROLE_KEY`, `RAZORPAY_KEY_SECRET`, or `RAZORPAY_WEBHOOK_SECRET` in frontend `.env` files. Set them as Supabase Edge Function secrets.
3. Apply database migrations in `supabase/migrations/` (`0001` through `0006`) in order on your Supabase project.
4. Deploy Edge Functions (`create-razorpay-order`, `verify-razorpay-payment`, `razorpay-webhook`) to Supabase.
5. Run tests & production build:
   ```bash
   npm test
   npm run build
   ```
