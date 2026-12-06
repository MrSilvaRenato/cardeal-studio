/* First-party, cookie-free page view counter. Sends the path, referrer and screen width to our own server.
   No cookies. Skipped for browsers the owner marked as theirs. Skipped when the browser sends Do Not Track, and on non-production hosts. */
(function () {
  try {
    if (localStorage.getItem("cs_me") === "1" || navigator.doNotTrack === "1" || !/(^|\.)cardealstudio\.com\.au$/.test(location.hostname)) return;
    var p = location.pathname.replace(/index\.html$/, "") || "/";
    var q = new URLSearchParams(location.search);
    var body = JSON.stringify({ p: p, r: document.referrer || "", s: q.get("utm_source") || "", w: window.innerWidth || 0 });
    if (navigator.sendBeacon) navigator.sendBeacon("/api/track", new Blob([body], { type: "application/json" }));
    else fetch("/api/track", { method: "POST", headers: { "Content-Type": "application/json" }, body: body, keepalive: true });
  } catch (e) {}
})();
