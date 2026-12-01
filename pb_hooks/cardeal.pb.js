/// <reference path="../pb_data/types.d.ts" />
// Cardeal Studio hooks (PocketBase v0.23+):
//   POST /api/track    public. Stores one page view. The raw IP is never saved.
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

  const rec = new Record($app.findCollectionByNameOrId("visits"));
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
  const all = (sql, shape, params) => {
    const out = arrayOf(new DynamicModel(shape));
    $app.db().newQuery(sql).bind(params || { since: since }).all(out);
    return JSON.parse(JSON.stringify(out));
  };
  const top = (col, limit) => all(
    "SELECT " + col + " AS k, COUNT(*) AS n FROM visits WHERE created >= {:since} AND " + col + " != '' GROUP BY " + col + " ORDER BY n DESC LIMIT " + limit,
    { k: "", n: 0 });

  const t = all("SELECT COUNT(*) AS views, COUNT(DISTINCT vid) AS visitors FROM visits WHERE created >= {:since}", { views: 0, visitors: 0 })[0];
  const l = all("SELECT COUNT(*) AS n FROM visits WHERE created >= {:live}", { n: 0 }, { live: live })[0];
  return e.json(200, {
    days: days,
    views: t.views, visitors: t.visitors, live: l.n,
    daily: all("SELECT substr(created,1,10) AS d, COUNT(*) AS views, COUNT(DISTINCT vid) AS visitors FROM visits WHERE created >= {:since} GROUP BY d ORDER BY d", { d: "", views: 0, visitors: 0 }),
    pages: top("path", 15),
    referrers: top("referrer", 10),
    sources: top("source", 10),
    devices: top("device", 5),
    countries: top("country", 10),
    regions: all("SELECT country AS c, region AS k, COUNT(*) AS n FROM visits WHERE created >= {:since} AND region != '' GROUP BY country, region ORDER BY n DESC LIMIT 20", { c: "", k: "", n: 0 }),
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
