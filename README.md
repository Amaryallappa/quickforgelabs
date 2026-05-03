# QuickForgeLabs — Web App

> We Build. We Automate. You Grow.

## Setup

### 1. Install dependencies
```bash
npm install
```

### 2. Configure environment
```bash
cp .env.example .env
```
Fill in your Supabase URL, anon key, and admin password in `.env`.

### 3. Set up Supabase
- Create a new Supabase project at [supabase.com](https://supabase.com)
- Run the SQL in `supabase/schema.sql` in your Supabase SQL editor
- Create two Storage buckets (Dashboard → Storage):
  - `case-studies` (public)
  - `community` (public)

### 4. Run locally
```bash
npm run dev
```

### 5. Deploy to Vercel
- Push this repo to GitHub
- Connect to Vercel (vercel.com → New Project → Import GitHub repo)
- Add the three environment variables from `.env` in Vercel dashboard
- Deploy — Vercel handles everything automatically

## Pages
| Route | Description |
|-------|-------------|
| `/` | Home page |
| `/services` | Services overview |
| `/services/hardware` | Hardware & Electronics |
| `/services/software` | Software & Automation |
| `/services/industry` | Industry Integration |
| `/services/webapps` | Web & App Development |
| `/portfolio` | Case studies (from Supabase) |
| `/how-it-works` | Our 5-step process |
| `/get-quote` | 5-step quote wizard |
| `/community` | Community Q&A with image uploads |
| `/about` | About us & team |
| `/faq` | FAQ accordion |
| `/contact` | Contact form |
| `/admin` | Password-protected case study manager |

## Admin
Go to `/admin` and enter the password from `VITE_ADMIN_PASSWORD` in your `.env`.
From there you can create, edit, and delete case studies with images (2–6 per study) and clickable URLs.
