#!/usr/bin/env bash
# شغّل كل الاختبارات وأظهر ملخص
cd "$(dirname "$0")"
fail=0
for t in rules_selftest t_login t_order t_order2 t_xss t_admin t_customer t_images t_i18n t_legacy t_rules_e2e; do
  printf "%-16s " "$t"; out=$(node "$t.js" 2>&1 | grep -E "passed|CRASH" | tail -1); echo "${out:-NO RESULT}"
  echo "$out" | grep -q "passed" || fail=1
done
exit $fail
