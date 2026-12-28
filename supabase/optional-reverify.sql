-- OPTIONAL. Run only if you want it, after vendor-requests.sql.
-- A verified partner who changes the business name or GST number from the website goes back
-- to "pending" until you verify them again. Edits made in the Table Editor are not affected.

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
