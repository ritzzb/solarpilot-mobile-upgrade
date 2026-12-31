-- Undoes H1. This reopens the hole. If you had run optional-reverify.sql before,
-- remove the guard below the first line of that file's trigger section and run it again.
begin;
drop trigger if exists vendors_guard on public.vendors;
drop function if exists public.vendors_guard();
commit;
