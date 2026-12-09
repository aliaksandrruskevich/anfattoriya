#!/bin/bash
set -euo pipefail

DATE=$(date +%Y%m%d-%H%M)
mkdir -p /var/backups

if [ -z "${DB_USER:-}" ] || [ -z "${DB_NAME:-}" ]; then
  echo "Error: DB_USER and DB_NAME environment variables must be set." >&2
  exit 1
fi

if [ -n "${DB_PASS:-}" ]; then
  MYSQL_PWD="$DB_PASS" mysqldump -u "$DB_USER" "$DB_NAME" > "/var/backups/fattoria-$DATE.sql"
else
  mysqldump -u "$DB_USER" "$DB_NAME" > "/var/backups/fattoria-$DATE.sql"
fi

# Удаляем бэкапы старше 7 дней
find /var/backups -name "fattoria-*.sql" -mtime +7 -delete
