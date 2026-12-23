#!/usr/bin/env bash
# setup-server.sh — run once on the server as root
# Usage: ssh root@192.168.83.152 'bash -s' < scripts/setup-server.sh
set -euo pipefail

APP_DIR="/opt/pulseboard"
APP_USER="pulseboard"

echo "==> Updating package list..."
apt-get update -qq

echo "==> Installing system dependencies..."
apt-get install -y -qq \
  curl \
  ca-certificates \
  gnupg \
  nginx \
  python3 \
  make \
  g++ \
  git \
  rsync

echo "==> Installing Node.js 22 LTS..."
if ! command -v node &>/dev/null; then
  curl -fsSL https://deb.nodesource.com/setup_22.x | bash -
  apt-get install -y nodejs
fi
node --version
npm --version

echo "==> Installing PM2..."
npm install -g pm2

echo "==> Creating app user and directory..."
if ! id "$APP_USER" &>/dev/null; then
  useradd --system --create-home --shell /bin/bash "$APP_USER"
fi
mkdir -p "$APP_DIR"
chown "$APP_USER:$APP_USER" "$APP_DIR"

echo "==> Configuring nginx..."
cat > /etc/nginx/sites-available/pulseboard <<'NGINX'
server {
    listen 80;
    server_name _;

    root /opt/pulseboard/dist;
    index index.html;

    # API proxy
    location /api/ {
        proxy_pass http://127.0.0.1:3001;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_read_timeout 30s;
    }

    # SPA fallback
    location / {
        try_files $uri $uri/ /index.html;
    }
}
NGINX

ln -sf /etc/nginx/sites-available/pulseboard /etc/nginx/sites-enabled/pulseboard
rm -f /etc/nginx/sites-enabled/default

nginx -t
systemctl enable nginx
systemctl restart nginx

echo "==> Setting up PM2 startup..."
pm2 startup systemd | tail -1 | bash || true

echo ""
echo "==> Server setup complete!"
echo "    App directory : $APP_DIR"
echo "    App user      : $APP_USER"
echo "    Now run: ./scripts/deploy.sh"
