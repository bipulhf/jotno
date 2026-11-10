#!/usr/bin/env bash
# Nightly database backup (docs/08-deployment.md Part H): pg_dump → gzip → age-encrypt → R2.
# Needs in .env.production: BACKUP_AGE_RECIPIENT, BACKUP_S3_BUCKET, S3_ENDPOINT, S3_ACCESS_KEY_ID, S3_SECRET_ACCESS_KEY.
# Files in R2 are not copied here: R2 keeps them; enable R2 object versioning for undo.
set -euo pipefail
cd "$(dirname "$0")/.."

ENV_FILE="${ENV_FILE:-.env.production}"
set -a
# shellcheck disable=SC1090
source "$ENV_FILE"
set +a

: "${BACKUP_AGE_RECIPIENT:?set BACKUP_AGE_RECIPIENT (age public key) in $ENV_FILE}"
: "${BACKUP_S3_BUCKET:?set BACKUP_S3_BUCKET in $ENV_FILE}"

stamp="$(date -u +%Y-%m-%dT%H%M%SZ)"
name="jotno-${stamp}.sql.gz.age"
tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT

docker compose -f infra/docker-compose.prod.yml exec -T postgres \
  pg_dump -U jotno --no-owner --clean --if-exists jotno \
  | gzip -9 \
  | age -r "$BACKUP_AGE_RECIPIENT" > "$tmp/$name"

AWS_ACCESS_KEY_ID="$S3_ACCESS_KEY_ID" AWS_SECRET_ACCESS_KEY="$S3_SECRET_ACCESS_KEY" \
  aws s3 cp "$tmp/$name" "s3://${BACKUP_S3_BUCKET}/db/${name}" --endpoint-url "$S3_ENDPOINT" --only-show-errors

# keep 30 days of nightly backups
cutoff="$(date -u -d '30 days ago' +%Y-%m-%d)"
AWS_ACCESS_KEY_ID="$S3_ACCESS_KEY_ID" AWS_SECRET_ACCESS_KEY="$S3_SECRET_ACCESS_KEY" \
  aws s3 ls "s3://${BACKUP_S3_BUCKET}/db/" --endpoint-url "$S3_ENDPOINT" \
  | awk '{print $4}' \
  | while read -r f; do
      d="$(echo "$f" | sed -E 's/^jotno-([0-9]{4}-[0-9]{2}-[0-9]{2}).*/\1/')"
      if [[ "$d" < "$cutoff" ]]; then
        AWS_ACCESS_KEY_ID="$S3_ACCESS_KEY_ID" AWS_SECRET_ACCESS_KEY="$S3_SECRET_ACCESS_KEY" \
          aws s3 rm "s3://${BACKUP_S3_BUCKET}/db/${f}" --endpoint-url "$S3_ENDPOINT" --only-show-errors
      fi
    done

echo "uploaded ${name}"
