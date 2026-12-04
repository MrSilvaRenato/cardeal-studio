#!/usr/bin/env python3
"""Summarise the last 24 hours of Nginx access logs into /var/lib/cardeal/security.json.
Run every 5 minutes as root (cron). Reads logs only; changes nothing. The admin "Security" tab and the
alert job in pb_hooks read the JSON. Env: ACCESS_LOG (default /var/log/nginx/access.log), OUT_DIR."""
import os, re, json, subprocess, datetime, collections

LOG = os.environ.get("ACCESS_LOG", "/var/log/nginx/access.log")
OUT = os.environ.get("OUT_DIR", "/var/lib/cardeal")
NOW = datetime.datetime.now(datetime.timezone.utc)
LINE = re.compile(r'^(\S+) \S+ \S+ \[([^\]]+)\] "(\S+) (\S+)[^"]*" (\d{3}) \S+ "[^"]*" "([^"]*)"')
LOGIN = re.compile(r'^/api/(collections/_superusers|admins)/auth-with-password')
PROBE = re.compile(r'(wp-login|wp-admin|wp-content|wp-includes|xmlrpc|\.env|\.git(/|$)|phpmyadmin|phpinfo|phpunit|\.aws|cgi-bin|boaform|actuator|/vendor/|\.sql|\.bak|\.\./|/_/|/\.well-known/security|passwd|shell\.php|config\.php|admin\.php|/solr/|/jenkins|/manager/html)', re.I)

def parse_time(s):
    return datetime.datetime.strptime(s, "%d/%b/%Y:%H:%M:%S %z")

def lines():
    for p in (LOG + ".1", LOG):
        if os.path.exists(p):
            with open(p, errors="replace") as f:
                for ln in f: yield ln

def short_ua(ua):
    for k in ("Edg/", "Firefox/", "Chrome/", "Safari/"):
        if k in ua:
            plat = "Windows" if "Windows" in ua else "Mac" if "Mac OS" in ua else "Android" if "Android" in ua else "iPhone" if "iPhone" in ua else "Linux" if "Linux" in ua else "other"
            return k.strip("/") + " on " + plat
    return ua[:40] or "unknown"

def main():
    os.makedirs(OUT, exist_ok=True)
    since24, since15 = NOW - datetime.timedelta(hours=24), NOW - datetime.timedelta(minutes=15)
    failed, success, probes, blocked = [], [], collections.Counter(), 0
    probe_hits, notfound, failed15 = 0, 0, 0
    for ln in lines():
        m = LINE.match(ln)
        if not m: continue
        ip, ts, method, path, status, ua = m.groups(); status = int(status)
        try: t = parse_time(ts)
        except ValueError: continue
        if t < since24: continue
        path_only = path.split("?")[0]
        if LOGIN.match(path_only) and method == "POST":
            row = {"t": t.isoformat(), "ip": ip, "ua": short_ua(ua)}
            if status == 200: success.append(row)
            elif status in (400, 401, 403, 429):
                failed.append(row)
                if t >= since15: failed15 += 1
            continue
        if status == 429: blocked += 1
        if status == 404: notfound += 1
        if PROBE.search(path_only) and status >= 400:
            probe_hits += 1; probes[path_only[:80]] += 1

    # Remember admin logins across log rotations, and flag logins from an IP we have not seen before.
    sp, ap = os.path.join(OUT, "admin_logins.json"), os.path.join(OUT, "seen_ips.json")
    history = json.load(open(sp)) if os.path.exists(sp) else []
    first_run = not os.path.exists(ap)
    seen = set(json.load(open(ap))) if not first_run else set()
    known = {(h["t"], h["ip"]) for h in history}
    for r in success:
        if (r["t"], r["ip"]) in known: continue
        r["new_ip"] = (r["ip"] not in seen) and not first_run
        history.append(r); seen.add(r["ip"])
    history = sorted(history, key=lambda r: r["t"])[-50:]
    json.dump(history, open(sp, "w")); json.dump(sorted(seen), open(ap, "w"))

    banned = {}
    for jail in ("sshd", "cardeal-login", "cardeal-probe"):
        try:
            out = subprocess.run(["fail2ban-client", "status", jail], capture_output=True, text=True, timeout=10).stdout
            banned[jail] = {"now": int(re.search(r"Currently banned:\s+(\d+)", out).group(1)), "total": int(re.search(r"Total banned:\s+(\d+)", out).group(1))}
        except Exception:
            pass

    res = {
        "generated": NOW.isoformat(), "window_hours": 24,
        "failed_logins": len(failed), "failed_logins_15m": failed15, "successful_logins": len(success),
        "probe_hits": probe_hits, "rate_limited": blocked, "not_found": notfound,
        "failed_list": failed[-15:][::-1], "login_history": history[-10:][::-1],
        "top_probes": [{"path": p, "n": n} for p, n in probes.most_common(8)],
        "banned": banned,
    }
    tmp = os.path.join(OUT, "security.json.tmp")
    json.dump(res, open(tmp, "w")); os.replace(tmp, os.path.join(OUT, "security.json"))
    os.chmod(os.path.join(OUT, "security.json"), 0o644)

if __name__ == "__main__":
    main()
