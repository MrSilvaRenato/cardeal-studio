#!/usr/bin/env python3
"""Pull published posts and page text from PocketBase and write them into the static site.
Run from the site root (the admin "Publish site" button and the deploy workflow both do this).
Env: PB_URL (default http://127.0.0.1:8090)."""
import os, re, sys, json, html, urllib.request, urllib.parse

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
os.chdir(ROOT)
sys.path.insert(0, os.path.join(ROOT, "tools"))
import build_pages as bp

PB = os.environ.get("PB_URL", "http://127.0.0.1:8090")

def get(coll, query=""):
    url = f"{PB}/api/collections/{coll}/records?perPage=200{query}"
    with urllib.request.urlopen(url, timeout=15) as r:
        return json.load(r)["items"]

def main():
    try:
        posts = get("posts", "&sort=-date&filter=" + urllib.parse.quote("published=true"))
        content = {c["key"]: c["value"] for c in get("content")}
    except Exception as e:
        print("Could not reach PocketBase:", e); sys.exit(1)

    db_posts = []
    today = __import__("datetime").datetime.now(__import__("datetime").timezone(__import__("datetime").timedelta(hours=10))).strftime("%Y-%m-%d")
    for p in posts:
        if (p.get("date") or "")[:10] > today:      # scheduled: goes live on its date
            print("scheduled for", (p.get("date") or "")[:10], "-", p.get("slug")); continue
        slug = p["slug"]
        if not re.fullmatch(r"[a-z0-9-]+", slug):
            print("skip bad slug", slug); continue
        db_posts.append(dict(file=f"blog-{slug}.html",
            title=p.get("seo_title") or f"{p['title']} | Cardeal Studio",
            h1=p["title"], desc=p.get("description") or "", date=p.get("date") or bp.TODAY,
            read=f"{int(p.get('read_min') or 4)} min", body=p.get("body") or ""))

    static_files = {x["file"] for x in bp.POSTS}
    bp.POSTS = bp.POSTS + [x for x in db_posts if x["file"] not in static_files]
    for p in bp.POSTS: bp.build_post(p)
    bp.build_blog_index(); bp.sitemap()

    # Page text: <tag data-cms="key">default</tag> in index.html
    s = open("index.html", encoding="utf-8").read(); o = s
    for key, val in content.items():
        if not val.strip(): continue
        pat = re.compile(r'(<(h1|p|h2)\b[^>]*data-cms="%s"[^>]*>)(.*?)(</\2>)' % re.escape(key), re.S)
        s = pat.sub(lambda m: m.group(1) + html.escape(val.strip(), quote=False) + m.group(4), s, count=1)
    if s != o: open("index.html", "w", encoding="utf-8").write(s)
    print(f"published {len(db_posts)} CMS posts, {len([v for v in content.values() if v.strip()])} text overrides")

if __name__ == "__main__":
    main()
