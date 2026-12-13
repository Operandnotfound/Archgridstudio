# SEO_PLAYBOOK.md — what is already done, and what to do next

Written for the owner of ARCHGRID STUDIO, not for a developer. Everything in §1–§3 is
already built into the site. §4–§7 is work that only you can do, because it needs
accounts, real project evidence or a decision from you.

**The honest position:** no one can guarantee a position on Google. What a site can do
is be technically clean, fast, crawlable, genuinely useful, and clearly trustworthy.
That is what this build is optimised for, and what the plan below builds on.

---

## 1. Technical foundation (done)

| Item | State |
| --- | --- |
| Static HTML for every route | ✔ 33 pages pre-rendered, no client-side routing |
| One `<h1>` per page, logical heading order | ✔ enforced by `npm run lint` and `scripts/audit-html.mjs` |
| Unique titles (≤65 chars) and descriptions (70–175) | ✔ 33/33, audited |
| Canonical HTTPS, non-www | ✔ every page, 301s in `.htaccess` |
| `sitemap.xml` and `robots.txt` | ✔ generated from the real route list, private routes excluded |
| Structured data | ✔ Organization, WebSite, BreadcrumbList, Service, Article, FAQPage, ContactPage — all generated from config, never invented |
| LocalBusiness schema | ⏸ off until address, phone and city are verified (prevents false data) |
| Open Graph and Twitter cards | ✔ per page, with a 1200×630 social image |
| Pagination / duplicate content | n/a — no paginated archives |
| Mobile-first, Core Web Vitals friendly | ✔ static HTML, 9.2 KB initial JS, no CLS by construction, images sized |
| Image SEO | ✔ descriptive filenames, `alt` on every image, AVIF/WebP with `srcset` |
| Internal linking | ✔ services ↔ insights ↔ process ↔ contact, breadcrumbs on every page |
| No keywords stuffing, no hidden text, no doorway pages | ✔ local pages are gated off until they can carry unique content |
| 404 returns 404 | ✔ branded page, correct status code |
| `thank-you` noindex | ✔ and excluded from the sitemap |

### Why this is not black-hat

- No cloaking, no doorway pages, no spun text, no link schemes, no paid links.
- No fake reviews, ratings or `aggregateRating` markup — Google penalises and the
  brief forbids invented claims.
- Content is written for readers: each service page explains scope, materials, checks
  and FAQs; each article answers a question a real client asks.
- Illustrative visuals are labelled as concept visuals, not presented as completed
  projects.

---

## 2. Keyword architecture

Each service page targets one commercial intent, supported by one article that answers
the question behind it. This avoids pages competing with each other.

| Service page | Primary intent | Supporting article |
| --- | --- | --- |
| `/services/interior-design-and-execution/` | interior design and execution | How to plan a home interior project |
| `/services/false-ceiling-and-electrical/` | false ceiling design | Gypsum vs POP false ceilings |
| `/services/tiles-and-flooring/` | tiles and flooring | Choosing flooring for a home |
| `/services/epoxy-flooring/` | epoxy flooring | What to check before selecting epoxy |
| `/services/aluminium-and-glass/` | aluminium and glass work | Glass partitions in offices |
| `/services/wooden-and-modular/` | modular kitchen and wardrobes | Modular kitchen planning / Wardrobe planning |
| `/services/wall-design-and-finishes/` | wall design and finishes | Lighting and ceiling design |
| `/services/commercial-projects/` | office and commercial interiors | Office fit-out with minimal disruption |
| `/services/residential-projects/` | home interiors | How to plan a home interior project |
| `/services/hvac-solutions/` | HVAC and air conditioning | Lighting and ceiling design |
| `/contact/` | enquiry | What a quotation should include |

### The deck's keyword cluster for each service page

The deck (section 2, pages 5–6) gives each service a cluster of phrases. They are stored
once in `src/data/keywords.json`, imported by `services.ts`, and checked by
`node scripts/check-keywords.mjs`, which fails the build if a page carries fewer than
three of its phrases, repeats one more than 18 times inside `<main>`, or turns an alt
attribute into a keyword list. This is the map to write against:

| Page | Cluster (deck pp5–6) |
| --- | --- |
| `/services/interior-design-and-execution/` | interior design, interior designers, interior design and execution, turnkey interior design, space planning, 3D interior design, residential interior design, commercial interior design |
| `/services/false-ceiling-and-electrical/` | false ceiling, gypsum ceiling, POP ceiling design, false ceiling contractor, ceiling lighting design, cove lighting, electrical layout, ceiling design and installation |
| `/services/tiles-and-flooring/` | flooring, tiles, tile installation, marble flooring, granite flooring, wooden flooring, floor renovation, premium floor tiles |
| `/services/epoxy-flooring/` | epoxy flooring, epoxy floor coating, metallic epoxy flooring, industrial epoxy flooring, decorative epoxy floor, resin flooring, epoxy flooring contractor |
| `/services/aluminium-and-glass/` | aluminium work, glass work, aluminium windows, aluminium doors, glass partitions, office glass partitions, aluminium glass façade, glazing contractor |
| `/services/wooden-and-modular/` | modular work, modular kitchen, modular kitchen design, wardrobe design, custom wardrobes, TV unit design, custom furniture, carpentry and joinery |
| `/services/wall-design-and-finishes/` | wall design, wall panels, fluted wall panels, decorative wall panels, texture paint, wallpaper installation, feature wall design, interior wall finishes |
| `/services/commercial-projects/` | commercial interior design, office interior design, retail interior design, showroom interior design, office fit out, commercial renovation, workspace design |
| `/services/residential-projects/` | residential interior design, home interior design, modern home interiors, apartment interior design, house renovation, living room design, bedroom interior design |
| `/services/hvac-solutions/` | HVAC solutions, air conditioning installation, HVAC design, ventilation system, ducting work, residential HVAC, commercial HVAC |

The clusters are targets for prose that a reader would still recognise as English — not
a list to paste. Current measurements (2026-12-13) are in `AUDIT.md` §1.

**Pattern:** commercial page converts, article earns the click and links to the service
page with a specific, honest anchor (“Tiles and flooring”, not “best interior designer
in Delhi”).

### Before you write anything new

1. Search the term yourself in Google India. Read the top three results.
2. Ask: does the page answer the question better, with more specific detail, than those
   three? If not, improve it rather than publishing another page.
3. One page per intent. Two pages on the same intent compete and both lose.

---

## 3. Measurement setup (needs your accounts)

| Step | Where | Why |
| --- | --- | --- |
| Verify the domain | Google Search Console → Domain property → DNS TXT record | Required for sitemaps and indexing data |
| Submit the sitemap | Search Console → Sitemaps → `https://archgridstudio.com/sitemap.xml` | Fast discovery of all 33 routes |
| Create a GA4 property | analytics.google.com | Only loads after a visitor accepts analytics cookies |
| Enable the GA4 tag | Ask for it to be wired behind `data-consent="granted"` | Consent Mode v2 defaults are already denied |
| Bing Webmaster Tools | bing.com/webmasters | Import from Search Console; free extra coverage |
| Google Business Profile | business.google.com | **Only if** you have a real, staffed, client-facing address |

Do not enable analytics until the consent flow is live on the domain — the banner and
Consent Mode wiring are already built, so this is a switch, not a rebuild.

---

## 4. Content plan — next twelve pieces

Order matters: each answer feeds the next. Aim for one every two to three weeks; ten
specific, useful articles beat forty thin ones.

1. **“What does an interior project cost in Delhi NCR, and why quotes differ”** — ranges,
   not prices; explain what drives the spread. High intent, high trust.
2. **“How long does a 3BHK interior take?”** — realistic sequencing, decision lead times.
3. **“Modular kitchen: acrylic vs laminate vs PU”** — finish comparison with maintenance
   realities.
4. **“False ceiling: what an AC and wiring plan must settle first”** — coordination
   detail that most competitors skip.
5. **“Epoxy vs tiles for a clinic or workshop”** — duty-based selection.
6. **“Aluminium window sections explained”** — thermal break, glazing, hardware.
7. **“Wardrobe internals: what to plan before shutters”**.
8. **“Site supervision checklist for interior work”** — a downloadable checklist earns
   links.
9. **“Renovation in an occupied home: how to sequence trades”**.
10. **“Lighting layers for Indian homes”**.
11. **“What a handover file should contain”**.
12. **“Choosing an interior contractor: 12 questions”** — commercial intent, high value.

Rules for every piece: 900–1,400 words, one clear question answered in the first
paragraph, at least one service link and two article links, no invented statistics, no
“best in India” claims, and a named human reviewer once one is confirmed
(`reviewer: { verified: true }` in `src/config/site.config.ts`).

---

## 5. Local SEO — gated, deliberately

The build contains a location module that stays **off** until you confirm:

- a real, staffed address and phone (`site.address`, `site.phone`, `site.city`);
- a service area list (`site.serviceAreas`) where each area can carry genuinely unique
  content.

Only then does LocalBusiness schema, a location section and any area page render. The
reason is simple: doorway pages (“Interior Design in [area]” × 30 with the same text)
are a spam policy violation and get sites demoted. When you have real project evidence
per area, enable it and write 300+ words of genuinely local detail each.

**Google Business Profile checklist** (once the address is confirmed): verified
address, service area, correct category (Interior designer), hours, 10+ photos, a
services list matching the ten service pages, and a review request process that asks
real clients for honest reviews. Never write reviews yourself.

---

## 6. Authority, without link schemes

Nothing here is bought or exchanged. What works:

- **Project documentation:** when a client permits it, publish a case study with scope,
  constraints, materials, photos and their own words. This is the single strongest
  asset for an interiors practice.
- **Supplier and partner pages:** many material suppliers and specialists list the
  studios they work with.
- **Local citations:** IndiaMART, Houzz, Behance, LinkedIn, JustDial — consistent name,
  address, phone (NAP) everywhere, matching the site exactly.
- **Useful tools:** a downloadable “interior project brief template” or “site handover
  checklist” earns links naturally.
- **Press:** real project features in design publications. Pitch with photographs.

Never: paid link networks, guest posts on irrelevant sites, comment spam, PBNs.

---

## 7. Monthly routine (30 minutes)

1. Search Console → **Pages**: any new “Not indexed” reason? Fix it.
2. Search Console → **Performance**: which queries are positions 5–20? Improve those
   pages first — they are the cheapest wins.
3. Check **Core Web Vitals** report; if a URL group turns amber, run
   `npm run audit` locally and compare with `AUDIT.md`.
4. Publish or refresh one article; add one internal link from an older page.
5. Check the admin for enquiries marked `failed` in `email_status`.
6. Re-run the deploy checklist items that touch SEO if anything changed:
   `npm run check-links`, `npm run check-headers`, `npm run smoke-test`.

---

## 8. What to ignore

- “Guaranteed #1 ranking” offers — nobody can guarantee it, and anyone who does is
  selling something risky.
- Buying reviews or followers.
- Bulk location pages.
- Keyword-stuffed titles, hidden text, AI-spun filler.
- Chasing a perfect Lighthouse 100 at the cost of content.
