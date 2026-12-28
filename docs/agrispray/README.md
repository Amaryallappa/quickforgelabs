# AgriSpray platform on the QuickForge Labs site

Farmer app, installation centre portal and main service admin for the AgriSpray sugarcane spray bot, plus the bot API.
Plan: https://claude.ai/artifact/FrVz7qxkf6ZoxsDEuKLbqt

## What is where

| Path | What |
| --- | --- |
| `supabase/migrations/20261228_agrispray.sql` | Schema `agrispray`: 23 tables, row-level security, triggers, people RPCs, bot RPCs, billing, video bucket |
| `supabase/functions/bot-api` | Bot API (routes in `docs/agrispray/bot-api.md`) |
| `supabase/functions/razorpay-webhook` | Marks invoices paid, keeps subscriptions in step |
| `supabase/functions/invoice-pay-link` | UPI payment link for a farmer's invoice |
| `src/agrispray/` | The three portals, mounted at `/agrispray` |
| `bot-client/agrispray_cloud.py` | Cloud agent for the bot's Pi: heartbeat, jobs, offline outbox, video store and upload |
| `supabase/tests/`, `bot-client/tests/` | Local tests (no Supabase needed) |

## Test locally

Needs PostgreSQL 16 client and server only.

```bash
# throwaway database on a unix socket
initdb -D /tmp/pg/data -U postgres && pg_ctl -D /tmp/pg/data -o "-k /tmp/pg -p 54329 -c listen_addresses=''" start
createdb -h /tmp/pg -p 54329 -U postgres t2
psql -h /tmp/pg -p 54329 -U postgres -d t2 -v ON_ERROR_STOP=1 -q \
  -f supabase/tests/supabase_stub.sql -f supabase/migrations/20261228_agrispray.sql -f supabase/tests/agrispray_test.sql
python3 bot-client/tests/test_client.py
```

The first runs 39 checks on roles, row-level security, job rules, the bot API, video requests, tickets and invoices.
The second drives the Pi client through a full job with the link down and back up, then a video request and upload.

## Go live (each step waits for the owner's yes)

1. Pick the Supabase project. The site's `.env.example` points at project `kuxlbjskyxojguarumqw`, which is not in the
   connected Supabase account; a new project or a branch costs money on Supabase's paid plans.
2. Apply the migration, then in Settings > API add `agrispray` to Exposed schemas.
3. Turn on phone sign-in (Authentication > Providers > Phone) with an Indian SMS provider (MSG91 or Twilio), with a
   DLT-registered template.
4. Make the first admin: `update agrispray.profiles set role = 'admin' where phone = '+91…';`
5. Set `agrispray.app_settings` → `supplier` to the company's legal name, state and GSTIN (the state decides CGST/SGST
   or IGST).
6. Deploy functions: `supabase functions deploy bot-api --no-verify-jwt`, `razorpay-webhook --no-verify-jwt`,
   `invoice-pay-link`; set secrets `CRON_SECRET`, `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`.
7. Schedule daily: `POST /functions/v1/bot-api/v1/cron/expire-videos` with header `x-cron-secret`, and a monthly
   `select agrispray.generate_monthly_invoices(current_date - 1)` (pg_cron), and delete heartbeats older than 7 days.
8. `npm install && npm run build`, then deploy the branch to a Vercel preview before merging.

## Known gaps

- Not compiled against the installed packages yet (`npm install` was not run). The new screens parse, and a type check
  without React's types shows no errors beyond the missing packages.
- No map tiles: the farm boundary is traced by walking corners with the phone's GPS, or typed; a satellite map
  (Leaflet with a tile licence) is the next UI step.
- Operator role: data rules are in, the operator's day-route screen is not.
- `upload_logs` needs a logs bucket and route like the video one.
- Translations cover the farmer's main words only; staff portals are English.
