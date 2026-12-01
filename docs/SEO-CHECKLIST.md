# SEO checklist: Cardeal Studio

Nobody can guarantee rankings. This is the work that gives the site the best chance, in order.

## Already built into the site
- Unique title, description and canonical on every page; one H1 per page
- Structured data: ProfessionalService, WebSite, Service, SoftwareApplication, FAQPage, BlogPosting, BreadcrumbList
- Sitemap and robots.txt, social share image, favicon, fast static pages
- Keyword pages, blog, internal links from every page
- Audit script: `python3 tools/check_seo.py` (run before every deploy)

## Keyword map
| Page | Primary search |
|---|---|
| index | web design and software for freight businesses |
| web-design-transport-companies-brisbane | transport company web design Brisbane |
| custom-logistics-software-brisbane | logistics software development Brisbane |
| local-seo-freight-companies | local SEO for freight companies |
| carrier-tms-wms-software | carrier TMS and WMS software Australia |
| club-management-software | sports club management software |
| airbnb-guest-guide-software | digital guest guide for Airbnb hosts |

## Launch day
1. Deploy, point DNS, enable HTTPS (see README)
2. Google Search Console: add the domain property, verify with the DNS TXT record in GoDaddy
3. Submit `https://www.cardealstudio.com.au/sitemap.xml`
4. Use URL Inspection and "Request indexing" for the homepage and the six keyword pages
5. Bing Webmaster Tools: import the site from Search Console
6. Run PageSpeed Insights on the homepage and one inner page; fix anything in red
7. Replace the YOURDOMAIN and Formspree placeholders (the audit script fails if any are left)

## Google Business Profile
- Create as a service-area business, hide the address, list Brisbane and the regions you serve
- Primary category: the closest match to your main service; add secondary categories
- Same business name, phone and website as the site (name, address, phone must match everywhere)
- Add photos, services and a weekly post
- Ask every happy client for a Google review and reply to each one. Never buy reviews.

## Citations and links (first 30 days)
- Bing Places, Apple Business Connect, True Local, Yellow Pages, Hotfrog
- Agency directories: Clutch, Sortlist
- Industry bodies you genuinely belong to, for example Queensland Trucking Association
- LinkedIn company page that links to the site
- Ask clients you build for to link back from their new site footer

## Ongoing
- Two blog posts a month aimed at questions freight buyers ask
- Monthly: check Search Console for queries, pages and click-through; improve pages that get impressions but few clicks
- Quarterly: refresh old posts, re-run the audit, review competitors

## Do not
- Buy links or reviews, or use AI-generated filler pages
- Copy competitor text
- Claim certifications or integrations you do not have
