-- M1: make the request limits hold when many calls arrive at once.
-- Each customer's inserts now run one at a time. Limits are unchanged:
-- 5 per hour, 15 per day, one per vendor per day. Safe to run more than once.
begin;

create or replace function public.limit_design_requests()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  -- held until this transaction ends, so the counts below include every earlier request
  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended('design_requests:' || new.customer_id::text, 0));

  if (select count(*) from public.design_requests
      where customer_id = new.customer_id and created_at > now() - interval '1 hour') >= 5 then
    raise exception 'Too many requests. Please try again in an hour.' using errcode = 'P0001';
  end if;
  if (select count(*) from public.design_requests
      where customer_id = new.customer_id and created_at > now() - interval '1 day') >= 15 then
    raise exception 'Daily request limit reached. Please try again tomorrow.' using errcode = 'P0001';
  end if;
  if exists (select 1 from public.design_requests
             where customer_id = new.customer_id and vendor_id = new.vendor_id
               and created_at > now() - interval '1 day') then
    raise exception 'You already sent a request to this installer today.' using errcode = 'P0001';
  end if;
  return new;
end;
$$;

revoke all on function public.limit_design_requests() from public, anon, authenticated;

drop trigger if exists design_requests_limit on public.design_requests;
create trigger design_requests_limit
  before insert on public.design_requests
  for each row execute function public.limit_design_requests();

commit;
