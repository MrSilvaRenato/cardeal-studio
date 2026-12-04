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
<link rel="stylesheet" href="style.css">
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
<div><a class="brand" href="index.html" aria-label="Cardeal Studio home">{LOGO}</a><p>Web and software studio for freight businesses. Brisbane, QLD.</p><p>ABN 78 624 472 980</p></div>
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
 dict(file="blog-tms-vs-wms-small-carrier.html", title="TMS vs WMS: What a Small Carrier Needs | Cardeal Studio",
  h1="TMS vs WMS: what a small carrier actually needs", desc="A TMS manages freight on the move and a WMS manages freight in storage. Here is how a small carrier decides which to buy first, and what to ask vendors.",
  date="2026-12-02", read="4 min",
  body='''<p>A transport management system (TMS) handles freight while it moves. A warehouse management system (WMS) handles freight while it sits. Many small carriers need one of them first, and buying both on day one can slow the whole business down.</p>
<h2>What a TMS does</h2>
<p>A TMS runs the road side of the day: creating jobs, assigning drivers and vehicles, capturing proof of delivery, applying rates and sending invoices. If most of your freight goes from pickup to delivery without being stored, this is the system that saves you the most time.</p>
<h2>What a WMS does</h2>
<p>A WMS controls stock inside a building: receiving goods against orders, putting pallets into locations, picking and packing, printing pallet labels and billing for storage. It matters when customers leave freight with you for days or weeks.</p>
<h2>Which one should come first?</h2>
<ul class="ticks"><li>You move freight but rarely store it: start with a TMS.</li><li>You store pallets for customers and deliver them on request: you need both, with the WMS feeding the orders the TMS delivers.</li><li>You run linehaul between cities: look for a TMS that handles bookings by the pallet and by the whole truck, with lanes and trip costs.</li></ul>
<h2>Questions to ask before you buy</h2>
<ul class="ticks"><li>How many steps does it take to create a job? Fewer is better for your team and for customers who book themselves.</li><li>Can customers book and track freight in a portal, and see only their own rates?</li><li>Does it invoice, and does it sync with your accounting software?</li><li>Can you import your current data, preview it and undo a bad import?</li><li>Who do you speak to when something breaks, and how quickly do they change things?</li></ul>
<p>The last question matters most for a small carrier. A system that adapts to your rules beats one that forces your team to work around it. That is the idea behind <a href="carrier-tms-wms-software.html">Cardeal Core</a>, which combines TMS and WMS in one configurable system, and it is why we also build <a href="custom-logistics-software-brisbane.html">custom logistics software</a> when a carrier needs something specific.</p>'''),
 dict(file="blog-freight-company-website-checklist.html", title="Freight Company Website Checklist | Cardeal Studio",
  h1="What to put on a freight company website so buyers request a quote", desc="A practical checklist for carrier and courier websites: services, fleet, compliance, quote forms and the common mistakes that cost you enquiries.",
  date="2026-12-02", read="4 min",
  body='''<p>Most buyers decide in seconds whether a carrier looks capable. Your website should answer their questions before they pick up the phone.</p>
<h2>Say what you move and where</h2>
<p>List your services and the regions you serve. A separate page for each main service and region helps visitors find what they need and helps Google understand what you offer.</p>
<h2>Show your fleet and capabilities</h2>
<p>Buyers want to know vehicle types, pallet capacity, temperature control, tail-lifts and depot hours. If you are refrigerated or handle dangerous goods, say so clearly.</p>
<h2>Prove you are compliant</h2>
<p>Put insurance, accreditations and safety standards in one easy-to-find place. A buyer who has to ask for these may move on to a carrier who lists them.</p>
<h2>Make quoting easy</h2>
<p>Use a short form that asks for pickup, delivery, pallet count and timing. Every extra field loses some enquiries, so ask only what you need to quote.</p>
<h2>Put contact details everywhere</h2>
<p>Make your phone number tappable on mobile and show your email and service area on every page.</p>
<h2>Use real photos</h2>
<p>Show your own trucks, depot and team. Stock photos make every carrier look the same.</p>
<h2>Load fast on a phone</h2>
<p>Most visitors arrive on mobile. Heavy pages and large images lose them before they read a word.</p>
<h2>Common mistakes</h2>
<ul class="ticks"><li>Rates or capabilities that exist only in a downloadable PDF.</li><li>One page for everything, so no page can rank for a specific search.</li><li>No clear next step on the page.</li><li>Out-of-date information that makes the business look inactive.</li></ul>
<p>If you want a site built around these points, see our <a href="web-design-transport-companies-brisbane.html">web design for transport companies</a>, and pair it with a complete <a href="local-seo-freight-companies.html">Google Business Profile and local SEO</a>.</p>'''),
 dict(file="blog-google-business-profile-carriers.html", title="Google Business Profile for Carriers | Cardeal Studio",
  h1="Google Business Profile for carriers: a setup checklist", desc="Set up a Google Business Profile that helps freight and courier businesses appear in local searches. A step-by-step checklist for service-area businesses.",
  date="2026-12-02", read="4 min",
  body='''<p>For local searches such as "freight company Brisbane", Google often shows a map with a few businesses before any website. A complete Google Business Profile is how you get into that map.</p>
<h2>1. Claim and verify the profile</h2>
<p>Search for your business, claim it or create it, and complete verification. Google may ask for a short video of your depot or vehicles.</p>
<h2>2. Choose service-area settings</h2>
<p>If customers do not visit your address, set up as a service-area business and hide the address. List the regions you serve.</p>
<h2>3. Pick the right primary category</h2>
<p>Choose the category that best describes your main service, such as trucking company, courier service or logistics service. Add secondary categories for other services.</p>
<h2>4. Complete every field</h2>
<p>Add a description, services, opening hours, phone number and website link. Keep your business name, address and phone number identical to your website.</p>
<h2>5. Add real photos</h2>
<p>Upload photos of trucks, your depot and your team, and refresh them regularly.</p>
<h2>6. Ask for reviews</h2>
<p>After a successful delivery, send customers a link to leave a review, and reply to every review, good or bad. Never buy reviews.</p>
<h2>7. Post updates</h2>
<p>Share news such as new routes, new services or seasonal changes so the profile shows recent activity.</p>
<h2>8. Check performance</h2>
<p>Review calls, direction requests and searches in the profile each month, and compare them with the data in Google Search Console.</p>
<p>We set this up as part of our <a href="local-seo-freight-companies.html">local SEO service for freight companies</a>, together with the website pages that support it.</p>'''),
]

def build_post(p):
    extra = ld({"@context": "https://schema.org", "@type": "BlogPosting", "headline": p["h1"], "description": p["desc"],
                "datePublished": p["date"], "dateModified": p["date"], "image": BASE + "/assets/og-image.png",
                "mainEntityOfPage": BASE + "/" + p["file"], "author": {"@type": "Person", "name": "Renato Silva"}, "publisher": PUBLISHER}) \
            + "\n" + breadcrumb([("Home", "index.html"), ("Blog", "blog.html"), (p["h1"], p["file"])])
    html = head(p["title"], p["desc"], p["file"], extra, og_type="article") + header()
    html += f'<main>\n<section class="hero page-hero"><div class="wrap">\n<h1>{p["h1"]}</h1>\n<p class="lead">By Renato Silva, {datetime.date.fromisoformat(p["date"]).strftime("%-d %B %Y")}. {p["read"]} read.</p>\n</div></section>\n'
    html += f'<section class="section"><div class="wrap"><article class="post">{p["body"]}</article></div></section>\n'
    html += cta("Want help with this?", "Request a free audit and we will reply within 48 hours.") + footer()
    open(p["file"], "w", encoding="utf-8").write(html)

def build_blog_index():
    cards = "\n".join(f'<article><h3><a href="{p["file"]}">{p["h1"]}</a></h3><p>{p["desc"]}</p><p class="cap">{datetime.date.fromisoformat(p["date"]).strftime("%-d %B %Y")}, {p["read"]} read</p></article>' for p in POSTS)
    extra = breadcrumb([("Home", "index.html"), ("Blog", "blog.html")])
    html = head("Freight Software and Website Blog | Cardeal Studio", "Practical guides for carriers and freight businesses on TMS and WMS software, websites and local SEO, from the team at Cardeal Studio.", "blog.html", extra) + header()
    html += hero("Guides for carriers and freight businesses", "Practical advice on software, websites and getting found online, written by someone who runs freight operations.", ctas=False)
    html += f'<section class="section"><div class="wrap"><div class="section-head"><h2>Latest articles</h2></div><div class="why-grid">{cards}</div></div></section>\n'
    html += cta("Need help with any of this?", "Request a free audit and we will reply within 48 hours.") + footer()
    open("blog.html", "w", encoding="utf-8").write(html)


# ---------------------------------------------------------------- privacy
def build_privacy():
    desc = "How Cardeal Studio counts website visits without cookies or stored IP addresses, and how we handle the details you send through our contact form."
    html = head("Privacy Policy | Cardeal Studio", desc, "privacy.html", breadcrumb([("Home", "index.html"), ("Privacy", "privacy.html")])) + header()
    html += hero("Privacy policy", "Short and plain: what we collect, why, and who to ask.", ctas=False)
    html += """<section class="section"><div class="wrap"><article class="post">
<h2>Website statistics</h2>
<p>We count visits to this website with our own system, not Google Analytics. We record the page visited, the site that referred you, your approximate region (state or country), and whether you used a phone, tablet or computer. We do not use cookies and we do not store your IP address in our statistics. The IP address is used for a moment to work out your region and to create a visitor code that changes every day, so a person cannot be followed from one day to the next. Separately, our web server keeps standard security logs that include IP addresses for up to 14 days, so we can detect and block attacks. They are not used for analytics or marketing. If your browser sends a Do Not Track signal, we do not count the visit.</p>
<h2>Contact form</h2>
<p>When you send the contact form we receive your name, email and message, and any details you add. We use them only to reply to you and to prepare a quote. The form is processed by Formspree, which passes the message to us. We do not sell or share your details.</p>\n<h2>Location data</h2>\n<p>Approximate regions come from the IP geolocation database by <a href=\"https://db-ip.com\" rel=\"noopener\">DB-IP.com</a>.</p>
<h2>Google Search Console</h2>
<p>We use Google Search Console to see which searches lead to this site. It reports on search activity and does not identify individual visitors.</p>
<h2>Your rights</h2>
<p>Ask us to see, correct or delete anything we hold about you by emailing <a href="mailto:info@cardealstudio.com.au">info@cardealstudio.com.au</a>. Cardeal Studio is operated by Renato Silva, ABN 78 624 472 980, Brisbane, Queensland, Australia.</p>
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
