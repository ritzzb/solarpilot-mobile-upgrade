-- OPTIONAL. Run only if you want it, after vendor-requests.sql.
-- A verified partner who changes the business name or GST number from the website goes back
-- to "pending" until you verify them again. Edits made in the Table Editor are not affected.

-- Stop if the security migrations are already applied: running this file again would undo them.
do $$
begin
  if to_regprocedure('public.vendors_guard()') is not null
     or to_regprocedure('private.vendor_listings()') is not null
     or exists (select 1 from pg_catalog.pg_proc
                where oid = to_regprocedure('public.limit_design_requests()') and prosrc like '%pg_advisory%') then
    raise exception 'Security migrations are already applied. Do not run this older file again.';
  end if;
end;
$$;

create or replace function public.reverify_vendor()
returns trigger
language plpgsql set search_path = ''
as $$
begin
  if current_user = 'authenticated'
     and old.status = 'verified'
     and (new.business_name is distinct from old.business_name
          or new.gst_number is distinct from old.gst_number) then
    new.status := 'pending';
  end if;
  return new;
end;
$$;

drop trigger if exists vendors_reverify on public.vendors;
create trigger vendors_reverify
  before update on public.vendors
  for each row execute function public.reverify_vendor();
