#!/usr/bin/env bash
set -euo pipefail

HOSTS_ENTRY="127.0.0.1 harness-forge.test demo.harness-forge.test"

if grep -q "harness-forge.test" /etc/hosts; then
  echo "✓ Local domains already configured in /etc/hosts"
else
  echo "Adding local test domains to /etc/hosts (requires sudo)..."
  echo "$HOSTS_ENTRY" | sudo tee -a /etc/hosts > /dev/null
  echo "✓ Successfully added test domains to /etc/hosts"
fi

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_DIR="$(dirname "$SCRIPT_DIR")"
NGINX_CONF_SRC="$REPO_DIR/infrastructure/nginx/harness-forge.test.conf"
NGINX_CONF_DEST="/etc/nginx/sites-enabled/harness-forge.test.conf"

if [ -d "/etc/nginx/sites-enabled" ]; then
  if [ ! -f "$NGINX_CONF_DEST" ]; then
    echo "Linking harness-forge.test.conf into /etc/nginx/sites-enabled/..."
    sudo ln -sf "$NGINX_CONF_SRC" "$NGINX_CONF_DEST"
    sudo nginx -t && sudo systemctl reload nginx
    echo "✓ Host Nginx configured and reloaded on port 80!"
  else
    echo "✓ Host Nginx configuration already active in /etc/nginx/sites-enabled/"
  fi
fi
