-- Fayetteville Area CVB Booking Request Dashboard
-- Calendar sync: venues connect a read-only iCal (.ics) feed (Google "secret
-- address in iCal format", Apple/iCloud "Public Calendar" link, Outlook, etc.)
-- so planners and CVB admins can see likely availability BEFORE a formal
-- request is submitted. This does not replace the accept/decline workflow --
-- it's a pre-screening layer. Only busy/free date ranges are stored, never
-- event titles or descriptions, per the CVB's stated privacy requirement.

-- venue_calendar_feeds --------------------------------------------------
-- One feed per venue. Holds the subscription URL and sync bookkeeping.
create table public.venue_calendar_feeds (
  id uuid primary key default gen_random_uuid(),
  venue_id uuid not null unique references public.venues(id) on delete cascade,
  ics_url text not null,
  provider text not null default 'other' check (provider in ('google', 'apple', 'other')),
  last_synced_at timestamptz,
  last_sync_status text not null default 'never_synced'
    check (last_sync_status in ('never_synced', 'ok', 'error')),
  last_sync_error text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger venue_calendar_feeds_set_updated_at
  before update on public.venue_calendar_feeds
  for each row execute function public.set_updated_at();

-- venue_busy_blocks -------------------------------------------------------
-- Normalized busy/free ranges pulled from the synced feed. Deliberately
-- has NO title/description column -- CVB only needs Date + Status.
create table public.venue_busy_blocks (
  id uuid primary key default gen_random_uuid(),
  venue_id uuid not null references public.venues(id) on delete cascade,
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  external_uid text not null, -- VEVENT UID from the source feed, for de-duping on re-sync
  synced_at timestamptz not null default now(),
  constraint venue_busy_blocks_date_order check (ends_at > starts_at),
  unique (venue_id, external_uid)
);

create index venue_busy_blocks_venue_idx on public.venue_busy_blocks(venue_id);
create index venue_busy_blocks_range_idx on public.venue_busy_blocks(venue_id, starts_at, ends_at);

-- Row Level Security --------------------------------------------------------
alter table public.venue_calendar_feeds enable row level security;
alter table public.venue_busy_blocks enable row level security;

-- Feed URLs can contain a private token (Google's "secret address"), so
-- only the owning venue manager and CVB admins may read/write feed rows.
-- Planners never see the raw URL -- they only ever see busy_blocks output.
create policy "venue_calendar_feeds read own or admin"
  on public.venue_calendar_feeds for select
  to authenticated
  using (
    exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'cvb_admin')
    or exists (
      select 1 from public.profiles p
      where p.id = auth.uid() and p.role = 'venue_manager' and p.venue_id = venue_calendar_feeds.venue_id
    )
  );

create policy "venue_calendar_feeds write own or admin"
  on public.venue_calendar_feeds for all
  to authenticated
  using (
    exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'cvb_admin')
    or exists (
      select 1 from public.profiles p
      where p.id = auth.uid() and p.role = 'venue_manager' and p.venue_id = venue_calendar_feeds.venue_id
    )
  )
  with check (
    exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'cvb_admin')
    or exists (
      select 1 from public.profiles p
      where p.id = auth.uid() and p.role = 'venue_manager' and p.venue_id = venue_calendar_feeds.venue_id
    )
  );

-- Busy blocks intentionally contain no sensitive detail (just a date range
-- tied to a venue_id), so every authenticated role can read them -- this is
-- what lets a planner pre-screen availability across all venues before
-- submitting a request. Only the owning venue manager or a CVB admin can
-- write (writes happen via the sync action, run as the signed-in venue
-- manager or admin who owns/administers that feed).
create policy "venue_busy_blocks read all authenticated"
  on public.venue_busy_blocks for select
  to authenticated
  using (true);

create policy "venue_busy_blocks write own or admin"
  on public.venue_busy_blocks for all
  to authenticated
  using (
    exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'cvb_admin')
    or exists (
      select 1 from public.profiles p
      where p.id = auth.uid() and p.role = 'venue_manager' and p.venue_id = venue_busy_blocks.venue_id
    )
  )
  with check (
    exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'cvb_admin')
    or exists (
      select 1 from public.profiles p
      where p.id = auth.uid() and p.role = 'venue_manager' and p.venue_id = venue_busy_blocks.venue_id
    )
  );

-- venue_calendar_status view -------------------------------------------------
-- Planners need to know WHETHER a venue has a calendar connected (so a
-- venue with zero upcoming busy blocks can be shown as "nothing synced yet"
-- rather than misread as "wide open"), but must never see the feed URL
-- itself, which can embed a private Google/iCloud token. This view exposes
-- only the non-sensitive columns and (as a view owned by the migration
-- role) is readable by all authenticated users regardless of the stricter
-- row-level security on venue_calendar_feeds itself.
create view public.venue_calendar_status as
  select venue_id, provider, last_synced_at, last_sync_status
  from public.venue_calendar_feeds;

grant select on public.venue_calendar_status to authenticated;
