(function () {
  /* Australia freight map. Ambient trucks are sparse; visitors send their own load between any two cities. */
  var cv = document.getElementById("routes");
  if (!cv) return;
  var ctx = cv.getContext("2d");
  var reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var coarse = window.matchMedia("(pointer: coarse)").matches;

  // Simplified mainland and Tasmania outlines as [lon, lat].
  var MAINLAND = [[142.5,-10.7],[143.9,-14.3],[145.3,-15.0],[145.9,-16.9],[146.3,-19.0],[147.0,-19.3],[148.7,-20.3],[149.2,-21.1],[150.5,-22.5],[150.8,-23.4],[151.3,-23.9],[152.5,-24.9],[153.2,-25.5],[153.1,-26.7],[153.4,-27.5],[153.55,-28.2],[153.6,-28.9],[153.0,-30.3],[152.5,-32.0],[151.8,-32.9],[151.2,-33.9],[150.8,-34.4],[150.1,-36.0],[149.9,-37.5],[148.0,-37.8],[146.4,-39.1],[145.0,-38.3],[143.5,-38.85],[141.5,-38.4],[140.0,-37.5],[139.7,-36.8],[138.5,-35.6],[138.1,-34.2],[137.0,-35.2],[136.6,-34.3],[137.8,-33.0],[136.0,-34.7],[134.5,-33.2],[133.0,-32.2],[131.0,-31.5],[128.9,-31.7],[126.0,-32.3],[124.0,-33.8],[122.0,-34.0],[120.0,-33.9],[117.9,-35.0],[115.1,-34.4],[115.7,-33.3],[115.7,-31.9],[114.6,-28.8],[113.4,-25.5],[113.7,-24.0],[114.1,-21.8],[116.8,-20.7],[118.6,-20.3],[122.2,-18.0],[123.5,-17.0],[125.0,-15.5],[126.5,-13.8],[129.6,-14.9],[130.3,-12.5],[130.8,-12.4],[132.5,-11.5],[136.0,-12.0],[136.8,-12.2],[136.0,-15.2],[139.0,-17.5],[140.5,-17.6],[141.6,-15.5],[141.6,-13.0],[142.1,-11.0]];
  var TAS = [[144.7,-40.7],[146.5,-41.0],[148.3,-40.9],[148.3,-42.2],[147.9,-43.2],[146.9,-43.6],[145.8,-42.9],[145.2,-42.2]];

  // key: state name, lon, lat (capital), label side (-1 = left), short code
  var C = {
    qld: ["Queensland", 153.03, -27.47, 1, 0, "QLD"],
    nsw: ["New South Wales", 151.21, -33.87, 1, 0, "NSW"],
    vic: ["Victoria", 144.96, -37.81, 1, 0, "VIC"],
    tas: ["Tasmania", 147.33, -42.88, 1, 0, "TAS"],
    sa: ["South Australia", 138.60, -34.93, 1, 0, "SA"],
    wa: ["Western Australia", 115.86, -31.95, -1, 0, "WA"],
    nt: ["Northern Territory", 130.84, -12.46, 1, 0, "NT"]
  };
  var R = [
    ["qld","nsw",.10],["qld","vic",.10],["qld","sa",.12],["qld","wa",.10],["qld","nt",.12],["qld","tas",.08],
    ["nsw","vic",.14],["vic","sa",.14],["sa","wa",.10],["vic","tas",.15],["sa","nt",.08]
  ];

  var W, H, dpr, s, ox, oy, P, routes, bg, bgctx, hubPulse = 0, now = 0;
  var origin = null, hover = null, mouse = null, ships = [], latest = null;

  function proj(lon, lat) { return [ox + (lon - 111.5) * 0.87 * s, oy + (-lat - 9.0) * s]; }
  function inside(poly, lon, lat) {
    var c = false;
    for (var i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      var xi = poly[i][0], yi = poly[i][1], xj = poly[j][0], yj = poly[j][1];
      if (((yi > lat) !== (yj > lat)) && (lon < (xj - xi) * (lat - yi) / (yj - yi) + xi)) c = !c;
    }
    return c;
  }
  function curve(a, b, bend) {
    var dx = b.x - a.x, dy = b.y - a.y, len = Math.hypot(dx, dy) || 1, mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
    return { a: a, b: b, len: len, cx: mx - dy * bend, cy: my + dx * bend };
  }
  function bez(r, t) {
    var u = 1 - t;
    return { x: u * u * r.a.x + 2 * u * t * r.cx + t * t * r.b.x, y: u * u * r.a.y + 2 * u * t * r.cy + t * t * r.b.y };
  }

  function layout() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    var r = cv.getBoundingClientRect(); W = r.width; H = r.height;
    cv.width = W * dpr; cv.height = H * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    var pad = 16, spanX = 47.5 * 0.87, spanY = 35.5;
    s = Math.min((W - pad * 2) / spanX, (H - pad * 2) / spanY);
    ox = (W - spanX * s) / 2; oy = (H - spanY * s) / 2;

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
    Object.keys(C).forEach(function (k) { var q = proj(C[k][1], C[k][2]); P[k] = { x: q[0], y: q[1], d: C[k], k: k }; });
    routes = R.map(function (d, i) {
      var c = curve(P[d[0]], P[d[1]], d[2]);
      c.t = (i * 0.137) % 1; c.v = (0.0007 + (i % 5) * 0.0002) * (260 / Math.max(120, c.len) + 0.6); c.ambient = true;
      return c;
    });
    ships.forEach(function (sh) { // keep in-flight loads aligned after a resize
      var c = curve(P[sh.f], P[sh.t], sh.bend); sh.a = c.a; sh.b = c.b; sh.cx = c.cx; sh.cy = c.cy;
    });
  }

  /* ---------- sending a load ---------- */
  function roadKm(f, t) {
    var a = C[f], b = C[t], rad = Math.PI / 180, dLat = (b[2] - a[2]) * rad, dLon = (b[1] - a[1]) * rad;
    var h = Math.pow(Math.sin(dLat / 2), 2) + Math.cos(a[2] * rad) * Math.cos(b[2] * rad) * Math.pow(Math.sin(dLon / 2), 2);
    return Math.max(10, Math.round(2 * 6371 * Math.asin(Math.sqrt(h)) * 1.25 / 10) * 10);
  }
  function eta(h) {
    var d = Math.floor(h / 24), hr = Math.round(h - d * 24);
    if (hr === 24) { d += 1; hr = 0; }
    return d ? d + (d === 1 ? " day " : " days ") + hr + (hr === 1 ? " hour" : " hours") : Math.max(1, hr) + " hours";
  }
  function clock(hours) {
    var m = Math.round(6 * 60 + hours * 60), day = Math.floor(m / 1440) + 1, mm = m % 1440;
    return "Day " + day + ", " + ("0" + Math.floor(mm / 60)).slice(-2) + ":" + ("0" + (mm % 60)).slice(-2);
  }
  function ease(u) { return u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2; }
  function commas(n) { return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ","); }

  var hint = document.getElementById("mapHint"), stat = document.getElementById("mapStat"), live = document.getElementById("mapLive");
  var selF = document.getElementById("fromSel"), selT = document.getElementById("toSel"), btn = document.getElementById("sendBtn");
  var HINT = "Send a load: tap two states on the map, or choose below.";

  function send(f, t) {
    if (f === t) { if (hint) hint.textContent = "Choose two different states."; return; }
    var a = P[f], b = P[t], c1 = curve(a, b, 0.14), c2 = curve(a, b, -0.14);
    var c = c1.cy <= c2.cy ? c1 : c2, bend = c1.cy <= c2.cy ? 0.14 : -0.14;
    var km = roadKm(f, t), hours = km / 80;
    var sh = { f: f, t: t, a: a, b: b, cx: c.cx, cy: c.cy, bend: bend, start: now, dur: reduce ? 0 : Math.min(7500, 2800 + km * 1.1), km: km, hours: hours, done: false, doneAt: 0, last: "" };
    ships.push(sh); if (ships.length > 6) ships.shift();
    latest = sh; origin = null;
    if (selF) selF.value = f; if (selT) selT.value = t;
    if (hint) hint.textContent = HINT;
    var title = C[f][0] + " to " + C[t][0];
    if (stat) stat.innerHTML = '<div class="stat-top"><b>' + title + '</b><span>' + commas(km) + ' km</span></div><div class="stat-clock" id="sClock">' + clock(0) + '</div><div class="prog"><i id="sProg"></i></div><p class="stat-note">Time-lapse of an illustrative trip at 80 km/h. ETA about ' + eta(hours) + '.</p>';
    if (live) live.textContent = "Load sent from " + C[f][0] + " to " + C[t][0] + ". Estimated " + eta(hours) + ".";
    if (reduce) { finish(sh); draw(); }
  }
  function finish(sh) {
    sh.done = true; sh.doneAt = now;
    if (sh !== latest || !stat) return;
    stat.innerHTML = '<div class="stat-top"><b>Delivered in ' + eta(sh.hours) + '</b><span>' + C[sh.f][0] + ' to ' + C[sh.t][0] + '</span></div><p class="stat-note">This is the kind of creativity and ideas we bring to every build at Cardeal Studio. Send another load any time.</p>';
    if (live) live.textContent = "Delivered to " + C[sh.t][0] + ".";
  }

  if (selF && selT) {
    Object.keys(C).sort(function (x, y) { return C[x][0] < C[y][0] ? -1 : 1; }).forEach(function (k) {
      selF.add(new Option(C[k][0], k)); selT.add(new Option(C[k][0], k));
    });
    selF.value = "qld"; selT.value = "wa";
  }
  if (btn) btn.addEventListener("click", function () { send(selF.value, selT.value); });

  /* ---------- pointer handling ---------- */
  function nodeAt(x, y) {
    var best = null, bd = coarse ? 26 : 18;
    Object.keys(P).forEach(function (k) { var d = Math.hypot(P[k].x - x, P[k].y - y); if (d < bd) { bd = d; best = k; } });
    return best;
  }
  function pos(e) { var r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; }
  cv.addEventListener("pointermove", function (e) {
    var p = pos(e); mouse = p; hover = nodeAt(p[0], p[1]); cv.style.cursor = hover ? "pointer" : "default"; if (reduce) draw();
  });
  cv.addEventListener("pointerleave", function () { mouse = null; hover = null; cv.style.cursor = "default"; if (reduce) draw(); });
  cv.addEventListener("click", function (e) {
    var p = pos(e), k = nodeAt(p[0], p[1]);
    if (!k) { origin = null; if (hint) hint.textContent = HINT; if (reduce) draw(); return; }
    if (!origin) { origin = k; if (selF) selF.value = k; if (hint) hint.textContent = "From " + C[k][0] + ". Now tap a destination state."; }
    else if (origin === k) { origin = null; if (hint) hint.textContent = HINT; }
    else send(origin, k);
    if (reduce) draw();
  });

  /* ---------- drawing ---------- */
  function label(p, text, bold, side) {
    var off = bold ? 15 : 9;
    ctx.font = (bold ? "600 14px " : "600 12.5px ") + "Figtree, system-ui, sans-serif";
    ctx.textBaseline = "middle";
    var tw = ctx.measureText(text).width, left = side < 0 || p.x + off + tw > W - 4;
    ctx.fillStyle = bold ? "#FFFFFF" : "#C4D1EA";
    if (left) { ctx.textAlign = "right"; ctx.fillText(text, p.x - off, p.y); }
    else { ctx.textAlign = "left"; ctx.fillText(text, p.x + off, p.y); }
  }
  function dot(p, r, col) {
    ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, 6.283); ctx.fillStyle = col; ctx.fill();
  }
  function drawShip(sh) {
    var u = sh.dur ? Math.min(1, (now - sh.start) / sh.dur) : 1, p = ease(u);
    if (u >= 1 && !sh.done) finish(sh);
    var fade = 1;
    if (sh.done && !reduce) { var age = now - sh.doneAt; fade = age < 6000 ? 1 : Math.max(0, 1 - (age - 6000) / 1500); }
    if (fade <= 0) return false;
    ctx.save(); ctx.globalAlpha = fade; ctx.lineCap = "round"; ctx.lineJoin = "round";
    var steps = Math.max(2, Math.ceil(p * 70));
    ctx.beginPath();
    for (var i = 0; i <= steps; i++) { var q = bez(sh, p * i / steps); i ? ctx.lineTo(q.x, q.y) : ctx.moveTo(q.x, q.y); }
    ctx.shadowColor = "rgba(120,160,255,0.95)"; ctx.shadowBlur = 14; ctx.strokeStyle = "rgba(200,216,255,0.95)"; ctx.lineWidth = 2.4; ctx.stroke();
    ctx.shadowBlur = 0;
    if (!sh.done) {
      var ring = 9 + Math.sin(now / 160) * 2;
      ctx.beginPath(); ctx.arc(sh.b.x, sh.b.y, ring, 0, 6.283); ctx.strokeStyle = "rgba(79,240,208,0.7)"; ctx.lineWidth = 1.5; ctx.stroke();
      for (var k = 9; k >= 0; k--) {
        var t = bez(sh, Math.max(0, p - k * 0.011));
        ctx.beginPath(); ctx.arc(t.x, t.y, k === 0 ? 5 : Math.max(0.8, 4 - k * 0.38), 0, 6.283);
        ctx.fillStyle = "rgba(79,240,208," + (k === 0 ? 1 : 0.62 - k * 0.06) + ")";
        if (k === 0) { ctx.shadowColor = "rgba(79,240,208,0.95)"; ctx.shadowBlur = 18; }
        ctx.fill(); ctx.shadowBlur = 0;
      }
      var h = bez(sh, p), txt = clock(p * sh.hours);
      ctx.font = "600 11.5px Figtree, system-ui, sans-serif"; ctx.textBaseline = "middle"; ctx.textAlign = "left";
      var w = ctx.measureText(txt).width + 16, bx = Math.min(Math.max(6, h.x + 12), W - w - 6), by = Math.min(Math.max(14, h.y - 22), H - 14);
      ctx.fillStyle = "rgba(8,18,38,0.88)"; ctx.strokeStyle = "rgba(79,240,208,0.8)"; ctx.lineWidth = 1;
      ctx.beginPath(); if (ctx.roundRect) ctx.roundRect(bx, by - 10, w, 20, 10); else ctx.rect(bx, by - 10, w, 20); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#D6FFF6"; ctx.fillText(txt, bx + 8, by + 0.5);
      if (sh === latest) {
        var c = document.getElementById("sClock"), pr = document.getElementById("sProg");
        if (c && sh.last !== txt) { c.textContent = txt; sh.last = txt; }
        if (pr) pr.style.width = Math.round(p * 100) + "%";
      }
    } else {
      var a = now - sh.doneAt;
      for (var j = 0; j < 3; j++) {
        var tt = (a - j * 160) / 950;
        if (tt > 0 && tt < 1 && !reduce) {
          ctx.beginPath(); ctx.arc(sh.b.x, sh.b.y, 6 + tt * 38, 0, 6.283);
          ctx.strokeStyle = "rgba(79,240,208," + (0.85 * (1 - tt)) + ")"; ctx.lineWidth = 2; ctx.stroke();
        }
      }
      ctx.beginPath(); ctx.arc(sh.b.x, sh.b.y, 7, 0, 6.283); ctx.fillStyle = "#4FF0D0"; ctx.fill();
    }
    ctx.restore();
    return true;
  }

  function draw() {
    ctx.clearRect(0, 0, W, H);
    ctx.drawImage(bg, 0, 0, W, H);
    routes.forEach(function (r) {
      ctx.beginPath(); ctx.moveTo(r.a.x, r.a.y); ctx.quadraticCurveTo(r.cx, r.cy, r.b.x, r.b.y);
      ctx.strokeStyle = "rgba(100,140,255,0.30)"; ctx.lineWidth = 1.2; ctx.setLineDash([5, 6]); ctx.stroke(); ctx.setLineDash([]);
    });
    routes.forEach(function (r) {
      if (!r.ambient) return;
      for (var k = 4; k >= 0; k--) {
        var p = bez(r, Math.max(0, r.t - k * 0.01));
        ctx.beginPath(); ctx.arc(p.x, p.y, k === 0 ? 2.4 : Math.max(0.7, 2 - k * 0.3), 0, 6.283);
        ctx.fillStyle = k === 0 ? "rgba(79,240,208,0.8)" : "rgba(79,240,208," + (0.3 - k * 0.055) + ")"; ctx.fill();
      }
    });

    // rubber band from the chosen origin
    if (origin) {
      var o = P[origin], tgt = hover && hover !== origin ? P[hover] : (mouse ? { x: mouse[0], y: mouse[1] } : null);
      if (tgt) {
        ctx.beginPath(); ctx.moveTo(o.x, o.y); ctx.lineTo(tgt.x, tgt.y);
        ctx.strokeStyle = "rgba(79,240,208,0.75)"; ctx.lineWidth = 1.6; ctx.setLineDash([3, 5]); ctx.stroke(); ctx.setLineDash([]);
      }
      ctx.beginPath(); ctx.arc(o.x, o.y, 11 + Math.sin(now / 170) * 2.5, 0, 6.283); ctx.strokeStyle = "#FFFFFF"; ctx.lineWidth = 1.8; ctx.stroke();
    }

    var small = s < 9.5;
    Object.keys(P).forEach(function (k) {
      var p = P[k], d = p.d, hub = k === "qld";
      if (hub) {
        var pr = 14 + Math.sin(hubPulse) * 4;
        ctx.beginPath(); ctx.arc(p.x, p.y, pr, 0, 6.283); ctx.fillStyle = "rgba(36,85,255,0.28)"; ctx.fill();
      }
      dot(p, hub ? 6 : (d[3] ? 4 : 3), hub ? "#FFFFFF" : (d[3] ? "#9DB9FF" : "#7C9DF0"));
      if (hover === k) { ctx.beginPath(); ctx.arc(p.x, p.y, 9, 0, 6.283); ctx.strokeStyle = "#FFFFFF"; ctx.lineWidth = 1.5; ctx.stroke(); }
      if ((d[3] && !(small && d[4])) || hover === k) label(p, d[5], hub, d[3] || 1);
    });

    ships = ships.filter(drawShip);
  }

  function tick(ts) {
    now = ts || 0; hubPulse += 0.045;
    routes.forEach(function (r) { if (r.ambient) { r.t += r.v; if (r.t > 1) r.t = 0; } });
    draw(); requestAnimationFrame(tick);
  }

  layout();
  if (reduce) { routes.forEach(function (r, i) { r.t = 0.35 + (i % 3) * 0.2; }); draw(); }
  else { requestAnimationFrame(tick); }
  var rt; window.addEventListener("resize", function () { clearTimeout(rt); rt = setTimeout(function () { layout(); if (reduce) draw(); }, 120); });

  /* Lead form: posts to our own server (/api/contact), which saves it and emails us. */
  var form = document.getElementById("lead-form"), note = document.getElementById("form-note");
  if (!form) return;
  // Links like /?need=core#contact (from the Cardeal Core site) preselect the product demo
  try {
    var want = { core: "A demo of Cardeal Core", pathwayhq: "A demo of PathwayHQ", hostflows: "A demo of HostFlows" }[new URLSearchParams(location.search).get("need")];
    if (want) for (var i = 0; i < form.need.options.length; i++) if (form.need.options[i].text === want) form.need.selectedIndex = i;
  } catch (x) {}
  form.addEventListener("submit", function (e) {
    e.preventDefault();
    if (form.hp_trap.value) return; // honeypot: bots fill this hidden field
    if (!form.name.value.trim() || !/^\S+@\S+\.\S+$/.test(form.email.value.trim())) {
      note.textContent = "Add your name and a valid email so we can reply."; return;
    }
    var b = form.querySelector("button[type=submit]");
    b.disabled = true; note.textContent = "Sending...";
    fetch("/api/contact", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({
      name: form.name.value.trim(), email: form.email.value.trim(), need: form.need.value, message: form.message.value, hp_trap: form.hp_trap.value }) })
      .then(function (r) { return r.json().then(function (j) { return { ok: r.ok && j.ok, error: j.error }; }); })
      .then(function (r) {
        if (r.ok) { form.reset(); note.textContent = "Thanks. We will reply within 48 hours."; }
        else { note.textContent = r.error || "Could not send. Email info@cardealstudio.com.au instead."; }
      })
      .catch(function () { note.textContent = "Could not send. Email info@cardealstudio.com.au instead."; })
      .then(function () { b.disabled = false; });
  });
})();
