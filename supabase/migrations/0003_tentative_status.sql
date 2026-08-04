-- Fayetteville Area CVB Booking Request Dashboard
-- Adds a tentative hold status and a request status rollup trigger.
-- NOTE: this file is saved for history/reference. It was actually applied
-- to the live database in two separate manual steps via the Supabase SQL
-- Editor, because Postgres will not allow a new enum value to be used in
-- the same transaction/script that adds it. If applying this file fresh
-- to a new database, split it at the "PART B" marker below and run each
-- part as a separate query.

alter type venue_response_status add value if not exists 'tentative';

-- ============== PART B (run separately, after Part A) ==============

create or replace function public.recompute_request_status(p_request_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_total int;
  v_accepted int;
  v_declined int;
  v_tentative int;
  v_new_status request_status;
begin
  select count(*),
         count(*) filter (where status = 'accepted'),
         count(*) filter (where status = 'declined'),
         count(*) filter (where status = 'tentative')
    into v_total, v_accepted, v_declined, v_tentative
  from public.request_venues
  where request_id = p_request_id;

  if v_total = 0 then
    return;
  end if;

  if v_accepted > 0 then
    v_new_status := 'confirmed';
  elsif v_declined = v_total then
    v_new_status := 'declined';
  elsif v_tentative > 0 or v_declined > 0 then
    v_new_status := 'out_for_review';
  else
    v_new_status := 'submitted';
  end if;

  update public.requests
  set status = v_new_status
  where id = p_request_id
    and status is distinct from v_new_status;
end;
$$;

create or replace function public.rollup_request_status_trigger()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  perform public.recompute_request_status(coalesce(new.request_id, old.request_id));
  return coalesce(new, old);
end;
$$;

drop trigger if exists request_venues_status_rollup on public.request_venues;
create trigger request_venues_status_rollup
  after insert or update or delete on public.request_venues
  for each row execute function public.rollup_request_status_trigger();

do $$
declare
  r record;
begin
  for r in select id from public.requests loop
    perform public.recompute_request_status(r.id);
  end loop;
end $$;