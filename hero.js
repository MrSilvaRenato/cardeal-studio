(function () {
  /* Australia freight network: trucks run from Brisbane and between the capitals. */
  var cv = document.getElementById("routes");
  if (!cv) return;
  var ctx = cv.getContext("2d");
  var reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  // Simplified mainland and Tasmania outlines as [lon, lat].
  var MAINLAND = [[142.5,-10.7],[143.9,-14.3],[145.3,-15.0],[145.9,-16.9],[146.3,-19.0],[147.0,-19.3],[148.7,-20.3],[149.2,-21.1],[150.5,-22.5],[150.8,-23.4],[151.3,-23.9],[152.5,-24.9],[153.2,-25.5],[153.1,-26.7],[153.4,-27.5],[153.55,-28.2],[153.6,-28.9],[153.0,-30.3],[152.5,-32.0],[151.8,-32.9],[151.2,-33.9],[150.8,-34.4],[150.1,-36.0],[149.9,-37.5],[148.0,-37.8],[146.4,-39.1],[145.0,-38.3],[143.5,-38.85],[141.5,-38.4],[140.0,-37.5],[139.7,-36.8],[138.5,-35.6],[138.1,-34.2],[137.0,-35.2],[136.6,-34.3],[137.8,-33.0],[136.0,-34.7],[134.5,-33.2],[133.0,-32.2],[131.0,-31.5],[128.9,-31.7],[126.0,-32.3],[124.0,-33.8],[122.0,-34.0],[120.0,-33.9],[117.9,-35.0],[115.1,-34.4],[115.7,-33.3],[115.7,-31.9],[114.6,-28.8],[113.4,-25.5],[113.7,-24.0],[114.1,-21.8],[116.8,-20.7],[118.6,-20.3],[122.2,-18.0],[123.5,-17.0],[125.0,-15.5],[126.5,-13.8],[129.6,-14.9],[130.3,-12.5],[130.8,-12.4],[132.5,-11.5],[136.0,-12.0],[136.8,-12.2],[136.0,-15.2],[139.0,-17.5],[140.5,-17.6],[141.6,-15.5],[141.6,-13.0],[142.1,-11.0]];
  var TAS = [[144.7,-40.7],[146.5,-41.0],[148.3,-40.9],[148.3,-42.2],[147.9,-43.2],[146.9,-43.6],[145.8,-42.9],[145.2,-42.2]];

  // key, name, lon, lat, label side (0 = no label), minor label (hidden on small screens)
  var C = {
    bne: ["Brisbane", 153.03, -27.47, 1, 0],
    syd: ["Sydney", 151.21, -33.87, 1, 0],
    mel: ["Melbourne", 144.96, -37.81, 1, 0],
    hob: ["Hobart", 147.33, -42.88, 1, 0],
    adl: ["Adelaide", 138.60, -34.93, 1, 0],
    per: ["Perth", 115.86, -31.95, -1, 0],
    drw: ["Darwin", 130.84, -12.46, 1, 0],
    asp: ["Alice Springs", 133.88, -23.70, 1, 1],
    cns: ["Cairns", 145.77, -16.92, 1, 1],
    tsv: ["Townsville", 146.82, -19.26, 1, 1],
    mky: ["Mackay", 149.19, -21.14, 1, 1],
    rok: ["Rockhampton", 150.51, -23.38, 0, 1],
    gla: ["Gladstone", 151.26, -23.84, 0, 1],
    twb: ["Toowoomba", 151.95, -27.56, 0, 1]
  };
  // from, to, bend (fraction of length; sign decides which way the arc leans)
  var R = [
    ["bne","syd",.10],["bne","mel",.10],["bne","adl",.12],["bne","per",.10],["bne","drw",.12],["bne","hob",.08],
    ["bne","cns",-.10],["bne","tsv",-.10],["bne","mky",-.10],["bne","rok",-.10],["bne","gla",-.10],["bne","twb",-.2],
    ["syd","mel",.14],["mel","adl",.14],["adl","per",.10],["mel","hob",.15],["adl","asp",.06],["asp","drw",.06]
  ];

  var W, H, dpr, s, ox, oy, P, routes, bg, bgctx, hubPulse = 0;

  function proj(lon, lat) { return [ox + (lon - 111.5) * 0.87 * s, oy + (-lat - 9.0) * s]; }
  function inside(poly, lon, lat) {
    var c = false;
    for (var i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      var xi = poly[i][0], yi = poly[i][1], xj = poly[j][0], yj = poly[j][1];
      if (((yi > lat) !== (yj > lat)) && (lon < (xj - xi) * (lat - yi) / (yj - yi) + xi)) c = !c;
    }
    return c;
  }

  function layout() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    var r = cv.getBoundingClientRect(); W = r.width; H = r.height;
    cv.width = W * dpr; cv.height = H * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    var pad = 16, spanX = 47.5 * 0.87, spanY = 35.5;
    s = Math.min((W - pad * 2) / spanX, (H - pad * 2) / spanY);
    ox = (W - spanX * s) / 2; oy = (H - spanY * s) / 2;

    // static layer: land dot matrix and coastline
    bg = document.createElement("canvas"); bg.width = W * dpr; bg.height = H * dpr;
    bgctx = bg.getContext("2d"); bgctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    var step = Math.max(7, Math.round(s * 0.62));
    for (var x = step / 2; x < W; x += step) {
      for (var y = step / 2; y < H; y += step) {
        var lon = (x - ox) / (0.87 * s) + 111.5, lat = -((y - oy) / s + 9.0);
        var land = inside(MAINLAND, lon, lat) || inside(TAS, lon, lat);
        bgctx.fillStyle = land ? "rgba(143,176,255,0.34)" : "rgba(157,176,211,0.06)";
        bgctx.fillRect(x - 0.9, y - 0.9, land ? 1.9 : 1.4, land ? 1.9 : 1.4);
      }
    }
    [MAINLAND, TAS].forEach(function (poly) {
      bgctx.beginPath();
      poly.forEach(function (p, i) { var q = proj(p[0], p[1]); i ? bgctx.lineTo(q[0], q[1]) : bgctx.moveTo(q[0], q[1]); });
      bgctx.closePath(); bgctx.strokeStyle = "rgba(100,140,255,0.28)"; bgctx.lineWidth = 1; bgctx.stroke();
    });

    P = {};
    Object.keys(C).forEach(function (k) { var q = proj(C[k][1], C[k][2]); P[k] = { x: q[0], y: q[1], d: C[k] }; });
    routes = R.map(function (d, i) {
      var a = P[d[0]], b = P[d[1]];
      var dx = b.x - a.x, dy = b.y - a.y, len = Math.hypot(dx, dy) || 1;
      var mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
      return {
        a: a, b: b, cx: mx - dy / len * len * d[2], cy: my + dx / len * len * d[2],
        t: (i * 0.137) % 1, v: (0.0011 + (i % 5) * 0.0004) * (260 / Math.max(120, len) + 0.6), t2: (i * 0.137 + 0.5) % 1, dual: len > 200
      };
    });
  }

  function bez(r, t) {
    var u = 1 - t;
    return { x: u * u * r.a.x + 2 * u * t * r.cx + t * t * r.b.x, y: u * u * r.a.y + 2 * u * t * r.cy + t * t * r.b.y };
  }
  function truck(r, t) {
    for (var k = 6; k >= 0; k--) {
      var p = bez(r, Math.max(0, t - k * 0.01));
      ctx.beginPath(); ctx.arc(p.x, p.y, k === 0 ? 3.3 : Math.max(0.8, 2.8 - k * 0.4), 0, 6.283);
      ctx.fillStyle = k === 0 ? "#FFB547" : "rgba(255,181,71," + (0.5 - k * 0.07) + ")"; ctx.fill();
    }
  }

  function draw() {
    ctx.clearRect(0, 0, W, H);
    ctx.drawImage(bg, 0, 0, W, H);
    routes.forEach(function (r) {
      ctx.beginPath(); ctx.moveTo(r.a.x, r.a.y); ctx.quadraticCurveTo(r.cx, r.cy, r.b.x, r.b.y);
      ctx.strokeStyle = "rgba(100,140,255,0.42)"; ctx.lineWidth = 1.3; ctx.setLineDash([5, 6]); ctx.stroke(); ctx.setLineDash([]);
    });
    routes.forEach(function (r) { truck(r, r.t); if (r.dual) truck(r, r.t2); });

    var small = s < 9.5;
    Object.keys(P).forEach(function (k) {
      var p = P[k], d = p.d, hub = k === "bne";
      if (hub) {
        var pr = 14 + Math.sin(hubPulse) * 4;
        ctx.beginPath(); ctx.arc(p.x, p.y, pr, 0, 6.283); ctx.fillStyle = "rgba(36,85,255,0.28)"; ctx.fill();
      }
      ctx.beginPath(); ctx.arc(p.x, p.y, hub ? 6 : (d[3] ? 4 : 2.6), 0, 6.283);
      ctx.fillStyle = hub ? "#FFFFFF" : (d[3] ? "#9DB9FF" : "#6F93E8"); ctx.fill();
      if (d[3] && !(small && d[4])) {
        ctx.font = (hub ? "600 14px " : "500 " + (small ? 11 : 12.5) + "px ") + "Figtree, system-ui, sans-serif";
        ctx.fillStyle = hub ? "#FFFFFF" : "#C4D1EA"; ctx.textBaseline = "middle";
        var off = hub ? 15 : 9, tw = ctx.measureText(d[0]).width, left = d[3] < 0 || p.x + off + tw > W - 4;
        if (left) { ctx.textAlign = "right"; ctx.fillText(d[0], p.x - off, p.y); }
        else { ctx.textAlign = "left"; ctx.fillText(d[0], p.x + off, p.y); }
      }
    });
  }

  function tick() {
    hubPulse += 0.045;
    routes.forEach(function (r) {
      r.t += r.v; if (r.t > 1) r.t = 0;
      if (r.dual) { r.t2 += r.v; if (r.t2 > 1) r.t2 = 0; }
    });
    draw(); requestAnimationFrame(tick);
  }

  layout();
  if (reduce) { routes.forEach(function (r, i) { r.t = 0.35 + (i % 3) * 0.2; r.t2 = (r.t + 0.5) % 1; }); draw(); }
  else { tick(); }
  var rt;
  window.addEventListener("resize", function () { clearTimeout(rt); rt = setTimeout(function () { layout(); if (reduce) draw(); }, 120); });

  /* Lead form: sends to Formspree. Paste your form endpoint below (formspree.io/f/xxxxxxxx). */
  var FORM_URL = "https://formspree.io/f/YOUR_FORM_ID";
  var form = document.getElementById("lead-form"), note = document.getElementById("form-note");
  if (!form) return;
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
