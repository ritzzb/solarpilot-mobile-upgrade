-- Undoes M2.
alter table public.vendors drop constraint if exists vendors_services_allowed;
