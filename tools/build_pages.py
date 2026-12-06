#!/usr/bin/env python3
"""Generates the service pages, blog and sitemap, and patches shared SEO elements on all pages.
Run from the repo root:  python3 tools/build_pages.py
Safe to re-run. Content here will move into the CMS (PocketBase) later."""
import json, re, glob, os, datetime

BASE = "https://www.cardealstudio.com.au"
TODAY = datetime.date.today().isoformat()
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
os.chdir(ROOT)

index_src = open("index.html", encoding="utf-8").read()
FONTS = re.search(r'<link rel="preconnect" href="https://fonts.googleapis.com">\s*<link rel="preconnect"[^>]*>\s*<link href="https://fonts.googleapis.com/css2[^>]*>', index_src).group(0)
FAVICONS = '<link rel="icon" href="favicon.png" type="image/png">\n<link rel="apple-touch-icon" href="apple-touch-icon.png">'
LOGO = '<img src="assets/cardeal-studio-logo-header.png" alt="Cardeal Studio" width="254" height="52">'

FOOTER_NAV = ('<nav aria-label="Footer">'
  '<a href="index.html">Home</a>'
  '<a href="carrier-tms-wms-software.html">Cardeal Core</a>'
  '<a href="club-management-software.html">PathwayHQ</a>'
  '<a href="airbnb-guest-guide-software.html">HostFlows</a>'
  '<a href="web-design-transport-companies-brisbane.html">Web design</a>'
  '<a href="custom-logistics-software-brisbane.html">Logistics software</a>'
  '<a href="local-seo-freight-companies.html">Local SEO</a>'
  '<a href="blog.html">Blog</a>'
  '<a href="index.html#contact">Contact</a>'
  '<a href="privacy.html">Privacy</a></nav>')

def esc(s): return s.replace("&", "&amp;").replace('"', "&quot;")

def ld(obj): return '<script type="application/ld+json">\n' + json.dumps(obj, indent=1, ensure_ascii=False) + "\n</script>"

def breadcrumb(items):
    return ld({"@context": "https://schema.org", "@type": "BreadcrumbList", "itemListElement": [
        {"@type": "ListItem", "position": i + 1, "name": n, "item": BASE + "/" + (u if u != "index.html" else "")} for i, (n, u) in enumerate(items)]})

def faq_ld(faqs):
    return ld({"@context": "https://schema.org", "@type": "FAQPage", "mainEntity": [
        {"@type": "Question", "name": q, "acceptedAnswer": {"@type": "Answer", "text": a}} for q, a in faqs]})

def head(title, desc, file, extra="", og_type="website"):
    url = BASE + "/" + file
    return f'''<!DOCTYPE html>
<html lang="en-AU">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{esc(title)}</title>
<meta name="description" content="{esc(desc)}">
<meta name="robots" content="index,follow,max-image-preview:large">
<link rel="canonical" href="{url}">
<meta property="og:type" content="{og_type}">
<meta property="og:site_name" content="Cardeal Studio">
<meta property="og:title" content="{esc(title)}">
<meta property="og:description" content="{esc(desc)}">
<meta property="og:image" content="{BASE}/assets/og-image.png">
<meta name="twitter:card" content="summary_large_image">
<meta property="og:url" content="{url}">
<meta name="theme-color" content="#0A1A33">
{FAVICONS}
{FONTS}
<link rel="stylesheet" href="style.css?v=20261206">
{extra}
<script src="track.js" defer></script>
</head>
<body>
'''

def header():
    return f'''<header class="site"><div class="wrap bar">
<a class="brand" href="index.html" aria-label="Cardeal Studio home">{LOGO}</a>
<nav class="nav" aria-label="Main"><a href="index.html#products">Products</a><a href="index.html#services">Services</a><a href="blog.html">Blog</a><a class="btn light small" href="index.html#contact">Talk to us</a></nav>
</div></header>
'''

def footer():
    return f'''<footer><div class="wrap foot">
<div><a class="brand" href="index.html" aria-label="Cardeal Studio home">{LOGO}</a><p>Logistics software, websites and custom builds. Brisbane, QLD.</p><p>ABN 78 624 472 980</p></div>
{FOOTER_NAV}
</div></footer>
</body>
</html>
'''

def hero(h1, lead, ctas=True):
    c = '<div class="cta-row"><a class="btn" href="index.html#contact">Request a free audit</a><a class="btn line" href="index.html#products">See our products</a></div>' if ctas else ""
    return f'<main>\n<section class="hero page-hero"><div class="wrap">\n<h1>{h1}</h1>\n<p class="lead">{lead}</p>\n{c}\n</div></section>\n'

def grid_section(h2, lead, items, bg=""):
    arts = "\n".join(f"<article><h3>{t}</h3><p>{p}</p></article>" for t, p in items)
    style = f' style="background:var(--ice)"' if bg else ""
    return f'<section class="section"{style}><div class="wrap">\n<div class="section-head"><h2>{h2}</h2><p class="lead">{lead}</p></div>\n<div class="why-grid">{arts}</div>\n</div></section>\n'

def ticks_section(h2, lead, items):
    li = "\n".join(f"<li>{i}</li>" for i in items)
    return f'<section class="section" style="background:var(--ice)"><div class="wrap">\n<div class="section-head"><h2>{h2}</h2><p class="lead">{lead}</p></div>\n<ul class="ticks" style="max-width:760px">{li}</ul>\n</div></section>\n'

def steps_section(h2, steps):
    li = "\n".join(f"<li><h3>{t}</h3><p>{p}</p></li>" for t, p in steps)
    return f'<section class="section"><div class="wrap">\n<div class="section-head"><h2>{h2}</h2></div>\n<ol class="steps" style="grid-template-columns:repeat(3,1fr)">{li}</ol>\n</div></section>\n'

def faq_section(h2, faqs):
    d = "\n".join(f"<details><summary>{q}</summary><p>{a}</p></details>" for q, a in faqs)
    return f'<section class="section" style="padding-top:0"><div class="wrap faq-wrap">\n<h2>{h2}</h2>\n<div>{d}</div>\n</div></section>\n'

def related(links):
    li = "".join(f'<li><a href="{u}">{t}</a></li>' for t, u in links)
    return f'<section class="section" style="padding-top:0"><div class="wrap"><h2 style="font-size:1.6rem;margin-bottom:16px">Related</h2><ul class="related">{li}</ul></div></section>\n'

def cta(h2, lead):
    return f'<section class="section dark"><div class="wrap">\n<div class="section-head" style="margin-bottom:28px"><h2>{h2}</h2><p class="lead">{lead}</p></div>\n<a class="btn" href="index.html#contact">Request a free audit</a>\n</div></section>\n</main>\n'

PUBLISHER = {"@type": "Organization", "name": "Cardeal Studio", "url": BASE + "/",
             "logo": {"@type": "ImageObject", "url": BASE + "/assets/cardeal-studio-logo-header.png"}}

# ---------------------------------------------------------------- service pages
SERVICES = [
 dict(file="web-design-transport-companies-brisbane.html", name="Web design for transport companies",
  title="Transport Company Web Design Brisbane | Cardeal Studio",
  desc="Fast, custom websites for Brisbane carriers, couriers and freight businesses. Built by a logistics operator to win quote requests and rank locally.",
  h1="Web design for transport and freight companies in Brisbane",
  lead="Buyers choosing a carrier look for proof you can handle their freight: your fleet, coverage, compliance and how quickly you quote. We build sites that show it clearly and make asking for a quote easy.",
  grid=("What your website needs to do", "Four jobs matter most to a buyer comparing carriers.", [
    ("Show your fleet and coverage", "Vehicle types, temperature control, pallet capacity, depots and the regions you serve, on pages people and Google can read."),
    ("Make quoting effortless", "A short quote form that captures pickup, delivery, pallet count and timing, with instant email alerts to your team."),
    ("Prove compliance", "Insurance, accreditations and safety standards in one place buyers can find without asking."),
    ("Load fast on any phone", "Hand-coded, lightweight pages aimed at Google's Core Web Vitals targets, because most visitors arrive on mobile.")]),
  ticks=("What is included", "Everything needed to launch and be found.", [
    "Custom design and copy guidance written for freight buyers",
    "Service and service-area pages that target real searches",
    "Quote request form with email alerts",
    "Google Business Profile and analytics setup",
    "Technical SEO: sitemap, structured data, speed and mobile checks",
    "You own the code and the content"]),
  steps=[("Audit", "We review your current site, search visibility and competitors, then send a fixed quote within 48 hours."),
         ("Design and build", "You approve layout and copy on real content before we code, then we build and test on real devices."),
         ("Launch and grow", "Analytics and Search Console go live with your Google Business Profile, then we report monthly.")],
  faqs=[("How much does a website for a transport company cost?", "It depends on the number of pages, integrations and whether you need a portal or dashboard. After a free audit we send a fixed quote within 48 hours."),
        ("Do you only build websites?", "No. We also build driver and contractor portals, dashboards and full logistics software, so the website can connect to the way you operate."),
        ("Will you write the content?", "We draft it with you. You know your operation, and we structure it so buyers and search engines understand it.")],
  rel=[("Local SEO and Google Business Profile for freight companies", "local-seo-freight-companies.html"), ("Custom logistics software in Brisbane", "custom-logistics-software-brisbane.html"), ("What to put on a freight company website", "blog-freight-company-website-checklist.html")],
  cta=("Get a website that wins freight work", "Request a free audit and we will reply within 48 hours with what to fix first and a fixed quote.")),
 dict(file="custom-logistics-software-brisbane.html", name="Logistics software development",
  title="Logistics Software Development Brisbane | Cardeal Studio",
  desc="Custom TMS, WMS, driver portals and operations dashboards for freight and distribution businesses, built in Brisbane by someone who runs freight operations.",
  h1="Custom logistics software built around how you operate",
  lead="Off-the-shelf systems force your team into someone else's process. We build or configure software around your jobs, rates, labels and reports, starting from a tested core where it fits.",
  grid=("What we build", "From a single tool to a full platform.", [
    ("Transport management (TMS)", "Jobs, dispatch, driver app with photo proof of delivery, rates, linehaul bookings and invoicing."),
    ("Warehouse management (WMS)", "Inbound receiving, pallet and ULD labels, locations, picking and storage billing."),
    ("Driver and contractor portals", "Onboarding, licence and insurance tracking, document reminders and compliance reports."),
    ("Dashboards and reporting", "Live run status, exceptions and weekly reports built from the data you already have.")]),
  ticks=("How we work", "A process designed to keep your operation running while we build.", [
    "Start from a tested core, such as Cardeal Core, where it fits",
    "Build the missing pieces to your rules and workflows",
    "Import your existing data with a preview and the ability to undo",
    "Quoted upfront and delivered in stages, so you see working software early",
    "Cloud-hosted with automated backups",
    "You own your data and can export it at any time"]),
  steps=[("Understand", "We map your jobs, rates, labels and reports with the people who use them every day."),
         ("Configure and build", "We set up the core, build what is missing and test it against your real data."),
         ("Go live in stages", "Dispatch first, then the portal and warehouse, so your team learns one piece at a time.")],
  faqs=[("How long does custom logistics software take?", "A working first release is scoped early and delivered in stages. Timing depends on how much your workflows differ from our existing core."),
        ("Can you connect to Xero or our current system?", "Cardeal Core already syncs invoices to Xero. Other integrations are scoped during the audit."),
        ("Do I own the software?", "Custom code is delivered in a repository under your account. If you license one of our products instead, we agree the terms up front.")],
  rel=[("Cardeal Core: carrier TMS and WMS software", "carrier-tms-wms-software.html"), ("TMS vs WMS: what a small carrier needs", "blog-tms-vs-wms-small-carrier.html"), ("Web design for transport companies", "web-design-transport-companies-brisbane.html")],
  cta=("Tell us what your operation needs", "Request a free audit and we will reply within 48 hours with a plan and a fixed quote.")),
 dict(file="local-seo-freight-companies.html", name="Local SEO for freight companies",
  title="Local SEO for Freight Companies | Cardeal Studio",
  desc="Local SEO and Google Business Profile setup for Brisbane and Queensland freight, courier and distribution businesses, with monthly search reporting.",
  h1="Local SEO and Google Business Profile for freight companies",
  lead="When a business owner searches for a carrier near them, Google decides who shows up. We set up the profile, the on-site structure and the reporting so you appear for the searches that matter.",
  grid=("What local SEO covers", "The pieces that decide whether you appear in local results.", [
    ("Google Business Profile", "Service-area setup, categories, services, photos and posts, so your business appears on the map and in local searches."),
    ("Service area pages", "One page per region and service you cover, with real content instead of copied text."),
    ("Technical SEO", "Speed, mobile, sitemap and structured data that help Google understand and trust your site."),
    ("Monthly reporting", "Search Console data in plain language: what people searched, which pages they saw and what to do next.")]),
  ticks=("What you get", "A clear plan and steady work, with no promises we cannot keep.", [
    "Keyword research based on how freight buyers actually search",
    "A fully completed Google Business Profile",
    "On-page SEO for your key pages",
    "A review request process that fits how you finish jobs",
    "Search Console and analytics set up and explained",
    "Monthly report with the next three actions"]),
  steps=[("Audit", "We check your profile, website and competitors to find the quickest wins."),
         ("Set up", "We fix the profile and the site's technical foundations and publish the first service-area pages."),
         ("Improve monthly", "We review search data each month and publish content that targets the gaps.")],
  faqs=[("How long does local SEO take?", "Expect to see movement over a few months, not days. Competition and your starting point both matter."),
        ("Do you guarantee a page one ranking?", "No. Nobody can honestly guarantee a ranking. We do the work that improves your chances and report on real search data."),
        ("Do you need access to my Google accounts?", "We ask to be added as a manager on your Business Profile and Search Console. You stay the owner and can remove us at any time.")],
  rel=[("Google Business Profile for carriers: a setup checklist", "blog-google-business-profile-carriers.html"), ("Web design for transport companies", "web-design-transport-companies-brisbane.html"), ("What to put on a freight company website", "blog-freight-company-website-checklist.html")],
  cta=("Get found by the buyers near you", "Request a free audit and we will show you where you stand and what to fix first.")),
]

def build_service(s):
    extra = ld({"@context": "https://schema.org", "@type": "Service", "name": s["name"], "serviceType": s["name"],
                "provider": {"@type": "ProfessionalService", "name": "Cardeal Studio", "url": BASE + "/"},
                "areaServed": [{"@type": "City", "name": "Brisbane"}, {"@type": "State", "name": "Queensland"}], "description": s["desc"]}) + "\n" + faq_ld(s["faqs"]) + "\n" + breadcrumb([("Home", "index.html"), ("Services", "index.html#services"), (s["name"], s["file"])])
    html = head(s["title"], s["desc"], s["file"], extra) + header() + hero(s["h1"], s["lead"]) \
        + grid_section(*s["grid"]) + ticks_section(*s["ticks"]) + steps_section("How we work with you", s["steps"]) \
        + faq_section("Questions about " + s["name"].lower(), s["faqs"]) + related(s["rel"]) + cta(*s["cta"]) + footer()
    open(s["file"], "w", encoding="utf-8").write(html)

# ---------------------------------------------------------------- blog
POSTS = [
 dict(file="blog-tms-vs-wms-small-carrier.html", title="TMS vs WMS: Which Should a Small Carrier Buy First? | Cardeal Studio",
  h1="TMS or WMS first? How a small carrier should decide", desc="A TMS runs freight on the move and a WMS runs freight in storage. How a small carrier can work out which one to buy first, and what to ask vendors.",
  date="2026-12-02", read="4 min",
  body='''<p>If you run a small carrier and start shopping for software, two acronyms show up straight away: TMS and WMS. Vendors love to sell both at once, which is usually a mistake. Here is how to think about it.</p>
<p>A TMS (transport management system) looks after freight while it moves: jobs, drivers, vehicles, proof of delivery, rates and invoices. A WMS (warehouse management system) looks after freight while it sits still: receiving, locations, picking, pallet labels and storage billing.</p>
<h2>Start with the pain you have this week</h2>
<p>Ask which of the two is eating your hours right now. If you mostly pick up and deliver and rarely hold stock, you want a TMS. A WMS would only add screens for your team to fill in.</p>
<p>If you store pallets for customers and deliver them on request, you will end up needing both, and they have to talk to each other. Otherwise somebody is retyping orders at 6am. And if you run linehaul between cities, look for a TMS that can book by the pallet and by the whole truck, with lanes and trip costs, so you can see which runs actually make money.</p>
<h2>What to ask a vendor</h2>
<ul class="ticks"><li>How many steps does it take to create a job? Fewer is better, for your staff and for customers who book themselves.</li><li>Can customers book and track in a portal, and see only their own rates?</li><li>Does it invoice, and does it sync with your accounting software?</li><li>Can current data be imported, previewed and undone if the import goes wrong?</li><li>When something breaks or a change is needed, who is the contact, and how long does it take?</li></ul>
<p>That last question matters more than any feature list. Small carriers do things their own way, and a system that bends to your rules beats one that makes your team work around it.</p>
<h2>Full disclosure</h2>
<p>Cardeal Studio builds one of these: <a href="carrier-tms-wms-software.html">Cardeal Core</a>, a TMS and WMS in one configurable system, so this view is not neutral. For something specific that nobody sells, we also do <a href="custom-logistics-software-brisbane.html">custom logistics software</a>. But the checklist above works whoever you buy from.</p>'''),
 dict(file="blog-freight-company-website-checklist.html", title="What to Put on a Freight Company Website | Cardeal Studio",
  h1="What to put on a freight company website", desc="A practical list for carrier and courier websites: services, fleet, compliance, quote forms and the mistakes that cost you enquiries.",
  date="2026-12-02", read="4 min",
  body='''<p>Most freight websites make the same few mistakes, and none of them are about design. They fail to answer the questions a buyer has in the first ten seconds. Here is what belongs on yours.</p>
<h2>What you move, and where</h2>
<p>List your services and the regions you cover, and give each main service its own page. It helps visitors find what they need, and it helps Google understand what you actually do.</p>
<h2>Your fleet and what it can do</h2>
<p>Buyers want vehicle types, pallet capacity, temperature control, tail-lifts and depot hours. If you run refrigerated vans or carry dangerous goods, say so plainly.</p>
<h2>Proof that you are compliant</h2>
<p>Put insurance, accreditations and safety standards somewhere easy to find. A buyer who has to ask for them will often just move on to the carrier who listed them.</p>
<h2>A quote form that is short</h2>
<p>Ask for pickup, delivery, pallet count and timing, and not much else. Every extra field loses you a few enquiries.</p>
<h2>Small things that matter</h2>
<ul class="ticks"><li>A phone number people can tap on mobile, on every page.</li><li>Real photos of your trucks, depot and team. Stock photos make every carrier look the same.</li><li>Pages that load fast on a phone, because that is where most visitors arrive.</li></ul>
<h2>What to stop doing</h2>
<p>Rates or capabilities that only exist in a PDF. One page that tries to cover everything. No clear next step. Old information that makes the business look closed.</p>
<p>If you want a site built around this, have a look at <a href="web-design-transport-companies-brisbane.html">web design for transport companies</a>, and pair it with a complete <a href="local-seo-freight-companies.html">Google Business Profile and local SEO</a>.</p>'''),
 dict(file="blog-google-business-profile-carriers.html", title="Google Business Profile for Carriers: Setup Checklist | Cardeal Studio",
  h1="Setting up a Google Business Profile for a carrier", desc="A step-by-step Google Business Profile checklist for freight and courier businesses that work across an area and do not have a shopfront.",
  date="2026-12-02", read="4 min",
  body='''<p>Search for something like "freight company Brisbane" and Google usually shows a map with a few businesses before any website. A complete Google Business Profile is how you get onto that map, and it is free. This is the order to do it in.</p>
<h2>Claim it and get verified</h2>
<p>Search for your business, claim it or create it, and finish verification. Google may ask for a short video of your depot or vehicles. Give it a few days.</p>
<h2>Set it up as a service-area business</h2>
<p>If customers do not visit your address, hide it and list the regions you serve instead. That also keeps a home address off the internet, which matters for a lot of owner-operators.</p>
<h2>Pick your categories carefully</h2>
<p>The primary category does most of the work. Choose the one that best describes your main service, such as trucking company, courier service or logistics service, and add secondary ones for the rest.</p>
<h2>Fill in everything</h2>
<p>Description, services, hours, phone and website. Keep your business name and phone number identical to your website, because mismatches confuse Google.</p>
<h2>Add real photos, then ask for reviews</h2>
<p>Trucks, depot, team. After a good delivery, send customers the review link, and reply to every review, good or bad. Never buy reviews.</p>
<h2>Check it monthly</h2>
<p>The profile shows calls, direction requests and searches. Compare them with Google Search Console and you will see what is actually working.</p>
<p>We set this up as part of our <a href="local-seo-freight-companies.html">local SEO service</a>, along with the website pages that back it up.</p>'''),
]

def build_post(p):
    extra = ld({"@context": "https://schema.org", "@type": "BlogPosting", "headline": p["h1"], "description": p["desc"],
                "datePublished": p["date"], "dateModified": p["date"], "image": BASE + "/assets/og-image.png",
                "mainEntityOfPage": BASE + "/" + p["file"], "author": {"@type": "Organization", "name": "Cardeal Studio", "url": BASE + "/"}, "publisher": PUBLISHER}) \
            + "\n" + breadcrumb([("Home", "index.html"), ("Blog", "blog.html"), (p["h1"], p["file"])])
    html = head(p["title"], p["desc"], p["file"], extra, og_type="article") + header()
    d = datetime.date.fromisoformat(p["date"][:10]).strftime("%-d %B %Y")
    html += f'<main>\n<section class="hero page-hero post-hero"><div class="wrap">\n<p class="byline">{d} &middot; {p["read"]} read</p>\n<h1>{p["h1"]}</h1>\n</div></section>\n'
    html += f'<section class="section"><div class="wrap"><article class="post">{p["body"]}<aside class="author"><strong>About Cardeal Studio</strong><p>Cardeal Studio is a Brisbane software studio. Logistics software is our core, and we also build websites and custom tools for other small businesses. Questions about this article? Email <a href="mailto:info@cardealstudio.com.au">info@cardealstudio.com.au</a>.</p></aside></article></div></section>\n'
    html += '<section class="section more"><div class="wrap"><p><a href="blog.html">&larr; All posts</a></p></div></section>\n' + footer()
    open(p["file"], "w", encoding="utf-8").write(html)

def build_blog_index():
    posts = sorted(POSTS, key=lambda p: p["date"], reverse=True)
    items = "\n".join(f'<article class="entry"><p class="byline">{datetime.date.fromisoformat(p["date"][:10]).strftime("%-d %B %Y")} &middot; {p["read"]} read</p><h2><a href="{p["file"]}">{p["h1"]}</a></h2><p>{p["desc"]}</p></article>' for p in posts)
    extra = breadcrumb([("Home", "index.html"), ("Blog", "blog.html")])
    html = head("Blog | Cardeal Studio", "Practical notes on logistics software, websites and getting found online, from a Brisbane studio that works in freight operations every day.", "blog.html", extra) + header()
    html += hero("Insights", "Practical notes on logistics software, websites and getting found online, from a Brisbane studio that works in freight operations every day.", ctas=False)
    html += f'<section class="section"><div class="wrap"><div class="entries">{items}</div></div></section>\n'
    html += cta("Got a question or something to build?", "Send a few details and we will reply within 48 hours.") + footer()
    open("blog.html", "w", encoding="utf-8").write(html)


# ---------------------------------------------------------------- privacy
def build_privacy():
    desc = "How Cardeal Studio counts website visits without cookies or stored IP addresses, and how we handle the details you send through our contact form."
    html = head("Privacy Policy | Cardeal Studio", desc, "privacy.html", breadcrumb([("Home", "index.html"), ("Privacy", "privacy.html")])) + header()
    html += hero("Privacy policy", "Short and plain: what we collect, why, and who to ask.", ctas=False)
    html += """<section class="section"><div class="wrap"><article class="post">
<h2>Website statistics</h2>
<p>We count visits to this website with our own system, not Google Analytics. We record the page visited, the site that referred you, your approximate region (state or country), and whether you used a phone, tablet or computer. We do not use cookies. To tell real visitors from bots and to spot misuse, we keep your IP address and browser type next to each visit for up to 30 days, then delete them. The IP address is also used to work out your approximate region and to create a visitor code that changes every day. Only the site owner can see this data, we do not sell or share it, and we leave our own visits out of the numbers. Separately, our web server keeps standard security logs that include IP addresses for up to 14 days, so we can detect and block attacks. They are not used for analytics or marketing. If your browser sends a Do Not Track signal, we do not count the visit.</p>
<h2>Contact form</h2>
<p>When you send the contact form we receive your name, email and message, and any details you add. We use them only to reply to you and to prepare a quote. The form is processed by Formspree, which passes the message to us. We do not sell or share your details.</p>\n<h2>Location data</h2>\n<p>Approximate regions come from the IP geolocation database by <a href=\"https://db-ip.com\" rel=\"noopener\">DB-IP.com</a>.</p>
<h2>Google Search Console</h2>
<p>We use Google Search Console to see which searches lead to this site. It reports on search activity and does not identify individual visitors.</p>
<h2>Your rights</h2>
<p>Ask us to see, correct or delete anything we hold about you by emailing <a href="mailto:info@cardealstudio.com.au">info@cardealstudio.com.au</a>. Cardeal Studio, ABN 78 624 472 980, Brisbane, Queensland, Australia.</p>
</article></div></section>
"""
    html += footer()
    open("privacy.html", "w", encoding="utf-8").write(html)

# ---------------------------------------------------------------- patch existing pages
def patch_existing():
    for f in glob.glob("*.html"):
        if f in [s["file"] for s in SERVICES] + [p["file"] for p in POSTS] + ["blog.html", "privacy.html"]:
            continue
        s = open(f, encoding="utf-8").read(); o = s
        if f != "404.html":
            if 'name="robots"' not in s:
                s = s.replace('<meta name="viewport" content="width=device-width, initial-scale=1">', '<meta name="viewport" content="width=device-width, initial-scale=1">\n<meta name="robots" content="index,follow,max-image-preview:large">', 1)
            if "twitter:card" not in s:
                s = s.replace('<meta property="og:url"', '<meta name="twitter:card" content="summary_large_image">\n<meta property="og:site_name" content="Cardeal Studio">\n<meta property="og:url"', 1)
            if 'href="blog.html">Blog' not in s:
                s = s.replace('<a class="btn light small"', '<a href="blog.html">Blog</a><a class="btn light small"', 1)
            s = re.sub(r'<nav aria-label="Footer">.*?</nav>', FOOTER_NAV, s, count=1, flags=re.S)
        if f == "index.html":
            if '"WebSite"' not in s:
                site = ld({"@context": "https://schema.org", "@type": "WebSite", "name": "Cardeal Studio", "url": BASE + "/"})
                s = s.replace("</head>", site + "\n</head>", 1)
            m = re.search(r'<script type="application/ld\+json">\s*(\{[^<]*"@type": "ProfessionalService".*?\})\s*</script>', s, re.S)
            if m:
                o_ld = json.loads(m.group(1))
                o_ld["logo"] = BASE + "/assets/cardeal-studio-logo-header.png"; o_ld["image"] = BASE + "/assets/og-image.png"
                o_ld.setdefault("hasOfferCatalog", {"@type": "OfferCatalog", "name": "Services", "itemListElement": [
                    {"@type": "Offer", "itemOffered": {"@type": "Service", "name": n}} for n in ["Web design for transport companies", "Logistics software development", "Local SEO and Google Business Profile"]]})
                s = s.replace(m.group(0), ld(o_ld), 1)
            links = {"Websites that win freight work": "web-design-transport-companies-brisbane.html",
                     "Driver and contractor portals": "custom-logistics-software-brisbane.html",
                     "Dashboards and custom software": "custom-logistics-software-brisbane.html",
                     "Local SEO and Google Business Profile": "local-seo-freight-companies.html"}
            for t, u in links.items():
                s = s.replace(f"<h3>{t}</h3>", f'<h3><a class="plain" href="{u}">{t}</a></h3>', 1)
        crumbs = {"carrier-tms-wms-software.html": "Cardeal Core", "club-management-software.html": "PathwayHQ", "airbnb-guest-guide-software.html": "HostFlows"}
        if f in crumbs and "BreadcrumbList" not in s:
            s = s.replace("</head>", breadcrumb([("Home", "index.html"), ("Products", "index.html#products"), (crumbs[f], f)]) + "\n</head>", 1)
        if f in crumbs and 'class="related"' not in s:
            rel = {"carrier-tms-wms-software.html": [("TMS vs WMS: what a small carrier needs", "blog-tms-vs-wms-small-carrier.html"), ("Custom logistics software in Brisbane", "custom-logistics-software-brisbane.html")],
                   "club-management-software.html": [("Web design and software for your business", "index.html#services"), ("Custom software development in Brisbane", "custom-logistics-software-brisbane.html")],
                   "airbnb-guest-guide-software.html": [("Web design for your business", "web-design-transport-companies-brisbane.html"), ("Local SEO and Google Business Profile", "local-seo-freight-companies.html")]}[f]
            s = s.replace('<section class="section dark">', related(rel) + '<section class="section dark">', 1)
        if f != "404.html" and "track.js" not in s:
            s = s.replace("</head>", '<script src="track.js" defer></script>\n</head>', 1)
        if s != o:
            open(f, "w", encoding="utf-8").write(s)

# ---------------------------------------------------------------- sitemap
def sitemap():
    pages = [("index.html", "1.0")] + [(f, "0.8") for f in ["carrier-tms-wms-software.html", "club-management-software.html", "airbnb-guest-guide-software.html"]] \
        + [(s["file"], "0.8") for s in SERVICES] + [("blog.html", "0.6"), ("privacy.html", "0.2")] + [(p["file"], "0.6") for p in POSTS]
    out = ['<?xml version="1.0" encoding="UTF-8"?>', '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">']
    for f, pr in pages:
        loc = BASE + "/" + ("" if f == "index.html" else f)
        out.append(f"  <url><loc>{loc}</loc><lastmod>{TODAY}</lastmod><priority>{pr}</priority></url>")
    out.append("</urlset>")
    open("sitemap.xml", "w", encoding="utf-8").write("\n".join(out) + "\n")

if __name__ == "__main__":
    for s in SERVICES: build_service(s)
    for p in POSTS: build_post(p)
    build_blog_index()
    build_privacy()
    patch_existing()
    sitemap()
    print("built", len(SERVICES), "service pages,", len(POSTS), "posts, blog index, sitemap")
