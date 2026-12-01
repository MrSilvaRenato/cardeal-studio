#!/usr/bin/env bash
# One-time setup for a fresh Ubuntu 24.04 droplet. Run as root from a clone of the repo:
#   git clone https://github.com/MrSilvaRenato/cardeal-studio.git && cd cardeal-studio
#   ADMIN_EMAIL=you@example.com ADMIN_PASS='long-password' sudo -E bash deploy/setup-droplet.sh
# Add DNS (A records for @ and www) first, then run with CERTBOT=1 to get HTTPS in the same run.
set -euo pipefail
: "${ADMIN_EMAIL:?set ADMIN_EMAIL}"; : "${ADMIN_PASS:?set ADMIN_PASS}"
REPO="$(cd "$(dirname "$0")/.." && pwd)"; SITE=/var/www/cardealstudio; PB=/opt/pocketbase

apt-get update -y
DEBIAN_FRONTEND=noninteractive apt-get install -y nginx certbot python3-certbot-nginx libnginx-mod-http-geoip2 unzip curl rsync python3 ufw

# Users: deploy (GitHub Actions uploads files) and pocketbase (runs the backend); both share group "web".
getent group web >/dev/null || groupadd web
id deploy >/dev/null 2>&1 || useradd -m -s /bin/bash -G web deploy
id pocketbase >/dev/null 2>&1 || useradd -r -m -d $PB -s /usr/sbin/nologin -G web pocketbase
mkdir -p /home/deploy/.ssh && touch /home/deploy/.ssh/authorized_keys
chown -R deploy:deploy /home/deploy/.ssh && chmod 700 /home/deploy/.ssh && chmod 600 /home/deploy/.ssh/authorized_keys

mkdir -p $SITE && chown -R deploy:web $SITE && chmod -R g+rwX $SITE && chmod g+s $SITE

# PocketBase (latest release)
curl -fsSL -o /tmp/pb-release.json https://api.github.com/repos/pocketbase/pocketbase/releases/latest
VER=$(sed -n 's/.*"tag_name": *"v\{0,1\}\([^"]*\)".*/\1/p' /tmp/pb-release.json | head -n1)
[ -n "$VER" ] || { echo "Could not find the latest PocketBase version"; exit 1; }
echo "PocketBase $VER"
curl -fsSL -o /tmp/pb.zip "https://github.com/pocketbase/pocketbase/releases/download/v${VER}/pocketbase_${VER}_linux_amd64.zip"
unzip -o /tmp/pb.zip -d $PB pocketbase && chmod +x $PB/pocketbase
rm -rf $PB/pb_migrations $PB/pb_hooks; cp -r "$REPO/pb_migrations" "$REPO/pb_hooks" $PB/
chown -R pocketbase:pocketbase $PB

SALT=$(head -c 32 /dev/urandom | base64 | tr -dc 'A-Za-z0-9' | head -c 40)
cat > /etc/systemd/system/pocketbase.service <<UNIT
[Unit]
Description=PocketBase for Cardeal Studio
After=network.target
[Service]
User=pocketbase
Group=web
UMask=0002
WorkingDirectory=$PB
Environment=TRACK_SALT=$SALT
Environment=CARDEAL_SITE_ROOT=$SITE
ExecStart=$PB/pocketbase serve --http=127.0.0.1:8090
Restart=always
[Install]
WantedBy=multi-user.target
UNIT
systemctl daemon-reload
sudo -u pocketbase $PB/pocketbase superuser upsert "$ADMIN_EMAIL" "$ADMIN_PASS" --dir=$PB/pb_data
systemctl enable --now pocketbase

# Region lookup (DB-IP Lite, free, credited on the privacy page). Refreshed monthly.
mkdir -p /var/lib/geoip
cat > /usr/local/bin/update-geoip <<'GEO'
#!/usr/bin/env bash
set -e
for m in $(date +%Y-%m) $(date -d '-1 month' +%Y-%m); do
  if curl -fsSL "https://download.db-ip.com/free/dbip-city-lite-$m.mmdb.gz" -o /tmp/dbip.gz; then
    gunzip -f /tmp/dbip.gz && mv /tmp/dbip /var/lib/geoip/dbip-city-lite.mmdb && systemctl reload nginx 2>/dev/null || true; exit 0
  fi
done
exit 1
GEO
chmod +x /usr/local/bin/update-geoip && /usr/local/bin/update-geoip || echo "GeoIP download failed; run update-geoip later"
echo '0 4 5 * * root /usr/local/bin/update-geoip' > /etc/cron.d/update-geoip
cat > /etc/nginx/conf.d/geoip.conf <<'NGX'
geoip2 /var/lib/geoip/dbip-city-lite.mmdb {
    $geo_country country iso_code;
    $geo_region  subdivisions 0 names en;
}
NGX

# Nginx site
cp "$REPO/deploy/nginx.conf" /etc/nginx/sites-available/cardealstudio
ln -sf /etc/nginx/sites-available/cardealstudio /etc/nginx/sites-enabled/cardealstudio
rm -f /etc/nginx/sites-enabled/default
nginx -t && systemctl reload nginx

ufw allow OpenSSH; ufw allow 'Nginx Full'; ufw --force enable

if [ "${CERTBOT:-0}" = "1" ]; then
  certbot --nginx -d cardealstudio.com.au -d www.cardealstudio.com.au --redirect -m "$ADMIN_EMAIL" --agree-tos -n
fi
cat <<MSG

Done. Next:
1. Add the GitHub Actions public key to /home/deploy/.ssh/authorized_keys.
2. GitHub secrets: DO_HOST (droplet IP), DO_USER=deploy, DO_SSH_KEY (private key).
3. DNS A records for @ and www to this IP, then: CERTBOT=1 ADMIN_EMAIL=$ADMIN_EMAIL ADMIN_PASS=... bash deploy/setup-droplet.sh (or run the certbot command from README).
4. Push to main to deploy the site, then open https://www.cardealstudio.com.au/admin/
MSG
