# CONTENT & INFORMATION ARCHITECTURE INVENTORY

Derived from `ARCHGRID_STUDIO_Company_Profile_SEO_Strategy.pdf` (28 pages, read in full).
This is the map every page is built from. `[U]` = depends on unverified data and is hidden
until the matching `src/config/site.config.ts` flag is `verified: true`.

## 1. Page inventory

| # | Route | Template | Primary keyword (deck §7) | Images | Key sections |
|---|-------|----------|---------------------------|--------|--------------|
| 1 | `/` | Home | interior designers / interior design and execution | living-room (hero), ceiling-lighting, modular-kitchen | Hero + Dust Hologram, promise, Action Spiral (10 stations), services grid, process teaser, gallery teaser, Zero-G, testimonials [U], insights teaser, CTA |
| 2 | `/about/` | About | architecture and interior design studio | office-interior | Daedalus framing, mission/vision/values (deck §1), approach, delivery model [U], team [U], CTA |
| 3 | `/services/` | Hub | interior design services | living-room | Intro, 10 service cards, process, FAQ, CTA |
| 4 | `/services/interior-design-and-execution/` | Service | interior design and execution | living-room | 500–800w intro, scope, process, spec checks, FAQs, related |
| 5 | `/services/false-ceiling-and-electrical/` | Service | false ceiling design | ceiling-lighting | Hephaestus motif, Helios sun-disc |
| 6 | `/services/tiles-and-flooring/` | Service | tile and stone flooring | stone-flooring | — |
| 7 | `/services/epoxy-flooring/` | Service | epoxy flooring | epoxy-flooring | — |
| 8 | `/services/aluminium-and-glass/` | Service | aluminium and glass work | glass-partition | — |
| 9 | `/services/wooden-and-modular/` | Service | modular kitchen / wardrobes | modular-kitchen, fluted-feature-wall | Athena's owl motif |
| 10 | `/services/wall-design-and-finishes/` | Service | wall design and finishes | fluted-feature-wall | — |
| 11 | `/services/commercial-projects/` | Service | commercial interior design | office-interior | — |
| 12 | `/services/residential-projects/` | Service | residential interior design | residential-exterior | — |
| 13 | `/services/hvac-solutions/` | Service | hvac solutions | ceiling-lighting | Omitted entirely if `offered:false` |
| 14 | `/projects/` | Gallery | interior design portfolio | all 9 | "Design Gallery: Concept Visuals", Infinite Gallery, lightbox |
| 15 | `/process/` | Process | interior design process | office-interior | 8 steps with Ariadne's thread, documentation list (deck §3), Zero-G |
| 16 | `/insights/` | Index | interior design advice | fluted-feature-wall | 10 article cards |
| 17–26 | `/insights/<slug>/` | Article | per deck §10 | varies | 900–1,400 words, drop cap, reviewed-by [U] |
| 27 | `/contact/` | Contact | interior designer contact | living-room | Enquiry form (deck §12), contact channels [U], Dust Hologram |
| 28 | `/privacy-policy/` | Legal | — | — | DPDP Act 2023 aligned |
| 29 | `/terms-of-use/` | Legal | — | — | — |
| 30 | `/cookie-policy/` | Legal | — | — | Cookie table |
| 31 | `/disclaimer/` | Legal | — | — | — |
| 32 | `/thank-you/` | Utility | — | — | noindex, conversion event on consent |
| 33 | `/404/` | Error | — | — | Helpful links |
| 34 | `/admin/` | PHP (not Astro) | — | — | noindex, login-gated |

## 2. Service content model (per page)
Each service object in `src/data/services.ts`:
- `title`, `h1`, `metaDescription`, `summary` (one line for spiral/cards)
- `intro` — 3–5 paragraphs, unique (500–800 words total page body)
- `scope[]` — 5–8 items
- `process[]` — 4–6 steps specific to the trade
- `specChecks[]` — 5–7 "what we check before specifying" items
- `faqs[]` — 6–8 unique Q&A
- `relatedServices[]`, `relatedArticles[]`
- `image`, `imageAlt`, `ornament` (mythic motif key)

## 3. Article inventory (deck §10, exact titles)
1. How to plan a home interior project from brief to handover
2. Modular kitchen planning: layout, storage and finish decisions
3. Gypsum vs POP false ceilings: what should a client consider?
4. Choosing flooring for a home: tile, stone, wood and maintenance
5. What to check before selecting an epoxy flooring system
6. Glass partitions in offices: privacy, light and layout
7. Wardrobe planning: internal storage, shutters and hardware
8. How lighting and ceiling design work together
9. Planning an office fit-out with minimal operational disruption
10. What should an interior design quotation include?

Each: 900–1,400 words, H1 + H2 structure, drop cap, one internal link to service + one to contact,
"Illustrative concept visual" where images appear, hidden reviewer line [U].

## 4. Enquiry fields (deck §12) → DB mapping
| Field | name | DB column | Type |
|---|---|---|---|
| Name | name | name | varchar(120) |
| Preferred contact method | contact_method | contact_method | enum(email,phone,whatsapp) |
| Email | email | email | varchar(255) |
| Phone | phone | phone | varchar(40) |
| Project type (residential/commercial/renovation/specialist) | project_type | project_type | enum |
| Project location | location | location | varchar(160) |
| Approx area | area | area | varchar(60) |
| Services required (multi) | services[] | services (JSON) | json |
| Short brief | brief | brief | text |
| Indicative budget (optional) | budget_range | budget_range | varchar(60) |
| Expected start window | start_window | start_window | varchar(60) |
| Preferred callback time | callback_time | callback_time | varchar(60) |
| Consent (mandatory, unticked) | consent | → consents table | bool |
| Source page | source_page | source_page | varchar(160) |
| Honeypot | website | — (rejected if filled) | — |
| Form start time | form_time | — (min-fill-time check) | — |

## 5. Mythic / ornament map
- Daedalus → About hero, drafting-plane motif
- Ariadne's thread → Process timeline (single gold line, 8 nodes)
- Athena's owl → Wood & Modular service page
- Hephaestus → False Ceiling service page
- Helios sun-disc → lighting content / False Ceiling hero
- Greek-key divider → between major sections
- Laurel wreath → grows on scroll at section ends
- Drop caps → article openings
- Botanical plates (monstera/fig/olive/laurel/fern) → section ornaments + 3D billboards

## 6. Image → page mapping (deck §11 captions)
| File | Used on | Caption/label |
|---|---|---|
| living-room.jpg | Home hero, Interior Design service, Contact | Illustrative concept visual — living space |
| office-interior.jpg | Commercial service, About, Process | Illustrative concept visual — contemporary office |
| ceiling-lighting.jpg | False Ceiling service, HVAC | Illustrative concept visual — ceiling and lighting detail |
| modular-kitchen.jpg | Wood & Modular, Home spiral | Illustrative concept visual — modular kitchen |
| fluted-feature-wall.jpg | Wall Design, Insights index | Illustrative concept visual — fluted feature wall |
| glass-partition.jpg | Aluminium & Glass service | Illustrative concept visual — glass office façade |
| stone-flooring.jpg | Tiles & Flooring service | Illustrative concept visual — stone flooring |
| epoxy-flooring.jpg | Epoxy service | Illustrative concept visual — epoxy floor |
| residential-exterior.jpg | Residential service | Illustrative concept visual — residence at dusk |

## 7. Internal link graph (hub and spoke)
- Home → all 10 services, Projects, Process, Insights, Contact
- Service hub → each service, Process, Insights, Contact
- Each service → 2 related services, 2 related articles, Contact
- Each article → its service, Contact, 2 related articles
- Projects → each service it depicts, Contact
- Process → services hub, Contact
- Footer → About, Services, Projects, Process, Insights, Contact, all legal pages

## 8. Unverified content (never rendered until configured)
Legal name, city, address, phone, WhatsApp, email, hours, GSTIN/CIN, social URLs,
service areas, delivery model per service, team, qualifications, certifications,
awards, testimonials, real projects, reviewer, grievance officer.
