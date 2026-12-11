# Windsor Express website

Static GitHub Pages website for [windsor-express.co.uk](https://www.windsor-express.co.uk/).

## Editing the homepage

- `index.html` contains metadata, structured data and the page shell.
- `src/app.jsx` contains the React booking, shop and trade-in interface.
- `src/tailwind.css` and `tailwind.config.cjs` generate the homepage utility CSS.
- `site-common.js` and `site-common.css` provide analytics consent across public pages.
- `app.js` and `site.css` are generated production files and must be rebuilt after source changes.

Install dependencies and rebuild:

```text
npm install
npm run build
```

Commit both the source files and generated `app.js` / `site.css` so GitHub Pages can serve them directly.

## Hosting

GitHub Pages publishes the root of the `main` branch. `CNAME` configures `www.windsor-express.co.uk`.

## Backend

The public pages call Supabase for phone stock, repair prices, bookings, orders and server functions.

### Lead emails (`supabase/`)

Every booking, phone order and sell/trade-in enquiry is emailed to the owner from the database, not the browser:

- `supabase/migrations/20261211120000_notify_lead.sql` adds the `notify_lead()` trigger on `bookings`, `orders` and `sell_inquiries` (on insert, and again when `payment_status` becomes `paid`). It calls the `notify-lead` edge function through `pg_net` with just the table, id and event.
- `supabase/functions/notify-lead/index.ts` re-reads the row, sends the email through Resend, and records each send in `lead_notifications` (one row per record/event/audience, so nothing is sent twice; failed rows say why in `detail`).
- Resend key: edge function secret `RESEND_API_KEY` (or Vault secret `resend_api_key`). Owner address: `OWNER_EMAIL` (default `tanish.ratala@gmail.com`).
- Sender: `website@windsor-express.co.uk` for owner emails and `bookings@windsor-express.co.uk` for customer confirmations (domain records added at one.com on 11 Dec 2026). If Resend refuses the domain (not verified yet), owner emails fall back to `onboarding@resend.dev`; customer confirmations are logged as failed. Set `CUSTOMER_MAIL_FROM` to an empty string to stop customer emails.

Deploy: `supabase functions deploy notify-lead --no-verify-jwt` and `supabase db push`.

The checkout, Stripe webhook and admin edge functions are deployed in Supabase and not yet stored in this repository.
