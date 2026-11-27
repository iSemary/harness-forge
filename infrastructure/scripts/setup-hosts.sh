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
