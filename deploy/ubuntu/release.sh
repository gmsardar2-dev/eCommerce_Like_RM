#!/usr/bin/env bash
set -euo pipefail

APP_DIR="${APP_DIR:-/var/www/page-and-pine}"
cd "$APP_DIR"

test -f .env || { echo "Missing $APP_DIR/.env. Copy .env.example and set every required secret." >&2; exit 1; }
set -a
. ./.env
set +a

pnpm install --frozen-lockfile
pnpm db:migrate
pnpm db:seed
pnpm build
pm2 startOrReload deploy/ubuntu/ecosystem.config.cjs --env production
pm2 save
BASE_URL="http://127.0.0.1:${PORT:-3000}" pnpm release:verify
echo "Release completed. Validate the public URL through Nginx before announcing the deployment."
