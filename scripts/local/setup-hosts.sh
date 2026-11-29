#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_DIR="$(dirname "$SCRIPT_DIR")"

echo "=== Checking Local Domain Resolution ==="

# 1. Check if wildcard DNS is active
if getent hosts wildcard-check.harness-forge.test &>/dev/null; then
  echo "✓ Wildcard DNS is active: *.harness-forge.test automatically resolves to loopback."
else
  echo "Wildcard DNS is not active."
  echo "Tip: Run './scripts/local/setup-wildcard-dns.sh' to automatically resolve all new tenant subdomains (*.harness-forge.test)."
  
  HOSTS_ENTRY="127.0.0.1 harness-forge.test demo.harness-forge.test customer1.harness-forge.test"
  if grep -q "harness-forge.test" /etc/hosts; then
    echo "✓ Baseline domains already configured in /etc/hosts"
  else
    echo "Adding baseline test domains to /etc/hosts (requires sudo)..."
    echo "$HOSTS_ENTRY" | sudo tee -a /etc/hosts > /dev/null
    echo "✓ Successfully added test domains to /etc/hosts"
  fi
fi

# 2. Host Nginx reverse proxy configuration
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
