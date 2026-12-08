/// <reference path="../pb_data/types.d.ts" />
// Cardeal Studio hooks (PocketBase v0.23+):
//   POST /api/track    public. Stores one page view with the visitor's IP (cleared after 30 days). Visits from IPs that logged into the admin are flagged me.
//   GET  /api/stats    superuser. Aggregated numbers for the admin dashboard.
//   POST /api/publish  superuser. Rebuilds the static pages from posts and page text.
// Nginx supplies X-Real-IP, X-Geo-Country and X-Geo-Region (see deploy/nginx.conf).

routerAdd("POST", "/api/track", (e) => {
  const body = e.requestInfo().body || {};
  const ua = e.request.header.get("User-Agent") || "";
  if (/bot|crawl|spider|slurp|headless|lighthouse|preview|monitor|curl|python|wget/i.test(ua)) return e.noContent(204);

  const clip = (v, n) => String(v || "").slice(0, n);
  let path = clip(body.p, 300);
  if (path.charAt(0) !== "/") path = "/" + path;

  // Human signal: the page reported a scroll, tap, key or mouse move. Mark this visitor's latest view of the page as a person.
  if (body.h) {
    try {
      const ip0 = e.request.header.get("X-Real-IP") || e.realIP();
      const day0 = new Date().toISOString().slice(0, 10);
      const vid0 = $security.sha256(ip0 + "|" + ua + "|" + day0 + "|" + ($os.getenv("TRACK_SALT") || "change-me")).slice(0, 16);
      const hit = $app.findFirstRecordByFilter("visits", "vid = {:v} && path = {:p} && human = false", { v: vid0, p: path });
      hit.set("human", true);
      $app.save(hit);
    } catch (_) {}
    return e.noContent(204);
  }

  let ref = "";
  const m = String(body.r || "").match(/^https?:\/\/([^\/?#]+)/i);
  if (m) ref = m[1].toLowerCase().replace(/^www\./, "");
  if (ref.indexOf("cardealstudio.com.au") !== -1) ref = "";

  const w = parseInt(body.w) || 0;
  const device = w === 0 ? "" : w < 768 ? "mobile" : w < 1100 ? "tablet" : "desktop";

  // Visitor id: a hash that changes every day, so nobody can be followed across days.
  const ip = e.request.header.get("X-Real-IP") || e.realIP();
  const day = new Date().toISOString().slice(0, 10);
  const vid = $security.sha256(ip + "|" + ua + "|" + day + "|" + ($os.getenv("TRACK_SALT") || "change-me")).slice(0, 16);

  // Flag visits from addresses that recently logged into the admin (that is you).
  let me = false;
  try {
    const sec = JSON.parse(toString($os.readFile("/var/lib/cardeal/security.json")));
    me = (sec.login_history || []).some((l) => l.ip === ip);
  } catch (_) {}

  const rec = new Record($app.findCollectionByNameOrId("visits"));
  rec.set("ip", clip(ip, 64));
  rec.set("ua", clip(ua, 200));
  rec.set("me", me);
  rec.set("path", path);
  rec.set("referrer", ref);
  rec.set("source", clip(body.s, 80));
  rec.set("country", clip(e.request.header.get("X-Geo-Country"), 8));
  rec.set("region", clip(e.request.header.get("X-Geo-Region"), 80));
  rec.set("device", device);
  rec.set("vid", vid);
  $app.save(rec);
  return e.noContent(204);
});

routerAdd("GET", "/api/stats", (e) => {
  const days = Math.min(Math.max(parseInt(e.request.url.query().get("days")) || 30, 1), 365);
  const since = new Date(Date.now() - days * 864e5).toISOString().replace("T", " ");
  const live = new Date(Date.now() - 30 * 60e3).toISOString().replace("T", " ");
  // A visit is real when the page reported a person (human). Visits from before that signal existed count when they are from Australia and not a Linux desktop crawler.
  let humanSince = "";
  try { humanSince = toString($os.readFile("/var/lib/cardeal/human_since.txt")).trim(); } catch (_) {}
  if (!/^\d{4}-\d\d-\d\d \d\d:\d\d:\d\d/.test(humanSince)) {
    humanSince = new Date().toISOString().replace("T", " ");
    try { $os.writeFile("/var/lib/cardeal/human_since.txt", humanSince, 0o664); } catch (_) {}
  }
  const HUM = "(COALESCE(me,0) = 0 AND COALESCE(human,0) = 1)";
  const LEG = "(COALESCE(me,0) = 0 AND COALESCE(human,0) = 0 AND created < '" + humanSince + "' AND country = 'AU' AND COALESCE(ua,'') NOT LIKE '%X11%')";
  const REAL = "(" + HUM + " OR " + LEG + ")";
  const all = (sql, shape, params) => {
    const out = arrayOf(new DynamicModel(shape));
    $app.db().newQuery(sql).bind(params || { since: since }).all(out);
    return JSON.parse(JSON.stringify(out));
  };
  const top = (col, limit) => all(
    "SELECT " + col + " AS k, COUNT(*) AS n FROM visits WHERE created >= {:since} AND " + REAL + " AND " + col + " != '' GROUP BY " + col + " ORDER BY n DESC LIMIT " + limit,
    { k: "", n: 0 });

  const t = all("SELECT COUNT(*) AS views, COUNT(DISTINCT vid) AS visitors FROM visits WHERE created >= {:since} AND " + REAL + "", { views: 0, visitors: 0 })[0];
  const l = all("SELECT COUNT(*) AS n FROM visits WHERE created >= {:live} AND " + REAL + "", { n: 0 }, { live: live })[0];
  const auto = all("SELECT COUNT(*) AS n FROM visits WHERE created >= {:since} AND COALESCE(me,0) = 0 AND NOT " + REAL + "", { n: 0 })[0];
  const ver = all("SELECT COUNT(*) AS views, COUNT(DISTINCT vid) AS visitors FROM visits WHERE created >= {:since} AND " + HUM, { views: 0, visitors: 0 })[0];
  const mine = all("SELECT COUNT(*) AS n FROM visits WHERE created >= {:since} AND COALESCE(me,0) = 1", { n: 0 })[0];
  return e.json(200, {
    days: days,
    views: t.views, visitors: t.visitors, live: l.n, mine: mine.n, auto: auto.n, verified: ver.visitors, verifiedViews: ver.views,
    autoRecent: all("SELECT ip, MAX(created) AS last, COUNT(*) AS n, MAX(region) AS region, MAX(country) AS country, MAX(device) AS device, MAX(referrer) AS referrer, MAX(source) AS source, MAX(ua) AS ua FROM visits WHERE created >= {:since} AND COALESCE(me,0) = 0 AND NOT " + REAL + " AND ip != '' GROUP BY ip ORDER BY last DESC LIMIT 25", { ip: "", last: "", n: 0, region: "", country: "", device: "", referrer: "", source: "", ua: "" }),
    daily: all("SELECT substr(created,1,10) AS d, COUNT(*) AS views, COUNT(DISTINCT vid) AS visitors FROM visits WHERE created >= {:since} AND " + REAL + " GROUP BY d ORDER BY d", { d: "", views: 0, visitors: 0 }),
    pages: top("path", 15),
    referrers: top("referrer", 10),
    sources: top("source", 10),
    devices: top("device", 5),
    countries: top("country", 10),
    recent: all("SELECT ip, MAX(created) AS last, COUNT(*) AS n, MAX(region) AS region, MAX(country) AS country, MAX(device) AS device, MAX(referrer) AS referrer, MAX(source) AS source, MAX(ua) AS ua FROM visits WHERE created >= {:since} AND " + HUM + " AND ip != '' GROUP BY ip ORDER BY last DESC LIMIT 30", { ip: "", last: "", n: 0, region: "", country: "", device: "", referrer: "", source: "", ua: "" }),
    likely: all("SELECT ip, MAX(created) AS last, COUNT(*) AS n, MAX(region) AS region, MAX(country) AS country, MAX(device) AS device, MAX(referrer) AS referrer, MAX(source) AS source, MAX(ua) AS ua FROM visits WHERE created >= {:since} AND " + LEG + " AND ip != '' GROUP BY ip ORDER BY last DESC LIMIT 30", { ip: "", last: "", n: 0, region: "", country: "", device: "", referrer: "", source: "", ua: "" }),
    regions: all("SELECT country AS c, region AS k, COUNT(*) AS n FROM visits WHERE created >= {:since} AND " + REAL + " AND region != '' GROUP BY country, region ORDER BY n DESC LIMIT 20", { c: "", k: "", n: 0 }),
  });
}, $apis.requireSuperuserAuth());

routerAdd("POST", "/api/publish", (e) => {
  const root = $os.getenv("CARDEAL_SITE_ROOT") || "/var/www/cardealstudio";
  try {
    const cmd = $os.cmd("python3", "tools/sync_cms.py");
    cmd.dir = root;
    const out = toString(cmd.combinedOutput());
    return e.json(200, { ok: true, output: out });
  } catch (err) {
    return e.json(500, { ok: false, output: String(err) });
  }
}, $apis.requireSuperuserAuth());

// POST /api/contact: public. Saves the enquiry, then emails it through Resend.
// Env: RESEND_API_KEY, CONTACT_TO (where you read enquiries), CONTACT_FROM (a sender on your verified domain).
routerAdd("POST", "/api/contact", (e) => {
  const body = e.requestInfo().body || {};
  if (body.hp_trap) return e.json(200, { ok: true });            // honeypot: bots fill the hidden field

  const clean = (v, n) => String(v || "").replace(/[\r\n]+/g, " ").trim().slice(0, n);
  const name = clean(body.name, 120), email = clean(body.email, 200), need = clean(body.need, 120);
  const message = String(body.message || "").trim().slice(0, 5000);
  if (!name || !/^\S+@\S+\.\S+$/.test(email)) return e.json(400, { ok: false, error: "Add your name and a valid email." });

  const ua = e.request.header.get("User-Agent") || "";
  const ip = e.request.header.get("X-Real-IP") || e.realIP();
  const day = new Date().toISOString().slice(0, 10);
  const vid = $security.sha256(ip + "|" + ua + "|" + day + "|" + ($os.getenv("TRACK_SALT") || "change-me")).slice(0, 16);

  // Rate limit: five enquiries per visitor per hour.
  const since = new Date(Date.now() - 3600e3).toISOString().replace("T", " ");
  const c = arrayOf(new DynamicModel({ n: 0 }));
  $app.db().newQuery("SELECT COUNT(*) AS n FROM enquiries WHERE vid = {:v} AND created >= {:s}").bind({ v: vid, s: since }).all(c);
  if (c[0].n >= 5) return e.json(429, { ok: false, error: "Too many requests. Email info@cardealstudio.com.au instead." });

  const rec = new Record($app.findCollectionByNameOrId("enquiries"));
  rec.set("name", name); rec.set("email", email); rec.set("need", need); rec.set("message", message); rec.set("vid", vid);
  $app.save(rec);

  const key = $os.getenv("RESEND_API_KEY"), to = $os.getenv("CONTACT_TO");
  if (key && to) {
    try {
      const res = $http.send({
        url: "https://api.resend.com/emails", method: "POST", timeout: 15,
        headers: { "Authorization": "Bearer " + key, "Content-Type": "application/json" },
        body: JSON.stringify({
          from: $os.getenv("CONTACT_FROM") || "Cardeal Studio <noreply@cardealstudio.com.au>",
          to: [to], reply_to: email,
          subject: "New enquiry: " + (need || "website") + " (" + name + ")",
          text: "Name: " + name + "\nEmail: " + email + "\nInterested in: " + need + "\n\n" + message,
        }),
      });
      if (res.statusCode >= 200 && res.statusCode < 300) { rec.set("emailed", true); $app.save(rec); }
      else { console.log("[contact] Resend refused the email: " + res.statusCode + " " + toString(res.body)); }
    } catch (err) { console.log("[contact] email error: " + String(err)); } /* the enquiry is already saved; it shows in the admin */
  }
  return e.json(200, { ok: true });
});

// POST /api/inbound?s=SECRET: Resend "email.received" webhook. Fetches the message from Resend and forwards it to CONTACT_TO.
// Env: RESEND_API_KEY (needs receiving access), CONTACT_TO, CONTACT_FROM, INBOUND_SECRET. Attachments are not forwarded.
routerAdd("POST", "/api/inbound", (e) => {
  const secret = $os.getenv("INBOUND_SECRET"), key = $os.getenv("RESEND_API_KEY"), to = $os.getenv("CONTACT_TO");
  if (!secret || e.request.url.query().get("s") !== secret) return e.json(401, { ok: false });
  const ev = e.requestInfo().body || {};
  const id = ev && ev.data && ev.data.email_id;
  if (ev.type !== "email.received" || !id || !key || !to) return e.json(200, { ok: true });
  try {
    const seenFile = "/var/lib/cardeal/forwarded_ids.txt";
    let seen = ""; try { seen = toString($os.readFile(seenFile)); } catch (_) {}
    if (seen.indexOf(id) !== -1) return e.json(200, { ok: true });          // already forwarded (webhook retry)
    const get = $http.send({ url: "https://api.resend.com/emails/receiving/" + encodeURIComponent(id), method: "GET", timeout: 15,
      headers: { "Authorization": "Bearer " + key } });
    if (get.statusCode < 200 || get.statusCode >= 300) { console.log("[inbound] fetch failed: " + get.statusCode + " " + toString(get.body)); return e.json(502, { ok: false }); }
    const m = get.json;
    const from = String(m.from || (ev.data && ev.data.from) || "");
    const replyTo = (from.match(/<([^>]+)>/) || [null, from])[1];
    const head = "Forwarded from info@cardealstudio.com.au. Original sender: " + from;
    const send = $http.send({ url: "https://api.resend.com/emails", method: "POST", timeout: 15,
      headers: { "Authorization": "Bearer " + key, "Content-Type": "application/json" },
      body: JSON.stringify({
        from: $os.getenv("CONTACT_FROM") || "Cardeal Studio <noreply@cardealstudio.com.au>",
        to: [to], reply_to: replyTo || undefined,
        subject: String((ev.data && ev.data.subject) || m.subject || "(no subject)"),
        text: head + "\n\n" + String(m.text || ""),
        html: m.html ? "<p><small>" + head.replace(/</g, "&lt;") + "</small></p>" + m.html : undefined,
      }) });
    if (send.statusCode >= 200 && send.statusCode < 300) { $os.writeFile(seenFile, seen + id + "\n", 0o600); return e.json(200, { ok: true }); }
    console.log("[inbound] forward refused: " + send.statusCode + " " + toString(send.body));
    return e.json(502, { ok: false });
  } catch (err) { console.log("[inbound] error: " + String(err)); return e.json(500, { ok: false }); }
});

// GET /api/security: superuser. Returns the latest summary written by tools/security_scan.py.
routerAdd("GET", "/api/security", (e) => {
  try {
    return e.json(200, JSON.parse(toString($os.readFile("/var/lib/cardeal/security.json"))));
  } catch (err) {
    return e.json(200, { missing: true });
  }
}, $apis.requireSuperuserAuth());

// Every 5 minutes: email an alert for repeated failed logins or an admin login from a new IP address.
cronAdd("cardealSecurityAlerts", "*/5 * * * *", () => {
  const dir = "/var/lib/cardeal/", key = $os.getenv("RESEND_API_KEY"), to = $os.getenv("CONTACT_TO");
  if (!key || !to) return;
  let s, state = {};
  try { s = JSON.parse(toString($os.readFile(dir + "security.json"))); } catch (e) { return; }
  try { state = JSON.parse(toString($os.readFile(dir + "alert_state.json"))); } catch (e) {}

  const alerts = [];
  if (s.failed_logins_15m >= 5 && Date.now() - (state.failedAt || 0) > 3600e3) {
    alerts.push("There were " + s.failed_logins_15m + " failed admin login attempts in the last 15 minutes. The offending addresses are banned automatically after repeated attempts.");
    state.failedAt = Date.now();
  }
  (s.login_history || []).forEach((l) => {
    if (l.new_ip && !(state.seen || {})[l.t]) {
      alerts.push("Admin login at " + l.t + " from a new address " + l.ip + " (" + l.ua + "). If that wasn't you, change your admin password now.");
      state.seen = state.seen || {}; state.seen[l.t] = 1;
    }
  });
  if (!alerts.length) return;
  // Save state FIRST. If it can't be saved, send nothing (otherwise the same alert repeats every 5 minutes).
  try { $os.writeFile(dir + "alert_state.json", JSON.stringify(state), 0o664); }
  catch (err) { console.log("[security] cannot save alert state, skipping email: " + String(err)); return; }
  try {
    $http.send({
      url: "https://api.resend.com/emails", method: "POST", timeout: 15,
      headers: { "Authorization": "Bearer " + key, "Content-Type": "application/json" },
      body: JSON.stringify({
        from: $os.getenv("CONTACT_FROM") || "Cardeal Studio <noreply@cardealstudio.com.au>", to: [to],
        subject: "Security alert: Cardeal Studio admin", text: alerts.join("\n\n") + "\n\nSee the Security tab in /admin/ for details.",
      }),
    });
  } catch (err) { console.log("[security] alert email failed: " + String(err)); }
});

// Clear visitor IPs and browser strings after 30 days. Counts and regions are kept.
cronAdd("cardealClearVisitorIps", "30 2 * * *", () => {
  const cut = new Date(Date.now() - 30 * 864e5).toISOString().replace("T", " ");
  try { $app.db().newQuery("UPDATE visits SET ip = '', ua = '' WHERE created < {:c} AND (ip != '' OR ua != '')").bind({ c: cut }).execute(); }
  catch (err) { console.log("[visits] ip cleanup failed: " + String(err)); }
});
