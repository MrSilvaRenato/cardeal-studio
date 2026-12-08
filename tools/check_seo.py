#!/usr/bin/env python3
"""SEO audit for the static site. Run from repo root: python3 tools/check_seo.py
Exits with code 1 if any check fails."""
import glob, json, os, re, sys
from html.parser import HTMLParser

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
os.chdir(ROOT)
BASE = "https://www.cardealstudio.com.au"

class P(HTMLParser):
    def __init__(self):
        super().__init__(); self.h1 = 0; self.ids = set(); self.links = []; self.imgs = []; self.meta = {}; self.title = ""; self._t = False
        self.canonical = None; self.ld = []; self._ld = False; self.words = 0; self._skip = 0; self.h = []; self._h = None
    def handle_starttag(self, tag, a):
        a = dict(a)
        if "id" in a: self.ids.add(a["id"])
        if tag == "h1": self.h1 += 1
        if tag in ("h1", "h2", "h3"): self.h.append(int(tag[1]))
        if tag == "title": self._t = True
        if tag == "a" and "href" in a: self.links.append(a["href"])
        if tag == "img": self.imgs.append(a)
        if tag == "meta":
            k = a.get("name") or a.get("property")
            if k: self.meta[k] = a.get("content", "")
        if tag == "link" and a.get("rel") == "canonical": self.canonical = a.get("href")
        if tag == "script":
            if a.get("type") == "application/ld+json": self._ld = True; self.ld.append("")
            else: self._skip += 1
        if tag == "style": self._skip += 1
    def handle_endtag(self, tag):
        if tag == "title": self._t = False
        if tag == "script":
            if self._ld: self._ld = False
            elif self._skip: self._skip -= 1
        if tag == "style" and self._skip: self._skip -= 1
    def handle_data(self, d):
        if self._t: self.title += d
        elif self._ld: self.ld[-1] += d
        elif not self._skip: self.words += len(d.split())

pages = {}
for f in sorted(glob.glob("*.html")):
    p = P(); p.feed(open(f, encoding="utf-8").read()); pages[f] = p

fails, warns = [], []
def fail(f, m): fails.append(f"{f}: {m}")
def warn(f, m): warns.append(f"{f}: {m}")

titles, descs = {}, {}
for f, p in pages.items():
    if f == "404.html": continue
    t = p.title.strip(); d = p.meta.get("description", "")
    if not 25 <= len(t) <= 65: fail(f, f"title length {len(t)} (want 25-65)")
    if not 70 <= len(d) <= 165: fail(f, f"description length {len(d)} (want 70-165)")
    if t in titles: fail(f, f"duplicate title with {titles[t]}")
    if d in descs: fail(f, f"duplicate description with {descs[d]}")
    titles[t] = f; descs[d] = f
    if p.h1 != 1: fail(f, f"{p.h1} h1 tags (want 1)")
    exp = BASE + "/" + ("" if f == "index.html" else f)
    if p.canonical != exp: fail(f, f"canonical {p.canonical} != {exp}")
    for k in ("og:title", "og:description", "og:image", "og:url", "twitter:card"):
        if not p.meta.get(k): fail(f, f"missing {k}")
    if "noindex" in p.meta.get("robots", ""): fail(f, "page is noindex")
    for im in p.imgs:
        if "alt" not in im: fail(f, f"img without alt: {im.get('src')}")
        if not im.get("width") or not im.get("height"): warn(f, f"img missing width/height: {im.get('src')}")
    for raw in p.ld:
        try: json.loads(raw)
        except Exception as e: fail(f, f"invalid JSON-LD: {e}")
    if p.words < 150 and f not in ("blog.html",): warn(f, f"thin content ({p.words} words)")
    prev = 1
    for lvl in p.h:
        if lvl > prev + 1: warn(f, f"heading jumps h{prev} to h{lvl}")
        prev = lvl
    src = open(f, encoding="utf-8").read()
    if "YOURDOMAIN" in src: fail(f, "placeholder YOURDOMAIN present")

for f, p in pages.items():
    for h in p.links:
        if h.startswith(("http", "mailto:", "tel:")): continue
        path, _, frag = h.partition("#"); path = path.split("?")[0]
        target = path or f
        if not os.path.exists(target): fail(f, f"broken link {h}"); continue
        if frag and target in pages and frag not in pages[target].ids: fail(f, f"missing anchor {h}")

sm = open("sitemap.xml", encoding="utf-8").read()
for f in pages:
    if f == "404.html": continue
    loc = BASE + "/" + ("" if f == "index.html" else f)
    if f"<loc>{loc}</loc>" not in sm: fail("sitemap.xml", f"missing {loc}")
if "Sitemap:" not in open("robots.txt").read(): fail("robots.txt", "no Sitemap line")

# internal link depth: every page should be linked from at least one other page
linked = {h.partition("#")[0] for p in pages.values() for h in p.links}
for f in pages:
    if f not in ("index.html", "404.html") and f not in linked: fail(f, "orphan page (no internal links to it)")

print(f"Checked {len(pages)} pages")
for w in warns: print("WARN ", w)
for x in fails: print("FAIL ", x)
print("PASS" if not fails else f"{len(fails)} failure(s)")
sys.exit(1 if fails else 0)
