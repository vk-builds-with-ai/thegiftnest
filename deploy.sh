#!/bin/bash
# deploy.sh - Deploy TheGiftNest on Amazon Linux 2023
set -euo pipefail

# ---- Settings: edit these ----
REPO_URL="https://github.com/vk-builds-with-ai/thegiftnest.git"
BRANCH="feature/style_app_name"
APP_USER="ec2-user"
APP_DIR="/home/${APP_USER}/thegiftnest"
APP_PORT="3001"                 # the port your Express server listens on
ENTRY_FILE="server/index.js"    # your server entry file (check package.json)
# ------------------------------

# 1. Add swap (t3.micro has only 1 GiB RAM)
if [ ! -f /swapfile ]; then
  dd if=/dev/zero of=/swapfile bs=128M count=16
  chmod 600 /swapfile
  mkswap /swapfile
  swapon /swapfile
  echo '/swapfile none swap sw 0 0' >> /etc/fstab
fi

# 2. Install tools (the compiler packages are for better-sqlite3)
dnf install -y git nginx nodejs22 nodejs22-npm gcc-c++ make python3

# 3. Clone the branch (or update it if it already exists)
if [ -d "${APP_DIR}/.git" ]; then
  sudo -u "${APP_USER}" git -C "${APP_DIR}" fetch origin
  sudo -u "${APP_USER}" git -C "${APP_DIR}" checkout "${BRANCH}"
  sudo -u "${APP_USER}" git -C "${APP_DIR}" pull origin "${BRANCH}"
else
  sudo -u "${APP_USER}" git clone -b "${BRANCH}" "${REPO_URL}" "${APP_DIR}"
fi

# 4. Install dependencies and build the Vite frontend
cd "${APP_DIR}"
sudo -u "${APP_USER}" npm install
sudo -u "${APP_USER}" npm run build

# 5. Create the .env file once, with a generated session secret
if [ ! -f "${APP_DIR}/.env" ]; then
  cat > "${APP_DIR}/.env" <<EOF
PORT=${APP_PORT}
NODE_ENV=production
SESSION_SECRET=$(head -c 32 /dev/urandom | base64 | tr -d '\n')
# Add your other variables (for example the admin password) below.
# Use the exact names from your project.
EOF
  chown "${APP_USER}:${APP_USER}" "${APP_DIR}/.env"
  chmod 600 "${APP_DIR}/.env"
  echo ">> Edit ${APP_DIR}/.env to add your admin password, then run: sudo systemctl restart giftnest"
fi

# 6. Run the app as a systemd service
cat > /etc/systemd/system/giftnest.service <<EOF
[Unit]
Description=The Gift Nest
After=network.target

[Service]
User=${APP_USER}
WorkingDirectory=${APP_DIR}
EnvironmentFile=${APP_DIR}/.env
Environment=NODE_ENV=production
ExecStart=/usr/bin/node ${ENTRY_FILE}
Restart=always

[Install]
WantedBy=multi-user.target
EOF

# 7. Put Nginx in front on port 80
cat > /etc/nginx/conf.d/giftnest.conf <<EOF
server {
    listen 80;
    server_name _;
    client_max_body_size 10M;
    location / {
        proxy_pass http://127.0.0.1:${APP_PORT};
        proxy_set_header Host \$host;
        proxy_set_header X-Forwarded-For \$remote_addr;
        proxy_set_header X-Forwarded-Proto \$scheme;
    }
}
EOF

nginx -t
systemctl daemon-reload
systemctl enable --now giftnest
systemctl enable --now nginx
systemctl restart giftnest nginx

echo "Done. Open http://$(curl -s -H "X-aws-ec2-metadata-token: $(curl -s -X PUT http://169.254.169.254/latest/api/token -H 'X-aws-ec2-metadata-token-ttl-seconds: 60')" http://169.254.169.254/latest/meta-data/public-ipv4)"
