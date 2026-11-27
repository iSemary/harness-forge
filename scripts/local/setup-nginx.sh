#!/usr/bin/env bash
set -euo pipefail

CONF_FILE="/etc/nginx/sites-available/harness-forge.test.conf"
ENABLED_LINK="/etc/nginx/sites-enabled/harness-forge.test.conf"

echo "Configuring host Nginx reverse proxy for harness-forge.test..."

sudo tee "$CONF_FILE" > /dev/null << 'EOF'
server {
    listen 80;
    server_name harness-forge.test *.harness-forge.test;

    client_max_body_size 64M;

    location / {
        proxy_pass http://127.0.0.1:8085;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $http_host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_cache_bypass $http_upgrade;
        proxy_read_timeout 300s;
        proxy_connect_timeout 60s;
    }
}
EOF

sudo ln -sf "$CONF_FILE" "$ENABLED_LINK"
sudo nginx -t && sudo systemctl reload nginx
echo "✓ Successfully configured and reloaded host Nginx for port 80 access!"
