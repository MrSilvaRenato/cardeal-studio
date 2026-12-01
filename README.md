# Cardeal Studio website

Static site: plain HTML, CSS and JS. No build step.

## Deploy (DigitalOcean droplet, Nginx, GitHub Actions)
1. On the droplet: `sudo mkdir -p /var/www/cardealstudio && sudo chown $USER /var/www/cardealstudio`
2. Copy `deploy/nginx.conf` to `/etc/nginx/sites-available/cardealstudio`, symlink to `sites-enabled`, then `sudo nginx -t && sudo systemctl reload nginx`
3. GoDaddy DNS: A record `@` and `www` to the droplet IP
4. `sudo certbot --nginx -d cardealstudio.com.au -d www.cardealstudio.com.au --redirect`
5. GitHub repo secrets: `DO_HOST`, `DO_USER`, `DO_SSH_KEY` (private key of a deploy-only user)
6. Push to `main` to deploy

## Before launch
- Connect the contact form to a backend (Formspree, Basin or your own endpoint) in `hero.js`
- Set up `info@cardealstudio.com.au`
- Submit `sitemap.xml` in Google Search Console
