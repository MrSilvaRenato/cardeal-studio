(function () {
  /* Queensland route network: trucks leave Brisbane for regional hubs. */
  var cv = document.getElementById("routes"), ctx = cv.getContext("2d");
  var reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var cities = [
    { n: "Brisbane", lat: -27.47, lon: 153.03, hub: true, side: 1 },
    { n: "", lat: -28.0, lon: 153.43 },
    { n: "", lat: -26.65, lon: 153.07 },
    { n: "Toowoomba", lat: -27.56, lon: 151.95, side: -1 },
    { n: "Gladstone", lat: -23.84, lon: 151.26, side: 1 },
    { n: "Rockhampton", lat: -23.38, lon: 150.51, side: -1 },
    { n: "Mackay", lat: -21.14, lon: 149.19, side: 1 },
    { n: "Townsville", lat: -19.26, lon: 146.82, side: 1 },
    { n: "Cairns", lat: -16.92, lon: 145.77, side: 1 }
  ];
  var W, H, pts, routes, dpr;
  function layout() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    var r = cv.getBoundingClientRect(); W = r.width; H = r.height;
    cv.width = W * dpr; cv.height = H * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    var lonSpan = 11.5 * 0.89, latSpan = 12.8, pad = 24;
    var s = Math.min((W - pad * 2) / lonSpan, (H - pad * 2) / latSpan);
    var ox = (W - lonSpan * s) / 2, oy = (H - latSpan * s) / 2;
    pts = cities.map(function (c) {
      return { x: ox + (c.lon - 144.3) * 0.89 * s, y: oy + (-c.lat - 16.4) * s, c: c };
    });
    var b = pts[0];
    routes = pts.slice(1).map(function (p, i) {
      var mx = (b.x + p.x) / 2, my = (b.y + p.y) / 2;
      var dx = p.x - b.x, dy = p.y - b.y, len = Math.hypot(dx, dy) || 1;
      var bend = Math.min(60, len * 0.22) * (i % 2 ? 1 : -1);
      return { a: b, b: p, cx: mx - dy / len * bend, cy: my + dx / len * bend, t: (i * 0.173) % 1, v: 0.0016 + (i % 4) * 0.00045 };
    });
  }
  function bez(r, t) {
    var u = 1 - t;
    return { x: u * u * r.a.x + 2 * u * t * r.cx + t * t * r.b.x, y: u * u * r.a.y + 2 * u * t * r.cy + t * t * r.b.y };
  }
  function draw() {
    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = "rgba(157,176,211,0.16)";
    for (var gx = 12; gx < W; gx += 22) for (var gy = 12; gy < H; gy += 22) ctx.fillRect(gx, gy, 1.6, 1.6);
    routes.forEach(function (r) {
      ctx.beginPath(); ctx.moveTo(r.a.x, r.a.y); ctx.quadraticCurveTo(r.cx, r.cy, r.b.x, r.b.y);
      ctx.strokeStyle = "rgba(100,140,255,0.45)"; ctx.lineWidth = 1.4; ctx.setLineDash([5, 6]); ctx.stroke(); ctx.setLineDash([]);
    });
    routes.forEach(function (r) {
      for (var k = 5; k >= 0; k--) {
        var p = bez(r, Math.max(0, r.t - k * 0.012));
        ctx.beginPath(); ctx.arc(p.x, p.y, k === 0 ? 3.6 : 3 - k * 0.4, 0, 6.283);
        ctx.fillStyle = k === 0 ? "#FFB547" : "rgba(255,181,71," + (0.5 - k * 0.08) + ")"; ctx.fill();
      }
    });
    pts.forEach(function (p) {
      var hub = p.c.hub;
      if (hub) { ctx.beginPath(); ctx.arc(p.x, p.y, 15, 0, 6.283); ctx.fillStyle = "rgba(36,85,255,0.28)"; ctx.fill(); }
      ctx.beginPath(); ctx.arc(p.x, p.y, hub ? 6.5 : 4, 0, 6.283); ctx.fillStyle = hub ? "#FFFFFF" : "#8FB0FF"; ctx.fill();
      if (p.c.n) {
        ctx.font = (hub ? "600 14px " : "500 13px ") + "Figtree, system-ui, sans-serif";
        ctx.fillStyle = hub ? "#FFFFFF" : "#B7C5E0";
        ctx.textBaseline = "middle";
        if (p.c.side < 0) { ctx.textAlign = "right"; ctx.fillText(p.c.n, p.x - 12, p.y); }
        else { ctx.textAlign = "left"; ctx.fillText(p.c.n, p.x + (hub ? 20 : 12), p.y + (hub ? 0 : 0)); }
      }
    });
  }
  function tick() {
    routes.forEach(function (r) { r.t += r.v; if (r.t > 1) r.t = 0; });
    draw(); requestAnimationFrame(tick);
  }
  layout();
  if (reduce) { routes.forEach(function (r, i) { r.t = 0.35 + (i % 3) * 0.2; }); draw(); }
  else { tick(); }
  var rt; window.addEventListener("resize", function () { clearTimeout(rt); rt = setTimeout(function () { layout(); if (reduce) draw(); }, 120); });

  /* Lead form: sends to Formspree. Paste your form endpoint below (formspree.io/f/xxxxxxxx). */
  var FORM_URL = "https://formspree.io/f/YOUR_FORM_ID";
  var form = document.getElementById("lead-form"), note = document.getElementById("form-note");
  form.addEventListener("submit", function (e) {
    e.preventDefault();
    if (form.company.value) return; // honeypot: bots fill this hidden field
    if (!form.name.value.trim() || !/^\S+@\S+\.\S+$/.test(form.email.value.trim())) {
      note.textContent = "Add your name and a valid email so we can reply."; return;
    }
    if (FORM_URL.indexOf("YOUR_FORM_ID") > -1) {
      note.textContent = "Form is not connected yet. Email info@cardealstudio.com.au instead."; return;
    }
    var btn = form.querySelector("button[type=submit]");
    btn.disabled = true; note.textContent = "Sending...";
    fetch(FORM_URL, { method: "POST", headers: { "Accept": "application/json" }, body: new FormData(form) })
      .then(function (r) {
        if (r.ok) { form.reset(); note.textContent = "Thanks. We will reply within 48 hours."; }
        else { note.textContent = "Could not send. Email info@cardealstudio.com.au instead."; }
      })
      .catch(function () { note.textContent = "Could not send. Email info@cardealstudio.com.au instead."; })
      .then(function () { btn.disabled = false; });
  });
})();
