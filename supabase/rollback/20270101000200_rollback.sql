-- Undoes M1 (restores the earlier limit function, which parallel calls can bypass).
begin;
create or replace function public.limit_design_requests()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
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
commit;
