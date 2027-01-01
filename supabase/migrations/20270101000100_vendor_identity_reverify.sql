-- H1: a verified vendor who changes identity details goes back to "pending".
-- Run after supabase/vendor-requests.sql. Safe to run more than once. No data is changed.
-- Table Editor and the service role are not affected, so you can still verify vendors there.
begin;

create or replace function public.vendors_guard()
returns trigger
language plpgsql security invoker set search_path = ''
as $$
begin
  -- only calls that come from the website or the public API
  if current_user not in ('anon', 'authenticated') then
    return new;
  end if;

  if tg_op = 'INSERT' then
    if new.status is distinct from 'pending' then
      raise exception 'You cannot set the verification status.' using errcode = '42501';
    end if;
    return new;
  end if;

  if new.status is distinct from old.status or new.owner_id is distinct from old.owner_id then
    raise exception 'You cannot change the verification status or owner.' using errcode = '42501';
  end if;

  if old.status = 'verified'
     and (new.business_name, new.contact_name, new.phone, new.city, new.state, new.pincode, new.gst_number)
         is distinct from
         (old.business_name, old.contact_name, old.phone, old.city, old.state, old.pincode, old.gst_number)
  then
    new.status := 'pending';
  end if;
  return new;
end;
$$;

revoke all on function public.vendors_guard() from public, anon, authenticated;

drop trigger if exists vendors_guard on public.vendors;
create trigger vendors_guard
  before insert or update on public.vendors
  for each row execute function public.vendors_guard();

-- the older optional trigger covered only name and GST; the one above includes both
drop trigger if exists vendors_reverify on public.vendors;

-- Second line of defence: browsers have no write right on status or owner_id.
revoke insert, update on public.vendors from anon, authenticated;
grant insert (business_name, contact_name, phone, city, state, pincode, categories, services, experience_years, gst_number, about)
  on public.vendors to authenticated;
grant update (business_name, contact_name, phone, city, state, pincode, categories, services, experience_years, gst_number, about)
  on public.vendors to authenticated;

commit;
