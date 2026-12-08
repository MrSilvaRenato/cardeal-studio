/* First-party, cookie-free page view counter. Sends the path, referrer and screen width to our own server, plus one "a person used this page" signal.
   No cookies. Skipped for browsers the owner marked as theirs. Skipped when the browser sends Do Not Track, and on non-production hosts. */
(function () {
  try {
    if (localStorage.getItem("cs_me") === "1" || navigator.doNotTrack === "1" || !/(^|\.)cardealstudio\.com\.au$/.test(location.hostname)) return;
    var p = location.pathname.replace(/index\.html$/, "") || "/";
    var q = new URLSearchParams(location.search);
    var body = JSON.stringify({ p: p, r: document.referrer || "", s: q.get("utm_source") || "", w: window.innerWidth || 0 });
    if (navigator.sendBeacon) navigator.sendBeacon("/api/track", new Blob([body], { type: "application/json" }));
    else fetch("/api/track", { method: "POST", headers: { "Content-Type": "application/json" }, body: body, keepalive: true });
    // Second signal, sent once: the page was used by a person (scroll, tap, key or mouse move). Most bots never do this.
    var done = false, evs = ["pointerdown", "touchstart", "scroll", "keydown", "mousemove"];
    var human = function () {
      if (done) return; done = true;
      evs.forEach(function (n) { window.removeEventListener(n, human, true); });
      var b2 = JSON.stringify({ p: p, h: 1 });
      if (navigator.sendBeacon) navigator.sendBeacon("/api/track", new Blob([b2], { type: "application/json" }));
      else fetch("/api/track", { method: "POST", headers: { "Content-Type": "application/json" }, body: b2, keepalive: true });
    };
    evs.forEach(function (n) { window.addEventListener(n, human, { capture: true, passive: true }); });
  } catch (e) {}
})();
