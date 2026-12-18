# SP Consultancy — Lead Desk

A repository-ready Next.js workspace for manually adding, editing, saving, watching, filtering, exporting and deleting public opportunity profiles, plus managing authorized public RSS feed sources.

## What is included

- Responsive workspace dashboard with profile counts and review queue.
- Profile CRUD: add, edit, delete, status updates, saved profiles and watchlist.
- Search and filters for category, status and source platform.
- CSV export of the visible profile list.
- RSS source management: add, pause, activate and delete feeds.
- Four one-click India-focused Google News RSS search templates.
- Secured `/api/scan` endpoint to read configured RSS feeds, classify relevant items and save new source links as profiles.
- Supabase Auth sign-in and Row Level Security for shared team records.
- Local browser demo mode when Supabase environment variables have not been configured.

This does **not** scrape LinkedIn, Instagram, Facebook, Policybazaar or private/member-only pages. Connect those services only through platform-approved APIs or partner access. Public RSS feeds can contain news articles and job listings; they do not guarantee discovery of every person's social post or every individual who is seeking advice.

## 1. Put this project into GitHub

1. Download and extract the ZIP package.
2. Open the GitHub repository connected to your Vercel project.
3. Upload the **contents** of the extracted `spconsultancy-app` folder to the repository root (so `package.json`, `app/`, `lib/` and `supabase/` are at the top level, not inside another nested folder).
4. Commit the changes to the production branch (usually `main`).
5. Vercel will detect the Git commit and start a deployment. Framework preset should be **Next.js**; Build Command `next build`; Install Command `npm install`.

If GitHub already contains the earlier SP Consultancy starter, replace its application files with this package. Keep the repository connected to the same Vercel project.

## 2. Create / connect Supabase

1. Create a Supabase project at https://supabase.com/dashboard (or use the existing project).
2. Open **SQL Editor → New query**.
3. Copy and run `supabase/schema.sql` from this repository.
   - It creates `lead_profiles` and upgrades the earlier `monitor_sources` table if it is already present.
4. In **Authentication → Users**, create an account for the administrator and each team member.
5. Disable public sign-ups in Supabase Auth settings. This app intentionally provides sign-in only; administrators create team accounts.
6. Copy the Project URL, publishable key (or legacy anon key), and service-role key from the Supabase project settings.

All authenticated members of this agency workspace can see and manage shared profiles and RSS sources. Do not create accounts for people outside the agency team. RLS policies are enabled on both application tables.

## 3. Add Vercel environment variables

In **Vercel → Project → Settings → Environment Variables**, add the following for Production (and Preview if needed):

| Variable | Value | Exposure |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase Project URL | Browser-safe |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY (or legacy NEXT_PUBLIC_SUPABASE_ANON_KEY)` | Supabase publishable key (or legacy anon key) | Browser-safe; protected by RLS |
| `SUPABASE_URL` | Supabase Project URL | Server only |
| `SUPABASE_SERVICE_ROLE_KEY` | Supabase service-role key | **Server only; never add `NEXT_PUBLIC_`** |
| `SCAN_SECRET` | Long random secret (32+ characters) | Server only |
| `RSS_ALLOWED_HOSTS` | `news.google.com,himalayas.app` | Server only |

You can add another RSS domain to `RSS_ALLOWED_HOSTS` only after checking it is a trusted public feed host and you are allowed to read it. This host allowlist helps prevent server-side request forgery. The scan API rejects HTTP feeds, embedded credentials, redirects to unapproved hosts and oversized responses.

After adding or changing environment variables, redeploy the latest commit.

## 4. Sign in and use the app

- Open the deployed Vercel URL.
- Sign in using the Supabase account created by the administrator.
- Use **Add profile** for a manually reviewed public post / opportunity. Include the public source URL and a short context excerpt.
- Use **Save** to bookmark profiles and **Watchlist** to keep profiles that need follow-up in a separate view.
- Change the status as your team reviews the opportunity.
- Use **RSS monitoring** to add, pause or remove public feeds.
- Export a CSV from the profile view or Settings.

The profile form intentionally does not collect phone numbers, email addresses, PAN, Aadhaar, medical information or other sensitive personal data. The `contact_permission` flag should be selected only after the person has explicitly agreed to be contacted. A public post by itself is not consent for marketing outreach.

## 5. Add RSS sources and scan

The RSS Monitoring screen has four suggested Google News RSS search feeds for India:

- Insurance advisor jobs
- Insurance company recruitment
- Health insurance advice
- Work-from-home jobs

Add a feed using the one-click suggestions or enter another public HTTPS RSS/Atom feed. The feed's hostname must be listed in `RSS_ALLOWED_HOSTS`, otherwise the scan endpoint will skip it and record an error. Items are de-duplicated by canonical source URL and saved with status `new` for manual review.

The scanner matches a modest set of relevant terms. RSS content can be noisy; tune the keywords in `app/api/scan/route.js` for your business and inspect the results before action. India-wide search text does not prove a listing is India-eligible; verify location and eligibility from the original source.

## 6. Configure the 15-minute schedule

The endpoint is:

`https://YOUR-VERCEL-DOMAIN/api/scan`

Use an external scheduler such as https://cron-job.org/ and configure:

- Method: `POST` (GET is also supported)
- Frequency: every 15 minutes
- Header: `Authorization: Bearer YOUR_SCAN_SECRET`
- URL: your deployed `/api/scan` endpoint

The dashboard's **Run scan now** button also invokes the endpoint using the signed-in Supabase session. Vercel legacy Hobby Cron has a once-per-day limit; an external scheduler is the practical free-tier route for 15-minute checks. Schedules product availability/limits can change, so verify your Vercel plan before moving the schedule onto Vercel. See the current Vercel scheduler documentation and changelog.

## 7. Local development

```bash
npm install
cp .env.example .env.local
# fill in Supabase values if using shared database mode
npm run dev
```

Open http://localhost:3000. Without Supabase browser variables the app opens in local demo mode; data is saved only in that browser's localStorage. Do not use demo mode for real agency records.

## Environment variable safety

- Never commit `.env.local` or any secret keys.
- Never expose `SUPABASE_SERVICE_ROLE_KEY` or `SCAN_SECRET` to browser code.
- The Supabase publishable/legacy anon key is safe to ship only because Row Level Security is enabled and the app requires authenticated sessions.
- If a secret is accidentally committed, rotate it in Supabase/Vercel immediately.

## Deployment facts

This project uses Next.js `16.5.3` (a stable release on 18 December 2026) and React `19.2.3`. See the [Next.js releases](https://github.com/vercel/next.js/releases/) and [support policy](https://nextjs.org/support-policy).
