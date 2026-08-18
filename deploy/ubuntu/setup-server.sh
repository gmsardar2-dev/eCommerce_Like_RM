#!/usr/bin/env bash
set -euo pipefail

# Run once as a sudo-capable Ubuntu user after Node.js 20+ and pnpm are installed.
APP_DIR="${APP_DIR:-/var/www/page-and-pine}"
APP_USER="${APP_USER:-${SUDO_USER:-$USER}}"

if ! command -v node >/dev/null 2>&1; then
  echo "Node.js 20+ is required. Install Node.js, then rerun this script." >&2
  exit 1
fi

NODE_MAJOR="$(node -p 'process.versions.node.split(".")[0]')"
if [ "$NODE_MAJOR" -lt 20 ]; then
  echo "Node.js 20+ is required; found $(node --version)." >&2
  exit 1
fi

sudo apt-get update
sudo apt-get install -y nginx mysql-server ufw
sudo npm install --global pm2
sudo mkdir -p "$APP_DIR" /var/backups/page-and-pine
sudo chown -R "$APP_USER":"$APP_USER" "$APP_DIR" /var/backups/page-and-pine
sudo ufw allow OpenSSH
sudo ufw allow 'Nginx Full'
echo "Server prerequisites installed. Copy the project to $APP_DIR and follow docs/DEPLOY_UBUNTU.md."
