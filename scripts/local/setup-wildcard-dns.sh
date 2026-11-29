#!/usr/bin/env bash
set -euo pipefail

echo "=== Configuring Local Wildcard DNS (*.test & *.harness-forge.test) ==="

# 1. Verify NetworkManager is active
if ! systemctl is-active --quiet NetworkManager; then
  echo "Error: NetworkManager is not running. This setup requires NetworkManager."
  exit 1
fi

# 2. Check if dnsmasq package is installed
if ! command -v dnsmasq &> /dev/null; then
  echo "dnsmasq is not installed. Installing dnsmasq via apt..."
  sudo apt-get update && sudo apt-get install -y dnsmasq
fi

# 3. Configure NetworkManager to use dnsmasq
NM_CONF_DIR="/etc/NetworkManager/conf.d"
NM_DNSMASQ_CONF="$NM_CONF_DIR/dnsmasq.conf"

sudo mkdir -p "$NM_CONF_DIR"
if [ ! -f "$NM_DNSMASQ_CONF" ] || ! grep -q "dns=dnsmasq" "$NM_DNSMASQ_CONF"; then
  echo "Configuring NetworkManager to use dnsmasq in $NM_DNSMASQ_CONF..."
  sudo tee "$NM_DNSMASQ_CONF" > /dev/null << 'EOF'
[main]
dns=dnsmasq
EOF
fi

# 4. Configure wildcard resolution for all *.test domains to 127.0.0.1 in dnsmasq
# Note: Do not specify listen-address here, as NetworkManager already passes it via CLI.
NM_DNSMASQ_DIR="/etc/NetworkManager/dnsmasq.d"
TEST_WILDCARD_CONF="$NM_DNSMASQ_DIR/test-wildcard.conf"

sudo mkdir -p "$NM_DNSMASQ_DIR"
echo "Writing wildcard rules to $TEST_WILDCARD_CONF..."
sudo tee "$TEST_WILDCARD_CONF" > /dev/null << 'EOF'
address=/.test/127.0.0.1
EOF

# 5. Tell systemd-resolved to route .test domain queries to NetworkManager's dnsmasq (127.0.1.1)
RESOLVED_CONF_DIR="/etc/systemd/resolved.conf.d"
RESOLVED_TEST_CONF="$RESOLVED_CONF_DIR/test-wildcard.conf"

sudo mkdir -p "$RESOLVED_CONF_DIR"
echo "Configuring systemd-resolved routing for .test to 127.0.1.1..."
sudo tee "$RESOLVED_TEST_CONF" > /dev/null << 'EOF'
[Resolve]
DNS=127.0.1.1
Domains=~test
EOF

# 6. Restart NetworkManager and systemd-resolved
echo "Restarting NetworkManager service..."
sudo systemctl restart NetworkManager

echo "Restarting systemd-resolved service..."
sudo systemctl restart systemd-resolved

# 7. Verify resolution
echo "Verifying local wildcard DNS resolution..."
sleep 2

TEST_DOMAIN="exaccusamussoluta.harness-forge.test"
RESOLVED_IP=$(getent hosts "$TEST_DOMAIN" 2>/dev/null | awk '{print $1}' || true)

if [ "$RESOLVED_IP" = "127.0.0.1" ] || [ "$RESOLVED_IP" = "::1" ]; then
  echo "✓ SUCCESS: $TEST_DOMAIN successfully resolved to $RESOLVED_IP!"
  echo "✓ Any newly registered tenant (e.g. *.harness-forge.test) will now resolve automatically."
else
  echo "Checking via resolvectl..."
  if resolvectl query "$TEST_DOMAIN" 2>/dev/null | grep -q "127.0.0.1"; then
    echo "✓ SUCCESS: $TEST_DOMAIN resolved via systemd-resolved!"
  else
    echo "Current resolution output: $(getent hosts "$TEST_DOMAIN" || echo 'NXDOMAIN')"
  fi
fi
