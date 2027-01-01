-- Restores Supabase's usual defaults for new functions.
alter default privileges grant execute on functions to public;
alter default privileges in schema public grant execute on functions to anon, authenticated;
