-- Fayetteville Area CVB Booking Request Dashboard
-- Initial schema migration

-- Enum types ---------------------------------------------------------------

create type user_role as enum ('planner', 'venue_manager', 'cvb_admin');

create type request_status as enum (
  'submitted',
  'out_for_review',
  'confirmed',
  'declined'
);

create type venue_response_status as enum ('pending', 'accepted', 'declined');

-- profiles -----------------------------------------------------------------
-- One row per auth user. role is captured at signup and used for routing.
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  full_name text,
  role user_role not null,
  venue_id uuid references public.venues(id) on delete set null,
  created_at timestamptz not null default now()
);

create index profiles_role_idx on public.profiles(role);

-- venues -------------------------------------------------------------------

create table public.venues (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  capacity integer not null check (capacity > 0),
  amenities text[] not null default '{}',
  status text not null default 'active',
  created_at timestamptz not null default now()
);

-- requests -----------------------------------------------------------------
-- A booking request from a planner for one or more venues.
create table public.requests (
  id uuid primary key default gen_random_uuid(),
  planner_id uuid not null references public.profiles(id) on delete cascade,
  event_name text not null,
  event_type text not null,
  start_date date not null,
  end_date date not null,
  attendee_count integer not null check (attendee_count > 0),
  status request_status not null default 'submitted',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint requests_date_order check (end_date >= start_date)
);

create index requests_planner_idx on public.requests(planner_id);
create index requests_status_idx on public.requests(status);

-- request_venues -----------------------------------------------------------
-- Join table: which venues a request was sent to and their individual responses.
create table public.request_venues (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null references public.requests(id) on delete cascade,
  venue_id uuid not null references public.venues(id) on delete cascade,
  status venue_response_status not null default 'pending',
  responded_at timestamptz,
  unique (request_id, venue_id)
);

create index request_venues_request_idx on public.request_venues(request_id);
create index request_venues_venue_idx on public.request_venues(venue_id);

-- updated_at trigger -------------------------------------------------------

create or replace function public.set_updated_at()
returns trigger as $$
begin
  new.updated_at = now();
  return new;
end;
$$ language plpgsql;

create trigger requests_set_updated_at
  before update on public.requests
  for each row execute function public.set_updated_at();

-- Row Level Security -------------------------------------------------------
-- Enable RLS on all tables so policies can be defined.
alter table public.profiles enable row level security;
alter table public.venues enable row level security;
alter table public.requests enable row level security;
alter table public.request_venues enable row level security;

-- profiles policies --------------------------------------------------------

create policy "profiles read all authenticated"
  on public.profiles for select
  to authenticated
  using (true);

create policy "profiles insert self"
  on public.profiles for insert
  to authenticated
  with check (auth.uid() = id);

-- "profiles update self (cannot change role)" - prevents a user from
-- updating their own role even though they own the row. full_name and
-- venue_id are still freely updatable by the row owner.
create policy "profiles update self (cannot change role)"
  on public.profiles for update
  to authenticated
  using (auth.uid() = id)
  with check (
    auth.uid() = id
    and role = (select role from public.profiles where id = auth.uid())
  );

-- venues policies ----------------------------------------------------------

create policy "venues read all authenticated"
  on public.venues for select
  to authenticated
  using (true);

create policy "venues write cvb admin"
  on public.venues for all
  to authenticated
  using (
    exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'cvb_admin')
  )
  with check (
    exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'cvb_admin')
  );

-- requests policies --------------------------------------------------------

create policy "requests planner reads own"
  on public.requests for select
  to authenticated
  using (
    planner_id = auth.uid()
    or exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'cvb_admin')
    or exists (
      select 1
      from public.request_venues rv
      join public.profiles p on p.id = auth.uid()
      where rv.request_id = requests.id
        and p.role = 'venue_manager'
        and p.venue_id = rv.venue_id
    )
  );

create policy "requests planner writes own"
  on public.requests for insert
  to authenticated
  with check (
    planner_id = auth.uid()
    and exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'planner')
  );

create policy "requests cvb admin update"
  on public.requests for update
  to authenticated
  using (
    exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'cvb_admin')
  )
  with check (
    exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'cvb_admin')
  );

-- request_venues policies --------------------------------------------------

create policy "request_venues read per role"
  on public.request_venues for select
  to authenticated
  using (
    exists (
      select 1 from public.requests r
      where r.id = request_venues.request_id
        and (
          r.planner_id = auth.uid()
          or exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'cvb_admin')
          or exists (
            select 1 from public.profiles p
            where p.id = auth.uid()
              and p.role = 'venue_manager'
              and p.venue_id = request_venues.venue_id
          )
        )
    )
  );

create policy "request_venues insert with request"
  on public.request_venues for insert
  to authenticated
  with check (
    exists (
      select 1 from public.requests r
      where r.id = request_venues.request_id and r.planner_id = auth.uid()
    )
  );

create policy "request_venues venue manager update"
  on public.request_venues for update
  to authenticated
  using (
    exists (
      select 1 from public.profiles p
      where p.id = auth.uid()
        and p.role = 'venue_manager'
        and p.venue_id = request_venues.venue_id
    )
  )
  with check (
    exists (
      select 1 from public.profiles p
      where p.id = auth.uid()
        and p.role = 'venue_manager'
        and p.venue_id = request_venues.venue_id
    )
  );

-- Auto-create profile on signup -------------------------------------------

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  user_role_value user_role;
  user_full_name text;
begin
  user_role_value := coalesce(
    nullif(new.raw_user_meta_data->>'role', '')::user_role,
    'planner'::user_role
  );
  user_full_name := new.raw_user_meta_data->>'full_name';

  insert into public.profiles (id, email, full_name, role)
  values (new.id, new.email, user_full_name, user_role_value);

  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();
