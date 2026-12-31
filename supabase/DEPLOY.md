# Applying the security migrations

Nothing here runs by itself. You apply it in Supabase > SQL Editor.

## Before
1. Back up the database (Dashboard > Database > Backups, or `supabase db dump`).
2. Run `inspect.sql` (read only) and keep the result. It records your current settings.
3. Check that no policy of your own uses `email_confirmed` or `vendor_is_verified`.
   Migration 0400 stops without changing anything if one does.
4. Try it on a separate test project first if you have one.

## Apply, in this order, one file per run
1. `migrations/20270101000100_vendor_identity_reverify.sql`
2. `migrations/20270101000200_request_limit_lock.sql`
3. `migrations/20270101000300_vendor_services_check.sql` (read any warning it prints)
4. `migrations/20270101000400_private_definer_functions.sql`
5. `migrations/20270101000500_function_default_privileges.sql`

Then merge the pull request so the website shows the new notices. Apply the SQL first:
the notice promises re-verification, which only the database does.

Do **not** add `private` to Settings > API > Exposed schemas.
Do **not** run `vendor-requests.sql` or `optional-reverify.sql` again; they now refuse to run.

## After
- Run `inspect.sql` again: the three views should show `security_invoker=true`.
- Open the marketplace signed out, send a test enquiry from a test customer, open the vendor
  inbox, choose the installer, and check the phone number appears only then.
- Rename a test vendor on the website: it should become `pending`.
- Run Security Advisor again.
- Review already-verified vendors once: earlier identity changes are not detected.

## If Security Advisor or a vendor row needs attention
A vendor row with a service outside the list cannot be updated until the list is fixed.
To suspend one, change both at once:
`update public.vendors set status = 'suspended', services = '{Maintenance}' where id = '...';`

## Roll back
Run the files in `rollback/` in reverse order (0500 first). Roll back only the step that
causes trouble where possible, but roll back 0400 before 0200 or 0100 if you undo everything.
Rollback restores the versions in `vendor-requests.sql`. If your live database differed,
use the `inspect.sql` result you saved. Rolling back reopens the matching weakness.

## Local tests
`tests/security.test.sh` needs a throwaway local PostgreSQL. Never point it at Supabase.
