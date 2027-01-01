-- M2: only the services offered on the website can be stored.
-- Keep this list the same as SERVICE_OPTIONS in vendors.ts.
-- Safe to run more than once. No row is changed or deleted: if an existing row breaks the
-- rule, it stays as it is, the rule applies to new writes, and you get a notice.
begin;

alter table public.vendors drop constraint if exists vendors_services_allowed;
alter table public.vendors add constraint vendors_services_allowed check (
  array_ndims(services) = 1
  and array_ndims(categories) = 1
  and cardinality(services) <= 8
  and services <@ array['Rooftop Solar', 'On-grid Systems', 'Off-grid and Hybrid', 'Solar Pumps',
                        'Commercial Solar', 'System Design', 'Maintenance', 'Net Metering Help']::text[]
) not valid;

do $$
declare bad text;
begin
  select string_agg(id::text, ', ') into bad from public.vendors
  where not (array_ndims(services) = 1 and array_ndims(categories) = 1 and cardinality(services) <= 8
    and services <@ array['Rooftop Solar', 'On-grid Systems', 'Off-grid and Hybrid', 'Solar Pumps',
                          'Commercial Solar', 'System Design', 'Maintenance', 'Net Metering Help']::text[]);
  if bad is null then
    alter table public.vendors validate constraint vendors_services_allowed;
  else
    raise warning 'Vendors with services outside the list (fix them in Table Editor): %', bad;
  end if;
end;
$$;

commit;
