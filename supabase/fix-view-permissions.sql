-- Run once in Supabase > SQL Editor if you ran an older copy of vendor-requests.sql.
-- It only removes write rights on the three views. No tables, data or RLS policies change.

revoke all on public.vendor_listings from public, anon, authenticated;
grant select on public.vendor_listings to anon, authenticated;

revoke all on public.vendor_inbox from public, anon, authenticated;
grant select on public.vendor_inbox to authenticated;

revoke all on public.customer_requests from public, anon, authenticated;
grant select on public.customer_requests to authenticated;

-- Check: every row returned should say SELECT.
select table_name, grantee, privilege_type
from information_schema.role_table_grants
where table_schema = 'public'
  and table_name in ('vendor_listings', 'vendor_inbox', 'customer_requests')
  and grantee in ('anon', 'authenticated')
order by 1, 2, 3;
