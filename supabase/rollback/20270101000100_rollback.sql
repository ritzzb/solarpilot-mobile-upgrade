-- Undoes H1. This reopens the hole.
-- If you had run optional-reverify.sql before, its name and GST check is switched back on.
begin;
drop trigger if exists vendors_guard on public.vendors;
drop function if exists public.vendors_guard();
do $$
begin
  if to_regprocedure('public.reverify_vendor()') is not null then
    drop trigger if exists vendors_reverify on public.vendors;
    create trigger vendors_reverify
      before update on public.vendors
      for each row execute function public.reverify_vendor();
  end if;
end;
$$;
commit;
