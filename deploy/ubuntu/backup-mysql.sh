#!/usr/bin/env bash
set -euo pipefail

# Required variables: MYSQL_DATABASE, MYSQL_USER, MYSQL_PASSWORD. MYSQL_HOST defaults to 127.0.0.1.
: "${MYSQL_DATABASE:?Set MYSQL_DATABASE before running this backup script}"
: "${MYSQL_USER:?Set MYSQL_USER before running this backup script}"
: "${MYSQL_PASSWORD:?Set MYSQL_PASSWORD before running this backup script}"
MYSQL_HOST="${MYSQL_HOST:-127.0.0.1}"
BACKUP_DIR="${BACKUP_DIR:-/var/backups/page-and-pine}"
mkdir -p "$BACKUP_DIR"
STAMP="$(date -u +%Y%m%dT%H%M%SZ)"
export MYSQL_PWD="$MYSQL_PASSWORD"
mysqldump --host="$MYSQL_HOST" --user="$MYSQL_USER" --single-transaction --routines --events "$MYSQL_DATABASE" | gzip > "$BACKUP_DIR/page-and-pine-${STAMP}.sql.gz"
unset MYSQL_PWD
find "$BACKUP_DIR" -type f -name 'page-and-pine-*.sql.gz' -mtime +14 -delete
echo "Backup created: $BACKUP_DIR/page-and-pine-${STAMP}.sql.gz"
