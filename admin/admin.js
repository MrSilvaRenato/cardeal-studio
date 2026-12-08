(function () {
  var TOKEN = "", $ = function (id) { return document.getElementById(id); };
  var TEXT_KEYS = [
    ["hero_h1", "Home page headline", 1], ["hero_lead", "Home page intro paragraph", 3], ["contact_lead", "Contact section intro", 3]
  ];
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function num(n) { return Number(n || 0).toLocaleString("en-AU"); }

  function api(path, opt) {
    opt = opt || {}; var h = { "Content-Type": "application/json" };
    if (TOKEN) h.Authorization = TOKEN;
    return fetch(path, { method: opt.method || "GET", headers: h, body: opt.body ? JSON.stringify(opt.body) : undefined }).then(function (r) {
      if (r.status === 401 || r.status === 403) { logout(); throw new Error("Session expired. Log in again."); }
      return r.text().then(function (t) {
        var j = t ? JSON.parse(t) : {};
        if (!r.ok) throw new Error(j.message || ("Request failed (" + r.status + ")"));
        return j;
      });
    });
  }
  function toast(msg, bad) {
    var t = $("toast"); t.textContent = msg; t.className = "toast" + (bad ? " bad" : ""); t.hidden = false;
    clearTimeout(toast.t); toast.t = setTimeout(function () { t.hidden = true; }, bad ? 7000 : 3500);
  }

  /* ---------- login ---------- */
  function show(logged) { $("loginView").hidden = logged; $("appView").hidden = !logged; if (logged) { go(sessionStorage.getItem("tab") || "dash"); flagAlerts(); } }
  function logout() { TOKEN = ""; sessionStorage.removeItem("tok"); show(false); }
  function login(email, pass) {
    var body = { identity: email, password: pass };
    function attempt(url) {
      return fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    }
    return attempt("/api/collections/_superusers/auth-with-password").then(function (r) {
      return r.status === 404 ? attempt("/api/admins/auth-with-password") : r;
    }).then(function (r) { return r.json().then(function (j) { if (!r.ok) throw new Error("Email or password is not right."); return j; }); });
  }
  $("loginForm").addEventListener("submit", function (e) {
    e.preventDefault(); $("loginErr").textContent = "";
    login($("email").value.trim(), $("pass").value).then(function (j) {
      TOKEN = j.token; sessionStorage.setItem("tok", TOKEN); $("pass").value = ""; show(true);
    }).catch(function (er) { $("loginErr").textContent = er.message; });
  });
  $("logoutBtn").addEventListener("click", logout);
  $("publishBtn").addEventListener("click", function () {
    var b = this; b.disabled = true; b.textContent = "Publishing...";
    api("/api/publish", { method: "POST", body: {} }).then(function (j) { toast("Published.\n" + (j.output || "").trim()); })
      .catch(function (er) { toast(er.message, true); }).then(function () { b.disabled = false; b.textContent = "Publish site"; });
  });
  document.querySelector("header.top nav").addEventListener("click", function (e) { var t = e.target.getAttribute("data-tab"); if (t) go(t); });

  function go(tab) {
    sessionStorage.setItem("tab", tab);
    document.querySelectorAll("header.top nav button").forEach(function (b) { b.setAttribute("aria-current", b.getAttribute("data-tab") === tab ? "page" : "false"); });
    ({ dash: dashboard, posts: posts, text: pageText, enq: enquiries, sec: security })[tab]();
  }

  /* ---------- dashboard ---------- */
  var regionNames = typeof Intl !== "undefined" && Intl.DisplayNames ? new Intl.DisplayNames(["en"], { type: "region" }) : null;
  function country(c) { try { return regionNames ? regionNames.of(c) : c; } catch (e) { return c; } }
  function list(rows, label, empty) {
    if (!rows.length) return '<p class="empty">' + (empty || "No data yet.") + "</p>";
    var max = Math.max.apply(null, rows.map(function (r) { return r.n; }));
    return '<ul class="list">' + rows.map(function (r) {
      return '<li><span class="k" title="' + esc(label(r)) + '">' + esc(label(r)) + '</span><span class="n">' + num(r.n) + '</span><span class="bar"><i style="width:' + Math.max(2, r.n / max * 100) + '%"></i></span></li>';
    }).join("") + "</ul>";
  }
  function chart(daily, days) {
    var map = {}; daily.forEach(function (d) { map[d.d] = d.views; });
    var pts = [], today = new Date();
    for (var i = days - 1; i >= 0; i--) { var d = new Date(today.getTime() - i * 864e5).toISOString().slice(0, 10); pts.push([d, map[d] || 0]); }
    var max = Math.max(1, Math.max.apply(null, pts.map(function (p) { return p[1]; })));
    var W = 1000, H = 170, bw = W / pts.length;
    var bars = pts.map(function (p, i) {
      var h = p[1] / max * (H - 10);
      return '<rect x="' + (i * bw + bw * .12) + '" y="' + (H - h) + '" width="' + bw * .76 + '" height="' + Math.max(h, p[1] ? 2 : 0) + '" rx="2"><title>' + p[0] + ": " + p[1] + " views</title></rect>";
    }).join("");
    return '<svg class="chart" viewBox="0 0 ' + W + " " + (H + 20) + '" preserveAspectRatio="none" role="img" aria-label="Views per day">' + bars +
      '<text x="0" y="' + (H + 16) + '">' + pts[0][0] + '</text><text x="' + W + '" y="' + (H + 16) + '" text-anchor="end">' + pts[pts.length - 1][0] + "</text></svg>";
  }
  function browser(ua) {
    ua = ua || "";
    var b = /Edg\//.test(ua) ? "Edge" : /OPR\/|Opera/.test(ua) ? "Opera" : /SamsungBrowser/.test(ua) ? "Samsung" : /Firefox/.test(ua) ? "Firefox" : /Chrome|CriOS/.test(ua) ? "Chrome" : /Safari/.test(ua) ? "Safari" : "Other";
    var o = /Windows/.test(ua) ? "Windows" : /iPhone|iPad/.test(ua) ? "iOS" : /Android/.test(ua) ? "Android" : /Mac OS/.test(ua) ? "Mac" : /Linux/.test(ua) ? "Linux" : "";
    return b + (o ? " on " + o : "");
  }
  function visitorsTable(rows, none) {
    if (!rows || !rows.length) return '<p class="empty">' + (none || "No visitor addresses yet. They appear as new visits arrive.") + '</p>';
    return '<div class="scroll box"><table class="vt"><thead><tr><th>Last seen</th><th>IP address</th><th>Where</th><th>Device</th><th>Pages</th><th>From</th></tr></thead><tbody>' +
      rows.map(function (r) {
        return "<tr><td>" + esc(when(r.last)) + "</td><td><code>" + esc(r.ip) + "</code></td><td>" + esc((r.region || "") + (r.country ? (r.region ? ", " : "") + country(r.country) : "")) +
          "</td><td>" + esc(browser(r.ua)) + (r.device ? " (" + esc(r.device) + ")" : "") + "</td><td>" + num(r.n) + "</td><td>" + esc(r.referrer || r.source || "Direct") + "</td></tr>";
      }).join("") + "</tbody></table></div>";
  }
  function dashboard(days) {
    days = days || +sessionStorage.getItem("days") || 30; sessionStorage.setItem("days", days);
    var m = $("main"); m.innerHTML = '<p class="empty">Loading...</p>';
    api("/api/stats?days=" + days).then(function (s) {
      m.innerHTML =
        '<div class="row"><h1 style="font-size:22px;margin:0" class="grow">Traffic</h1><label style="display:flex;align-items:center;gap:8px">Period<select id="period" style="width:auto">' +
        [7, 30, 90, 365].map(function (d) { return '<option value="' + d + '"' + (d === days ? " selected" : "") + ">Last " + d + " days</option>"; }).join("") + "</select></label></div>" +
        '<div class="tiles"><div class="tile"><b>' + num(s.views) + '</b><span>Page views by real visitors</span></div>' +
        '<div class="tile"><b>' + num(s.visitors) + '</b><span>Real visitors (counted per day)</span></div>' +
        '<div class="tile"><b>' + (s.visitors ? (s.views / s.visitors).toFixed(1) : "0") + '</b><span>Pages per visitor</span></div>' +
        '<div class="tile live"><b>' + num(s.live) + '</b><span>Views in the last 30 minutes</span></div></div>' +
        '<div class="card"><h2>Views per day</h2>' + chart(s.daily, Math.min(days, 90)) + "</div>" +
        '<div class="card"><h2>Verified visitors</h2><p class="empty" style="margin:0 0 10px">The page saw a scroll, tap or key press, so a person used it. ' + num(s.verified || 0) + " verified visitors in this period. Your own visits (" + num(s.mine || 0) + ") are left out.</p>" + visitorsTable(s.recent, "None yet. They appear when someone scrolls or taps a page.") +
        '<details class="auto"><summary>Likely real, not verified (earlier visits from Australia)</summary><p class="empty" style="margin:8px 0">Visits from before verification started. They look like people, but nothing confirms it. They count in the totals above.</p>' + visitorsTable(s.likely, "None in this period.") + "</details>" +
        '<details class="auto"><summary>Automated or unverified, not counted: ' + num(s.auto || 0) + ' visits</summary><p class="empty" style="margin:8px 0">Mostly crawlers and scanners, often from data centres. IP addresses are deleted after 30 days.</p>' + visitorsTable(s.autoRecent, "None in this period.") + "</details>" +
        '<p style="margin:12px 0 0"><button type="button" id="meBtn" class="btn ghost"></button></p></div>' +
        '<div class="grid"><div class="card"><h2>Top pages</h2>' + list(s.pages, function (r) { return r.k; }) + "</div>" +
        '<div class="card"><h2>Where visitors are (state or region)</h2>' + list(s.regions, function (r) { return r.k + (r.c ? ", " + country(r.c) : ""); }, "No regions yet. They appear once the Nginx GeoIP setup is on.") + "</div>" +
        '<div class="card"><h2>Countries</h2>' + list(s.countries, function (r) { return country(r.k); }) + "</div>" +
        '<div class="card"><h2>Where they came from</h2>' + list(s.referrers, function (r) { return r.k; }, "No referrers yet. Direct visits are not listed.") + "</div>" +
        '<div class="card"><h2>Campaign sources (utm_source)</h2>' + list(s.sources, function (r) { return r.k; }, "None yet.") + "</div>" +
        '<div class="card"><h2>Devices</h2>' + list(s.devices, function (r) { return r.k; }) + "</div></div>";
      $("period").addEventListener("change", function () { dashboard(+this.value); });
      var mb = $("meBtn"), isMe = function () { try { return localStorage.getItem("cs_me") === "1"; } catch (e) { return false; } };
      var paint = function () { mb.textContent = isMe() ? "This browser is excluded. Count it again" : "Don't count visits from this browser"; };
      paint();
      mb.addEventListener("click", function () { try { if (isMe()) localStorage.removeItem("cs_me"); else localStorage.setItem("cs_me", "1"); } catch (e) {} paint(); });
    }).catch(function (e) { m.innerHTML = '<p class="err">' + esc(e.message) + "</p>"; });
  }

  /* ---------- posts ---------- */
  var PL = [], cur = null;
  function posts(selId) {
    var m = $("main");
    api("/api/collections/posts/records?perPage=200&sort=-date").then(function (j) {
      PL = j.items; if (selId === undefined) selId = cur;
      m.innerHTML = '<div class="row"><h1 style="font-size:22px;margin:0" class="grow">Blog posts</h1><button class="btn" id="newPost" type="button">New post</button></div>' +
        '<p class="empty" style="margin-top:6px">The three original guides are built into the site. Posts here are added to the blog after you press Publish site.</p>' +
        '<div class="split"><div class="plist" id="plist"></div><div id="editor"></div></div>';
      $("plist").innerHTML = PL.length ? PL.map(function (p) {
        return '<button type="button" data-id="' + p.id + '" aria-current="' + (p.id === selId) + '">' + esc(p.title) + "<small>" + (p.published ? "Published" : "Draft") + " &middot; " + esc(p.date || "") + "</small></button>";
      }).join("") : '<p class="empty">No posts yet.</p>';
      $("plist").addEventListener("click", function (e) { var b = e.target.closest("button"); if (b) edit(b.getAttribute("data-id")); });
      $("newPost").addEventListener("click", function () { edit(null); });
      if (selId) edit(selId); else if (selId === null) edit(null);
    }).catch(function (e) { m.innerHTML = '<p class="err">' + esc(e.message) + "</p>"; });
  }
  function slugify(s) { return s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 80); }
  function counter(id, el, lo, hi) {
    var c = $(id), n = el.value.length; c.textContent = n + " characters (aim for " + lo + " to " + hi + ")";
    c.className = "count " + (n >= lo && n <= hi ? "ok" : "warn");
  }
  function edit(id) {
    cur = id; document.querySelectorAll("#plist button").forEach(function (b) { b.setAttribute("aria-current", b.getAttribute("data-id") === id); });
    var p = PL.filter(function (x) { return x.id === id; })[0] || { title: "", slug: "", seo_title: "", description: "", body: "", date: new Date().toISOString().slice(0, 10), read_min: 4, published: false };
    $("editor").innerHTML = '<form class="form card" id="pform">' +
      '<label>Title (the page heading)<input id="f_title" value="' + esc(p.title) + '" required></label>' +
      '<label>Web address<input id="f_slug" value="' + esc(p.slug) + '" pattern="[a-z0-9-]+" required><span class="count" id="slugOut">Page will be at /blog-' + esc(p.slug || "your-slug") + ".html</span></label>" +
      '<label>Search title<input id="f_seo" value="' + esc(p.seo_title) + '" placeholder="Leave blank to use the title + | Cardeal Studio"><span class="count" id="c_seo"></span></label>' +
      '<label>Search description<textarea id="f_desc" rows="3">' + esc(p.description) + '</textarea><span class="count" id="c_desc"></span></label>' +
      '<div class="row"><label class="grow">Date<input id="f_date" type="date" value="' + esc(p.date) + '" required></label><label class="grow">Minutes to read<input id="f_read" type="number" min="1" max="60" value="' + esc(p.read_min || 4) + '"></label></div>' +
      '<label>Article (HTML: &lt;p&gt;, &lt;h2&gt;, &lt;ul class="ticks"&gt;&lt;li&gt;, &lt;a href&gt;)<textarea id="f_body" rows="16" style="font-family:ui-monospace,Menlo,monospace;font-size:13px">' + esc(p.body) + "</textarea></label>" +
      '<label style="display:flex;gap:10px;align-items:center;font-size:15px;color:var(--text)"><input id="f_pub" type="checkbox" style="width:auto"' + (p.published ? " checked" : "") + "> Published (shown on the blog after you press Publish site)</label>" +
      '<div class="row"><button class="btn" type="submit">Save</button>' + (id ? '<button class="btn bad" type="button" id="delBtn">Delete</button>' : "") + "</div></form>";
    var seo = $("f_seo"), desc = $("f_desc"), title = $("f_title"), slug = $("f_slug");
    function upd() { counter("c_seo", seo.value ? seo : { value: title.value + " | Cardeal Studio" }, 25, 65); counter("c_desc", desc, 70, 165); $("slugOut").textContent = "Page will be at /blog-" + (slug.value || "your-slug") + ".html"; }
    title.addEventListener("input", function () { if (!id && !slug.dataset.touched) slug.value = slugify(title.value); upd(); });
    slug.addEventListener("input", function () { slug.dataset.touched = 1; upd(); }); seo.addEventListener("input", upd); desc.addEventListener("input", upd); upd();
    $("pform").addEventListener("submit", function (e) {
      e.preventDefault();
      var d = { title: title.value.trim(), slug: slug.value.trim(), seo_title: seo.value.trim(), description: desc.value.trim(), date: $("f_date").value, read_min: +$("f_read").value || 4, body: $("f_body").value, published: $("f_pub").checked };
      api(id ? "/api/collections/posts/records/" + id : "/api/collections/posts/records", { method: id ? "PATCH" : "POST", body: d })
        .then(function (r) { toast("Saved. Press Publish site to put it on the blog."); cur = r.id; posts(r.id); }).catch(function (er) { toast(er.message, true); });
    });
    if (id) { var del = $("delBtn"); del.addEventListener("click", function () {
      if (!del.dataset.sure) { del.dataset.sure = 1; del.textContent = "Click again to delete"; return; }
      api("/api/collections/posts/records/" + id, { method: "DELETE" }).then(function () { toast("Deleted. Press Publish site to remove the page."); cur = undefined; posts(undefined); }).catch(function (er) { toast(er.message, true); });
    }); }
  }

  /* ---------- page text ---------- */
  function pageText() {
    var m = $("main");
    api("/api/collections/content/records?perPage=200").then(function (j) {
      var by = {}; j.items.forEach(function (r) { by[r.key] = r; });
      m.innerHTML = '<h1 style="font-size:22px;margin:0 0 6px">Page text</h1><p class="empty">Leave a box empty to keep the text built into the page. Changes go live when you press Publish site.</p><form class="form" id="tform" style="margin-top:18px"></form>';
      var f = $("tform");
      f.innerHTML = TEXT_KEYS.map(function (k) {
        return '<label>' + esc(k[1]) + '<textarea data-k="' + k[0] + '" rows="' + k[2] + '" placeholder="Using the default text">' + esc(by[k[0]] ? by[k[0]].value : "") + "</textarea></label>";
      }).join("") + '<div><button class="btn" type="submit">Save text</button></div>';
      f.addEventListener("submit", function (e) {
        e.preventDefault();
        Promise.all(Array.prototype.map.call(f.querySelectorAll("textarea"), function (t) {
          var k = t.getAttribute("data-k"), r = by[k], v = t.value.trim();
          if (r) return api("/api/collections/content/records/" + r.id, { method: "PATCH", body: { value: v } });
          return v ? api("/api/collections/content/records", { method: "POST", body: { key: k, value: v } }) : null;
        })).then(function () { toast("Saved. Press Publish site to update the page."); pageText(); }).catch(function (er) { toast(er.message, true); });
      });
    }).catch(function (e) { m.innerHTML = '<p class="err">' + esc(e.message) + "</p>"; });
  }


  /* ---------- enquiries ---------- */
  function enquiries() {
    var m = $("main");
    api("/api/collections/enquiries/records?perPage=100&sort=-created").then(function (j) {
      m.innerHTML = '<h1 style="font-size:22px;margin:0 0 14px">Enquiries</h1>' + (j.items.length ? "" : '<p class="empty">No enquiries yet. They also arrive by email.</p>') +
        '<div class="form" id="elist"></div>';
      $("elist").innerHTML = j.items.map(function (r) {
        return '<div class="card"><div class="row"><b class="grow">' + esc(r.name) + '</b><span class="empty">' + esc((r.created || "").slice(0, 16).replace("T", " ")) + ' UTC</span></div>' +
          '<p style="margin:4px 0"><a href="mailto:' + esc(r.email) + '">' + esc(r.email) + '</a> &middot; ' + esc(r.need) + (r.emailed ? "" : ' &middot; <span class="err">email not sent</span>') + '</p>' +
          '<p style="white-space:pre-wrap;margin:8px 0">' + esc(r.message) + '</p><button class="btn bad" data-del="' + r.id + '" type="button">Delete</button></div>';
      }).join("");
      $("elist").addEventListener("click", function (e) {
        var b = e.target.closest("[data-del]"); if (!b) return;
        if (!b.dataset.sure) { b.dataset.sure = 1; b.textContent = "Click again to delete"; return; }
        api("/api/collections/enquiries/records/" + b.getAttribute("data-del"), { method: "DELETE" }).then(enquiries).catch(function (er) { toast(er.message, true); });
      });
    }).catch(function (e) { m.innerHTML = '<p class="err">' + esc(e.message) + "</p>"; });
  }


  /* ---------- security ---------- */
  function when(t) { var d = new Date(t); return isNaN(d) ? t : d.toLocaleString("en-AU", { dateStyle: "medium", timeStyle: "short" }); }
  function assess(s, st) {
    var w = [];
    if (s.failed_logins_15m >= 5) w.push("Repeated failed admin logins in the last 15 minutes (" + s.failed_logins_15m + ").");
    else if (s.failed_logins >= 20) w.push(s.failed_logins + " failed admin logins in the last 24 hours.");
    (s.login_history || []).forEach(function (l) { if (l.new_ip && Date.now() - new Date(l.t) < 864e5) w.push("Admin login from a new address (" + l.ip + ") at " + when(l.t) + ". If that wasn't you, change your password."); });
    if (st && st.daily && st.daily.length > 2) {
      var d = st.daily, today = d[d.length - 1].views, prev = d.slice(0, -1).slice(-7), avg = prev.reduce(function (a, x) { return a + x.views; }, 0) / prev.length;
      if (today > 25 && today > avg * 3) w.push("Traffic today (" + today + " views) is more than 3 times the recent daily average (" + Math.round(avg) + ").");
    }
    return w;
  }
  function security() {
    var m = $("main"); m.innerHTML = '<p class="empty">Loading...</p>';
    Promise.all([api("/api/security"), api("/api/stats?days=8").catch(function () { return null; })]).then(function (r) {
      var s = r[0], st = r[1];
      if (s.missing) { m.innerHTML = '<h1 style="font-size:22px;margin:0 0 10px">Security</h1><p class="empty">No security data yet. Run deploy/harden.sh on the server, then check again in 5 minutes.</p>'; return; }
      var warns = assess(s, st), ban = s.banned || {}, bans = 0; Object.keys(ban).forEach(function (k) { bans += ban[k].now; });
      m.innerHTML = '<h1 style="font-size:22px;margin:0 0 6px">Security</h1><p class="empty">Last 24 hours. Updated ' + when(s.generated) + ". Refreshes every 5 minutes.</p>" +
        (warns.length ? '<div class="card" style="border-color:var(--bad);margin-top:14px"><h2 style="color:var(--bad)">Needs attention</h2><ul class="list">' + warns.map(function (x) { return "<li><span>" + esc(x) + "</span></li>"; }).join("") + "</ul></div>"
          : '<div class="card" style="border-color:var(--signal);margin-top:14px"><h2>All quiet</h2><p class="empty">Nothing unusual in the last 24 hours.</p></div>') +
        '<div class="tiles"><div class="tile"><b>' + num(s.failed_logins) + "</b><span>Failed admin logins</span></div>" +
        '<div class="tile"><b>' + num(s.successful_logins) + "</b><span>Admin logins</span></div>" +
        '<div class="tile"><b>' + num(s.probe_hits) + "</b><span>Probing attempts (bots looking for weak spots)</span></div>" +
        '<div class="tile"><b>' + num(s.rate_limited) + "</b><span>Requests slowed or blocked</span></div>" +
        '<div class="tile"><b>' + num(bans) + "</b><span>Addresses banned right now</span></div></div>" +
        '<div class="grid"><div class="card"><h2>Recent admin logins</h2>' + (s.login_history.length ? '<ul class="list">' + s.login_history.map(function (l) {
          return "<li><span>" + esc(when(l.t)) + " &middot; " + esc(l.ip) + (l.new_ip ? ' <b class="err">new address</b>' : "") + '</span><span class="n">' + esc(l.ua) + "</span></li>"; }).join("") + "</ul>" : '<p class="empty">None recorded yet.</p>') + "</div>" +
        '<div class="card"><h2>Recent failed logins</h2>' + (s.failed_list.length ? '<ul class="list">' + s.failed_list.map(function (l) {
          return "<li><span>" + esc(when(l.t)) + " &middot; " + esc(l.ip) + '</span><span class="n">' + esc(l.ua) + "</span></li>"; }).join("") + "</ul>" : '<p class="empty">None.</p>') + "</div>" +
        '<div class="card"><h2>What bots are probing for</h2>' + list(s.top_probes.map(function (p) { return { k: p.path, n: p.n }; }), function (r) { return r.k; }, "No probing seen.") + "</div></div>";
    }).catch(function (e) { m.innerHTML = '<p class="err">' + esc(e.message) + "</p>"; });
  }
  function flagAlerts() {
    Promise.all([api("/api/security"), api("/api/stats?days=8").catch(function () { return null; })]).then(function (r) {
      if (!r[0].missing && assess(r[0], r[1]).length) { $("secTab").textContent = "Security \u25CF"; $("secTab").style.color = "var(--bad)"; }
    }).catch(function () {});
  }

  TOKEN = sessionStorage.getItem("tok") || ""; show(!!TOKEN);
})();
