#!/usr/bin/env bash
# Hardening for the droplet. Run as root from the repo clone:  cd ~/cardeal-studio && git pull && bash deploy/harden.sh
# Safe to re-run. Every risky step is checked first and rolled back if it fails.
# KEEP YOUR CURRENT SSH WINDOW OPEN until you have opened a second one and logged in successfully.
set -uo pipefail
[ "$(id -u)" = 0 ] || { echo "Run as root."; exit 1; }
REPO="$(cd "$(dirname "$0")/.." && pwd)"; TS=$(date +%Y%m%d-%H%M%S); SITE=/var/www/cardealstudio
say() { printf '\n== %s\n' "$*"; }

say "1. Packages and automatic security updates"
DEBIAN_FRONTEND=noninteractive apt-get install -y fail2ban unattended-upgrades >/dev/null
printf 'APT::Periodic::Update-Package-Lists "1";\nAPT::Periodic::Unattended-Upgrade "1";\n' > /etc/apt/apt.conf.d/20auto-upgrades

say "2. SSH: keys only, no passwords"
if [ -s /root/.ssh/authorized_keys ]; then
  mkdir -p /etc/ssh/sshd_config.d
  cat > /etc/ssh/sshd_config.d/00-cardeal.conf <<'SSH'
PasswordAuthentication no
KbdInteractiveAuthentication no
PermitRootLogin prohibit-password
MaxAuthTries 3
LoginGraceTime 30
SSH
  if sshd -t; then systemctl reload ssh 2>/dev/null || systemctl reload sshd; echo "SSH hardened (your key login still works)."
  else rm -f /etc/ssh/sshd_config.d/00-cardeal.conf; echo "SSH config test failed. Change reverted."; fi
else
  echo "No key found in /root/.ssh/authorized_keys. Skipping SSH hardening so you cannot be locked out."
fi

say "3. fail2ban: bans after repeated failures (your current address is never banned)"
MYIP="${SSH_CLIENT%% *}"
cat > /etc/fail2ban/filter.d/cardeal-login.conf <<'F'
[Definition]
failregex = ^<HOST> .* "POST /api/(collections/_superusers|admins)/auth-with-password[^"]*" (400|401|403|429) 
F
cat > /etc/fail2ban/filter.d/cardeal-probe.conf <<'F'
[Definition]
failregex = ^<HOST> .* "(GET|POST|HEAD) [^"]*(wp-login|wp-admin|wp-content|xmlrpc|\.env|\.git/|phpmyadmin|phpinfo|phpunit|\.aws|cgi-bin|boaform|actuator|\.\./|shell\.php|config\.php)[^"]*" (400|403|404|405) 
F
cat > /etc/fail2ban/jail.d/cardeal.local <<JAIL
[DEFAULT]
ignoreip = 127.0.0.1/8 ::1 $MYIP
[sshd]
enabled = true
maxretry = 4
bantime = 1h
[cardeal-login]
enabled = true
port = http,https
filter = cardeal-login
logpath = /var/log/nginx/access.log
maxretry = 8
findtime = 15m
bantime = 2h
[cardeal-probe]
enabled = true
port = http,https
filter = cardeal-probe
logpath = /var/log/nginx/access.log
maxretry = 6
findtime = 10m
bantime = 24h
JAIL
systemctl enable --now fail2ban >/dev/null 2>&1; systemctl restart fail2ban; sleep 2
fail2ban-client status | sed 's/^/   /'

say "4. Nginx: rate limits, headers, admin content security policy (auto-rollback on failure)"
mkdir -p /etc/nginx/snippets
cat > /etc/nginx/conf.d/cardeal-limits.conf <<'L'
limit_req_zone $binary_remote_addr zone=cardeal_login:10m rate=5r/m;
limit_req_zone $binary_remote_addr zone=cardeal_api:10m rate=60r/m;
limit_req_zone $binary_remote_addr zone=cardeal_contact:10m rate=3r/m;
L
cat > /etc/nginx/snippets/cardeal-headers.conf <<'H'
add_header X-Content-Type-Options "nosniff" always;
add_header X-Frame-Options "SAMEORIGIN" always;
add_header Referrer-Policy "strict-origin-when-cross-origin" always;
add_header Permissions-Policy "camera=(), microphone=(), geolocation=()" always;
add_header Strict-Transport-Security "max-age=31536000" always;
H
cat > /etc/nginx/snippets/cardeal-proxy.conf <<'P'
proxy_pass http://127.0.0.1:8090;
proxy_set_header Host $host;
proxy_set_header X-Real-IP $remote_addr;
proxy_set_header X-Geo-Country $geo_country;
proxy_set_header X-Geo-Region $geo_region;
P
SITECONF=/etc/nginx/sites-available/cardealstudio; BACKUP=/root/nginx-site-backup-$TS.conf
cp "$SITECONF" "$BACKUP"
cp "$REPO/deploy/nginx-hardened.conf" "$SITECONF"
ok=1
certbot install --nginx --cert-name cardealstudio.com.au --redirect -n >/tmp/certbot-install.log 2>&1 || ok=0
nginx -t >/tmp/nginx-test.log 2>&1 || ok=0
if [ $ok = 1 ]; then
  systemctl reload nginx
  code=$(curl -sk -o /dev/null -w '%{http_code}' --resolve www.cardealstudio.com.au:443:127.0.0.1 https://www.cardealstudio.com.au/)
  [ "$code" = 200 ] || ok=0
fi
if [ $ok = 1 ]; then echo "Nginx hardened. Site answers 200 over HTTPS."
else
  echo "Nginx change failed (see /tmp/certbot-install.log and /tmp/nginx-test.log). Restoring the previous config."
  cp "$BACKUP" "$SITECONF"; nginx -t && systemctl reload nginx && echo "Previous config restored. Site is unchanged."
fi

say "5. Security scanner (feeds the Security tab) and alert job"
install -d -m 755 /usr/local/lib/cardeal
install -m 755 -o root -g root "$REPO/tools/security_scan.py" /usr/local/lib/cardeal/security_scan.py
install -d -m 775 -o root -g pocketbase /var/lib/cardeal
echo '*/5 * * * * root /usr/bin/python3 /usr/local/lib/cardeal/security_scan.py' > /etc/cron.d/cardeal-security
cp "$REPO/pb_hooks/cardeal.pb.js" /opt/pocketbase/pb_hooks/ && chown pocketbase:pocketbase /opt/pocketbase/pb_hooks/cardeal.pb.js
systemctl restart pocketbase
/usr/bin/python3 /usr/local/lib/cardeal/security_scan.py && echo "Scanner ran. Open Security in the admin."

say "Done. Next"
echo "1. Open a SECOND terminal and log in over SSH to confirm it still works, before closing this one."
echo "2. Copy the admin files to the site if the GitHub deploy has not run yet: cp -r $REPO/admin $SITE/ && cp $REPO/index.html $SITE/"
echo "3. Turn on DigitalOcean backups for this droplet (dashboard > Backups)."
echo "4. Run: bash deploy/rotate-deploy-key.sh   (replaces the SSH key GitHub uses to deploy)"
