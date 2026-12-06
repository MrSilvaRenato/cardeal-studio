# Backend: visit counter, admin dashboard, CMS

Everything runs on the same droplet. PocketBase (single binary, SQLite) listens on 127.0.0.1:8090 and Nginx proxies `/api/` to it. The admin app is the static page `/admin/`.

## One-time server setup (PocketBase v0.23 or newer)
1. Download PocketBase for Linux amd64 from pocketbase.io into `/opt/pocketbase/`. Copy `pb_migrations/` and `pb_hooks/` from this repo next to the binary.
2. Create a service user and a systemd unit running `/opt/pocketbase/pocketbase serve --http=127.0.0.1:8090` with environment `TRACK_SALT=<long random string>` and `CARDEAL_SITE_ROOT=/var/www/cardealstudio`.
3. Create your admin login once: `/opt/pocketbase/pocketbase superuser upsert you@example.com 'a-long-password'`. Migrations create the `visits`, `posts` and `content` collections on first start.
4. Let that service user write the site: `sudo chown -R pocketbase:deploy /var/www/cardealstudio && sudo chmod -R g+w /var/www/cardealstudio` (the deploy user must be in the same group).
5. Regions: `sudo apt install libnginx-mod-http-geoip2`, download the free DB-IP "IP to City Lite" `.mmdb` into `/var/lib/geoip/dbip-city-lite.mmdb`, and add the `geoip2` block from `deploy/nginx.conf` to `/etc/nginx/conf.d/geoip.conf`. Refresh the file monthly. DB-IP needs the credit already on the privacy page.
6. In PocketBase settings, turn on the rate limiter for `/api/track`.

## How it works
- `track.js` (on every public page) posts path, referrer, screen width. The hook adds region from Nginx's headers and a visitor hash that changes daily. No cookie, no raw IP stored.
- `/admin/` logs in with your superuser account and reads `/api/stats`.
- Posts and page text are edited in the admin. **Publish site** runs `tools/sync_cms.py`, which regenerates static HTML (so Google sees plain pages). Every GitHub deploy runs it again afterwards.
- Editable page text: elements marked `data-cms="key"` in `index.html` (`hero_h1`, `hero_lead`, `contact_lead`).

## Later
Search Console data: add a scheduled script that pulls the Search Analytics API into a `search` collection, then a tab in the admin.

## Contact form (Resend)
1. Resend: add the domain cardealstudio.com.au, add the DNS records it shows at GoDaddy, wait for "Verified", then create an API key.
2. On the droplet: `sudo systemctl edit pocketbase` and add under `[Service]`:
   `Environment=RESEND_API_KEY=re_xxx`, `Environment=CONTACT_TO=you@example.com`, `Environment="CONTACT_FROM=Cardeal Studio <noreply@cardealstudio.com.au>"` (the quotes matter: systemd splits on spaces)
3. `sudo systemctl restart pocketbase`. Enquiries are saved in PocketBase even if email fails, and show under Enquiries in the admin.

## Security
Run `bash deploy/harden.sh` on the droplet (safe to re-run; keep your SSH window open and test a second login). It sets up fail2ban, key-only SSH, automatic updates, Nginx rate limits and headers (with rollback), the log scanner and the alert job. The admin **Security** tab shows failed and successful admin logins, bot probing, bans and traffic spikes, and you get an email for repeated failed logins or a login from a new address. After changing `tools/security_scan.py` or the hooks, run harden.sh again. `bash deploy/rotate-deploy-key.sh` replaces the GitHub deploy key. Turn on DigitalOcean backups.

## Receiving info@ (Resend inbound, forwarded to Gmail)
1. Resend > Domains > cardealstudio.com.au > enable Receiving; add the MX record it shows in GoDaddy (lowest priority number).
2. Use an API key with full access (receiving + sending).
3. systemd override: add `Environment="INBOUND_SECRET=<long random string>"`, then `systemctl daemon-reload && systemctl restart pocketbase`.
4. Resend > Webhooks > Add: `https://www.cardealstudio.com.au/api/inbound?s=<INBOUND_SECRET>`, event `email.received`.
Attachments are not forwarded; they stay in the Resend dashboard.

## Scheduled posts
Tick Published and set a future Date: the post stays hidden until that date (Brisbane time). A daily job rebuilds the site:
`echo '15 0 * * * root cd /var/www/cardealstudio && python3 tools/sync_cms.py >/dev/null 2>&1' > /etc/cron.d/cardeal-sync`
