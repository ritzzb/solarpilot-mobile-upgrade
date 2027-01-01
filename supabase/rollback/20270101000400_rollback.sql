-- Undoes L1 to L3: restores the original views, helpers and policies. No data is changed.
begin;

-- true when the signed-in user has confirmed their email address
create or replace function public.email_confirmed()
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from auth.users u
    where u.id = auth.uid() and u.email_confirmed_at is not null
  );
$$;

revoke all on function public.email_confirmed() from public;
grant execute on function public.email_confirmed() to authenticated;

create or replace function public.vendor_is_verified(v uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (select 1 from public.vendors where id = v and status = 'verified');
$$;

revoke all on function public.vendor_is_verified(uuid) from public;
grant execute on function public.vendor_is_verified(uuid) to authenticated;

create or replace view public.vendor_listings
with (security_invoker = false) as
  select id, business_name, city, state, pincode, categories, services, experience_years, about
  from public.vendors
  where status = 'verified';

-- Supabase may grant anon and authenticated full rights on new objects, so revoke from them too.
revoke all on public.vendor_listings from public, anon, authenticated;
grant select on public.vendor_listings to anon, authenticated;

create or replace view public.vendor_inbox
with (security_invoker = false) as
  select r.id, r.created_at, r.customer_city, r.project_type, r.message, r.kwp, r.panels, r.status,
         case when r.status = 'chosen' then r.customer_name end as customer_name,
         case when r.status = 'chosen' then r.customer_phone end as customer_phone
  from public.design_requests r
  join public.vendors v on v.id = r.vendor_id
  where v.owner_id = auth.uid() and v.status = 'verified';

-- Supabase may grant anon and authenticated full rights on new objects, so revoke from them too.
revoke all on public.vendor_inbox from public, anon, authenticated;
grant select on public.vendor_inbox to authenticated;

create or replace view public.customer_requests
with (security_invoker = false) as
  select r.id, r.created_at, r.status, r.project_type, r.kwp, r.panels,
         v.business_name as vendor_name, v.city as vendor_city
  from public.design_requests r
  join public.vendors v on v.id = r.vendor_id
  where r.customer_id = auth.uid();

-- Supabase may grant anon and authenticated full rights on new objects, so revoke from them too.
revoke all on public.customer_requests from public, anon, authenticated;
grant select on public.customer_requests to authenticated;

drop policy if exists vendors_insert_own on public.vendors;
create policy vendors_insert_own on public.vendors
  for insert to authenticated
  with check (owner_id = auth.uid() and status = 'pending' and public.email_confirmed());

drop policy if exists requests_insert_own on public.design_requests;
create policy requests_insert_own on public.design_requests
  for insert to authenticated
  with check (
    customer_id = auth.uid()
    and status = 'sent'
    and public.email_confirmed()
    and public.vendor_is_verified(vendor_id)
  );

drop function if exists private.vendor_listings();
drop function if exists private.vendor_inbox();
drop function if exists private.customer_requests();
drop function if exists private.mask_phone(text);
drop function if exists private.email_confirmed();
drop function if exists private.vendor_is_verified(uuid);
drop schema if exists private;  -- fails, and keeps everything, if you added other objects to it

commit;
