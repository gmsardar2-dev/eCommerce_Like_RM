#!/usr/bin/env bash
set -euo pipefail

DOMAIN="${1:?Usage: ./enable-https.sh shop.example.com admin@example.com}"
EMAIL="${2:?Usage: ./enable-https.sh shop.example.com admin@example.com}"

sudo apt-get update
sudo apt-get install -y certbot python3-certbot-nginx
sudo certbot --nginx --non-interactive --agree-tos --email "$EMAIL" --redirect -d "$DOMAIN" -d "www.$DOMAIN"
sudo certbot renew --dry-run
echo "HTTPS is active for $DOMAIN and www.$DOMAIN."
