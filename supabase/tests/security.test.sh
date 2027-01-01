#!/usr/bin/env bash
# Security tests on a THROWAWAY local PostgreSQL (15+). Never point this at Supabase.
# Usage: PGHOST=/path/to/socket PGPORT=5432 PGUSER=postgres bash supabase/tests/security.test.sh
set -u
cd "$(dirname "$0")/.."
case "${PGHOST:-}" in /*|localhost|127.0.0.1) ;; *) echo "Set PGHOST to a local server."; exit 2 ;; esac
export PGDATABASE=solarpilot_sectest PGOPTIONS='-c client_min_messages=warning'
PASS=0; FAIL=0

file() { psql -X -q -v ON_ERROR_STOP=1 -f "$1" 2>&1; }
sql()  { psql -X -qAt -v ON_ERROR_STOP=1 -c "$1" 2>&1; }
# run SQL as an API role: as <anon|authenticated> <user-suffix> <sql>
as()   { psql -X -qAt -v ON_ERROR_STOP=1 -c "set role $1" -c "set request.jwt.claim.sub = '$(uid "$2")'" -c "$3" 2>&1; }
uid()  { [ -z "$1" ] || printf '00000000-0000-0000-0000-0000000000%s' "$1"; }
ok()   { PASS=$((PASS+1)); echo "PASS  $1"; }
bad()  { FAIL=$((FAIL+1)); echo "FAIL  $1 -> $2"; }
eq()   { [ "$3" = "$2" ] && ok "$1" || bad "$1" "expected [$2] got [$3]"; }
denied() { echo "$3" | grep -qiE "$2" && ok "$1" || bad "$1" "expected /$2/ got [$3]"; }
must() { out=$("$@") || { echo "SETUP FAILED: $out"; exit 1; }; }

psql -X -q -d postgres -c "drop database if exists solarpilot_sectest" -c "create database solarpilot_sectest" || exit 2
must file tests/supabase-shim.sql
must file vendor-requests.sql
# A=customer B=customer C=customer 1,2=vendors CC=unconfirmed
must sql "insert into auth.users values ('$(uid 0a)',now()),('$(uid 0b)',now()),('$(uid 0c)',now()),('$(uid f1)',now()),('$(uid f2)',now()),('$(uid cc)',null)"
NEWVENDOR="insert into public.vendors(business_name,contact_name,phone,city,state,pincode,categories,services,experience_years) values"
must as authenticated f1 "$NEWVENDOR ('Alpha Solar','Ann','9000000001','Pune','Maharashtra','411001','{Residential}','{Rooftop Solar}',3)"
must as authenticated f2 "$NEWVENDOR ('Beta Solar','Bob','9000000002','Pune','Maharashtra','411001','{Residential}','{Rooftop Solar}',3)"
must sql "update public.vendors set status='verified'"
V1=$(sql "select id from public.vendors where business_name='Alpha Solar'")
V2=$(sql "select id from public.vendors where business_name='Beta Solar'")

apply() { for f in migrations/*.sql; do must file "$f"; done; }
apply; ok "migrations apply"
apply; ok "migrations apply a second time"

req() { echo "insert into public.design_requests(vendor_id,customer_name,customer_phone,customer_city,project_type,message,kwp) values ('$1','Cust','9111111111','Pune','Residential','$2',3.5)"; }

echo "# self-verification"
denied "vendor cannot set status" "permission denied" "$(as authenticated f1 "update public.vendors set status='verified'")"
denied "vendor cannot change owner" "permission denied" "$(as authenticated f1 "update public.vendors set owner_id='$(uid 0a)'")"
denied "unconfirmed email cannot register" "row-level security" "$(as authenticated cc "$NEWVENDOR ('Fake','Fay','9000000003','Pune','Maharashtra','411001','{Residential}','{Maintenance}',1)")"
must sql "grant update on public.vendors to authenticated; grant insert on public.vendors to authenticated"
denied "trigger blocks self-verify even with wide grants" "cannot change the verification" "$(as authenticated f1 "update public.vendors set status='rejected'")"
denied "trigger blocks verified insert even with wide grants" "cannot set the verification" "$(as authenticated 0c "insert into public.vendors(business_name,contact_name,phone,city,state,pincode,categories,services,experience_years,status) values ('Cee','Cee','9000000004','Pune','Maharashtra','411001','{Residential}','{Maintenance}',1,'verified')")"
apply

echo "# identity changes"
status() { sql "select status from public.vendors where id='$V1'"; }
reverify() { must sql "update public.vendors set status='verified' where id='$V1'"; }
for change in "business_name='Other Brand'" "contact_name='Someone Else'" "phone='9999999999'" "city='Mumbai'" "state='Gujarat'" "pincode='400001'" "gst_number='27ABCDE1234F1Z5'"; do
  reverify
  must as authenticated f1 "update public.vendors set $change"
  eq "change of ${change%%=*} -> pending" pending "$(status)"
done
eq "pending vendor leaves public list" 0 "$(as anon '' "select count(*) from public.vendor_listings where id='$V1'")"
reverify
must as authenticated f1 "update public.vendors set about='New text', experience_years=4, services='{Maintenance}', business_name=business_name"
eq "non-identity edit keeps verified" verified "$(status)"
must sql "update public.vendors set business_name='Alpha Solar' where id='$V1'"
eq "admin edit keeps verified" verified "$(status)"

echo "# services validation"
for v in "array[repeat('A',100000)]" "array['Call 9999999999']" "array[null]::text[]" "array['Maintenance',null]" "array_fill('Maintenance'::text,array[9])" "array[['Maintenance'],['Maintenance']]" "array[]::text[]"; do
  denied "rejects services=$v" "violates check constraint" "$(as authenticated f1 "update public.vendors set services=$v")"
done
eq "accepts all eight services" "" "$(as authenticated f1 "update public.vendors set services=array['Rooftop Solar','On-grid Systems','Off-grid and Hybrid','Solar Pumps','Commercial Solar','System Design','Maintenance','Net Metering Help']")"
APP=$(sed -n '/SERVICE_OPTIONS = \[/,/\]/p' ../vendors.ts | grep -o "'[^']*'" | sort)
DB=$(sed -n '/services <@ array\[/,/\]::text/p' migrations/20270101000300_vendor_services_check.sql | head -2 | grep -o "'[^']*'" | sort)
eq "database list matches SERVICE_OPTIONS" "$APP" "$DB"

echo "# customer and vendor isolation"
must as authenticated 0a "$(req "$V1" 'call +91 98765-43210 or 9 8 7 6 5 4 3 2 1 0, budget 250000 for 5000 units')"
eq "customer B sees nothing of A" "0|0" "$(as authenticated 0b "select (select count(*) from public.design_requests),(select count(*) from public.customer_requests)")"
eq "customer B cannot update A" 0 "$(as authenticated 0b "with u as (update public.design_requests set status='chosen' returning 1) select count(*) from u")"
eq "customer A sees own history" "Alpha Solar|3.50" "$(as authenticated 0a "select vendor_name, kwp from public.customer_requests")"
eq "name and phone hidden before choice" "|" "$(as authenticated f1 "select customer_name, customer_phone from public.vendor_inbox")"
eq "typed numbers masked before choice" "call [number hidden] or [number hidden], budget 250000 for 5000 units" "$(as authenticated f1 "select message from public.vendor_inbox")"
eq "other vendor sees no requests" 0 "$(as authenticated f2 "select count(*) from public.vendor_inbox")"
eq "vendor reads only own vendor row" "Beta Solar" "$(as authenticated f2 "select business_name from public.vendors")"
eq "vendor cannot read requests table" 0 "$(as authenticated f1 "select count(*) from public.design_requests")"
must as authenticated 0a "update public.design_requests set status='chosen'"
eq "phone visible after choice" "Cust|9111111111" "$(as authenticated f1 "select customer_name, customer_phone from public.vendor_inbox")"
denied "message unmasked after choice" "98765-43210" "$(as authenticated f1 "select message from public.vendor_inbox")"
denied "anon cannot read vendors" "permission denied" "$(as anon '' "select * from public.vendors")"
denied "anon cannot read requests" "permission denied" "$(as anon '' "select * from public.design_requests")"
denied "anon cannot read inbox" "permission denied" "$(as anon '' "select * from public.vendor_inbox")"
denied "anon cannot read history" "permission denied" "$(as anon '' "select * from public.customer_requests")"
denied "anon cannot write through listing view" "permission denied|cannot delete" "$(as anon '' "delete from public.vendor_listings")"
eq "anon sees verified listings" 2 "$(as anon '' "select count(*) from public.vendor_listings")"

echo "# SECURITY DEFINER permissions"
eq "no security definer view left" 3 "$(sql "select count(*) from pg_class where relnamespace='public'::regnamespace and relkind='v' and reloptions::text like '%security_invoker=true%'")"
eq "no public definer function callable by API roles" 0 "$(sql "select count(*) from pg_proc where pronamespace='public'::regnamespace and prosecdef and (has_function_privilege('anon',oid,'execute') or has_function_privilege('authenticated',oid,'execute'))")"
eq "anon can run only the listing function" vendor_listings "$(sql "select string_agg(proname, ',' order by proname) from pg_proc where pronamespace='private'::regnamespace and has_function_privilege('anon',oid,'execute')")"
denied "anon cannot run inbox function" "permission denied" "$(as anon '' "select * from private.vendor_inbox()")"
must sql "create function public.future_fn() returns int language sql as 'select 1'"
denied "new functions are not public" "permission denied" "$(as anon '' "select public.future_fn()")"

echo "# rate limits"
must sql "delete from public.design_requests"   # test database only
parallel() { # parallel <user> <vendor ids...>: all calls overlap
  local u=$1; shift
  for v in "$@"; do
    psql -X -q -c "begin" -c "set local role authenticated" -c "set local request.jwt.claim.sub = '$(uid "$u")'" \
      -c "$(req "$v" x)" -c "select pg_sleep(0.3)" -c "commit" >/dev/null 2>&1 &
  done; wait
}
count() { sql "select count(*) from public.design_requests where customer_id='$(uid "$1")'"; }
parallel 0a $(for i in $(seq 12); do echo "$V1"; done)
eq "12 parallel calls to one vendor store 1" 1 "$(count 0a)"
for i in $(seq 20); do must sql "insert into auth.users values ('$(uid $((10+i)))',now())"; must as authenticated $((10+i)) "$NEWVENDOR ('Vendor $i','Name','9000000000','Pune','Maharashtra','411001','{Residential}','{Maintenance}',1)"; done
must sql "update public.vendors set status='verified'"
ALL=$(sql "select id from public.vendors where business_name like 'Vendor %'")
parallel 0b $ALL
eq "20 parallel calls stop at 5 per hour" 5 "$(count 0b)"
denied "one multi-row insert cannot pass the limit" "Too many requests" "$(as authenticated 0c "insert into public.design_requests(vendor_id,customer_name,customer_phone,customer_city,project_type) select id,'Cust','9111111111','Pune','Residential' from public.vendor_listings limit 10")"
for h in 1 2; do must sql "update public.design_requests set created_at = now() - interval '2 hours' where customer_id='$(uid 0b)'"; parallel 0b $ALL; done
must sql "update public.design_requests set created_at = now() - interval '2 hours' where customer_id='$(uid 0b)'"; parallel 0b $ALL
eq "parallel calls stop at 15 per day" 15 "$(count 0b)"

echo "# guards, rollback"
denied "old setup file refuses to run again" "already applied" "$(file vendor-requests.sql)"
denied "old optional file refuses to run again" "already applied" "$(file optional-reverify.sql)"
for f in $(ls rollback/*.sql | sort -r); do must file "$f"; done; ok "all rollbacks run"
eq "after rollback: listings still work" yes "$(as anon '' "select case when count(*) > 0 then 'yes' end from public.vendor_listings")"
eq "after rollback: inbox still works" yes "$(as authenticated f1 "select case when count(*) >= 0 then 'yes' end from public.vendor_inbox")"
must as authenticated 0c "$(req "$V1" again)"; ok "after rollback: enquiries still work"
apply; ok "migrations re-apply after rollback"

echo "# existing bad data is kept"
must sql "alter table public.vendors drop constraint vendors_services_allowed; update public.vendors set services='{Old Thing}' where id='$V2'"
denied "migration warns about the bad row" "outside the list" "$(PGOPTIONS= file migrations/20270101000300_vendor_services_check.sql)"
eq "bad row is left unchanged" '{"Old Thing"}' "$(sql "select services from public.vendors where id='$V2'")"
eq "admin can suspend it while fixing services" suspended "$(sql "update public.vendors set status='suspended', services='{Maintenance}' where id='$V2' returning status")"

psql -X -q -d postgres -c "drop database solarpilot_sectest"
echo "== $PASS passed, $FAIL failed"
[ "$FAIL" -eq 0 ]
