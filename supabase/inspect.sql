-- READ ONLY. Lists security settings, no customer data.
select 'table' as section, c.relname::text as item,
       'rls=' || c.relrowsecurity || ' options=' || coalesce(c.reloptions::text,'-') as detail
from pg_class c where c.relnamespace = 'public'::regnamespace and c.relkind in ('r','v','m')
union all
select 'policy', tablename || '.' || policyname,
       cmd || ' to ' || roles::text || ' using=' || coalesce(qual,'-') || ' check=' || coalesce(with_check,'-')
from pg_policies where schemaname in ('public','storage')
union all
select 'table grant', table_name || ' -> ' || grantee, string_agg(privilege_type, ',' order by privilege_type)
from information_schema.role_table_grants
where table_schema = 'public' and grantee in ('anon','authenticated') group by table_name, grantee
union all
select 'column grant', table_name || ' -> ' || grantee || ' ' || privilege_type, string_agg(column_name, ',' order by column_name)
from information_schema.column_privileges
where table_schema = 'public' and grantee in ('anon','authenticated') and privilege_type in ('INSERT','UPDATE')
group by table_name, grantee, privilege_type
union all
select 'function', p.proname::text,
       'definer=' || p.prosecdef || ' anon=' || has_function_privilege('anon', p.oid, 'execute')
       || ' signed_in=' || has_function_privilege('authenticated', p.oid, 'execute')
from pg_proc p where p.pronamespace = 'public'::regnamespace
union all
select 'trigger', c.relname || '.' || t.tgname, pg_get_triggerdef(t.oid)
from pg_trigger t join pg_class c on c.oid = t.tgrelid
where not t.tgisinternal and c.relnamespace in ('public'::regnamespace, 'auth'::regnamespace)
order by 1, 2;
