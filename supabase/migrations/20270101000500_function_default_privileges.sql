-- L2, for the future: new functions you create are no longer callable by everyone by default.
-- Affects only functions created AFTER this runs, by the role that runs it (normally "postgres").
-- If the website must call a new function with rpc(), grant it explicitly, for example:
--   grant execute on function public.my_function() to authenticated;
-- Safe to run more than once. Existing functions are not touched.
alter default privileges revoke execute on functions from public;
alter default privileges in schema public revoke execute on functions from anon, authenticated;
