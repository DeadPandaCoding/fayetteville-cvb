# Fayetteville Area CVB Booking Request Dashboard

A working v1 of the booking-request coordination tool for event planners, venue managers, and the Fayetteville Area Convention & Visitors Bureau.

## What's in v1

| Capability | Status |
| --- | --- |
| Three roles (planner, venue_manager, cvb_admin) with route guards | DONE |
| Supabase Postgres + Auth with RLS for per-role access | DONE |
| Submit a booking request (planner picks 1+ venues) | DONE |
| Venue inbox with Accept / Decline | DONE |
| Shared status table view (admin + planner) | DONE |
| Sign up with role selection | DONE |
| 5 seed venues (Crown Complex, Segra Stadium, ...) | DONE |
| 3 sample requests (submitted, out_for_review, declined) | DONE |
| Venue calendar sync (Google Calendar, Apple/iCloud, or any .ics feed) | DONE |
| Availability pre-screen on the planner's "New request" form | DONE |
| Mapbox view of venues | SKIPPED (v2) |
| Email notifications | SKIPPED (v2) |
| PDF export | SKIPPED (v2) |
| Audit log of status changes | SKIPPED (v2) |
| Realtime websocket updates (currently router.refresh() after each action) | SKIPPED (v2) |
| Two-way sync (writing holds back into a venue's calendar) | SKIPPED (v2) |
| Scheduled/background re-sync (currently manual "Sync now" only) | SKIPPED (v2) |

## Calendar sync (Google / Apple / any .ics)

Venue managers connect the calendar they already keep, at **Venue → Calendar sync**:

- **Google Calendar:** Calendar Settings → your calendar → "Secret address in iCal format."
- **Apple / iCloud Calendar:** Calendar app → share icon → turn on Public Calendar → copy the link
  (swap `webcal://` for `https://`).
- **Anything else** that can produce a standard `.ics` URL (Outlook, Tripleseat exports, etc.) works too.

This is intentionally **one integration, not three** — every provider above just needs a URL fetched
and parsed as iCalendar (RFC 5545), so there's no separate OAuth flow per provider.

What it does and doesn't do:

- Pulls only **busy/free date ranges** — never event titles, descriptions, or attendee info. The CVB
  only needs Date + Status, so that's all we store (`venue_busy_blocks` has no title/description column
  at all).
- Feeds a **pre-screen only**. A planner sees "likely busy" / "no known conflicts" / "no calendar
  connected" next to each venue on the request form before submitting — it never auto-confirms a
  booking. The existing accept/decline workflow is still the final human confirmation step, matching
  what the CVB said in interviews: accuracy over speed, a synced calendar alone isn't trusted as final.
- **Manual "Sync now" for v1** — no scheduled background job yet (see roadmap). Re-syncing replaces
  that venue's stored busy blocks with a fresh pull from the feed.
- **Feed URLs are private.** They can embed a Google/iCloud access token, so only the owning venue
  manager and CVB admins can read the raw `ics_url` (RLS-enforced). Planners only ever see the
  computed busy/free result via a `venue_calendar_status` view, never the URL itself.

## Stack

- **Next.js 14** (App Router, Server Components, Server Actions)
- **TypeScript** strict
- **Tailwind CSS** with a `brand` palette
- **Supabase** for Postgres + Auth + Row Level Security
- **Zod** reserved for stricter request validation in v2

## Repo layout

```
app/                    Next.js App Router
  actions/              Server Actions (auth, requests)
  login/, signup/       Auth pages
  planner/, venue/, admin/   Role-specific dashboards
  post-login/           Server-side role-based redirect
  auth/callback/        Supabase auth code exchange
components/             StatusBadge, RoleNav, RequestTable, EmptyState
lib/
  supabase/             client.ts, server.ts, middleware.ts (SSR cookie session)
  auth.ts               getCurrentUser, requireUser, requireRole
  types.ts              Hand-maintained Database type for @supabase/ssr
  utils.ts              cn(), formatters
supabase/
  migrations/0001_init.sql   Schema + enum types + RLS policies + trigger
  seed.sql             5 real Fayetteville-area venues
scripts/
  seed-test-data.mjs   Creates 3 test users + 3 sample requests via service-role API
middleware.ts          Refreshes Supabase session and redirects unauth users
```

## Setup (5 minutes)

### 1. Create a Supabase project

1. Sign up at <https://supabase.com> and create a new project.
2. In the SQL editor, paste `supabase/migrations/0001_init.sql` and run it.
3. Then paste `supabase/seed.sql` and run it.

### 2. Environment variables

Copy `.env.example` to `.env.local` and fill in:

```bash
NEXT_PUBLIC_SUPABASE_URL=https://YOUR-PROJECT-REF.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJ...
SUPABASE_SERVICE_ROLE_KEY=eyJ...
```

You can find these in Supabase Dashboard -> Project Settings -> API.

### 3. Install and run

```bash
npm install
npm run dev
```

Browse to `http://localhost:3000` and click **Create account** to walk through the role flow yourself, **OR** jump to step 4 to use the seeded test users.

### 4. Seed test users + sample requests

```bash
SUPABASE_URL=https://YOUR-PROJECT-REF.supabase.co \
SUPABASE_SERVICE_ROLE_KEY=eyJ... \
node scripts/seed-test-data.mjs
```

This creates:

- `[email protected]` (planner) — password `password123`
- `[email protected]` (venue_manager for Crown Complex) — password `password123`
- `[email protected]` (cvb_admin) — password `password123`

And three sample requests:

1. Spring Robotics Showcase at Crown + Segra (both **submitted**)
2. Cross-County Cup at Crown **accepted** + Segra **pending** (**out_for_review**)
3. Tech Forward Lunch at Conference Center **declined** (**declined**)

Sign in as the venue manager and click Accept / Decline on the inbox items.

## Architecture choices

- **Server Actions** for mutations (no `/api/*` routes needed). They integrate cleanly with the SSR cookie session and `revalidatePath()` for "live" status updates after each mutation.
- **Row Level Security** in Postgres is the source of truth for role permissions. The app layer (`requireRole()`) just redirects; RLS blocks bad queries even if the app layer has a bug.
- **No realtime websockets** in v1. After every server action we call `revalidatePath()` so the relevant views refresh on the next render. Adding Supabase Realtime is a v2 task.
- **Inline server actions** for Accept/Decline buttons in `app/venue/page.tsx` are intentionally co-located with the page that uses them. The bigger flows (signup, request creation) live in `app/actions/` because they're imported cross-route.

## Database schema

```
profiles      (id [pk<-auth.users], email, full_name, role, venue_id)
venues        (id, name, capacity, amenities[], status)
requests      (id, planner_id, event_name, event_type, start_date, end_date,
               attendee_count, status) -- status is the CVB-admin final state
request_venues (id, request_id, venue_id, status) -- per-venue response
```

`request_venues.status` is the **live** status the planner cares about. `requests.status` is the CVB-admin-driven aggregated state.

## Roadmap (v2 candidates)

- **Realtime** — subscribe to `request_venues` and `requests` via `supabase.channel()` so the table updates without a refresh.
- **Email notifications** — Supabase Edge Functions + Resend (or Postmark) trigger on `request_venues` row updates.
- **Mapbox venue map** — pre-pruning to keep venue-pick fast.
- **Audit log** — append-only `request_events` table populated by a Postgres trigger.
- **Blackout calendar** — venue managers mark dates unavailable; planner form warns on overlap.
- **CVB admin manage page** — assign venue_id to venue managers without manual SQL.
- **PDF export** — render a printable summary one-pager per request.
- **Messaging** — thread per request for clarifying questions.
- **Improved parent request status** — backend service that listens to `request_venues` and updates `requests.status` (currently only the venue manager can update, which is why the function in `actions/requests.ts` is a no-op).

## Validating type-correctness locally

```bash
npm run typecheck
```
