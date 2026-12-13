# CONTENT_SOURCES.md — where every page's words come from

Two classifications are used throughout:

- **Deck-derived** — the fact, service, sequence, value or phrase exists in
  `ARCHGRID_STUDIO_Company_Profile_SEO_Strategy.pdf` (28 pages). Wording may be
  expanded, never contradicted.
- **General guidance** — conservative industry knowledge added to make a page useful
  (how gypsum differs from POP, what to check before an epoxy pour). It is generic, it
  is not presented as ARCHGRID STUDIO's own performance, and no standards numbers,
  costs, thicknesses, curing times or statistics are asserted.

Nothing on the site is a third category. There are no invented company facts, no
testimonials, no awards, no project claims.

---

## 1. Page-by-page source map

| Page | Deck pages | Deck-derived content | General guidance added |
| --- | --- | --- | --- |
| `/` | 1, 3, 4, 5–6, 7–8, 9, 13 | Brand line, strapline, promise, mission/vision/values, the ten services and their one-line descriptions, eight-step sequence summary, portfolio categories, CTAs “Discuss Your Project” / “Explore Our Work” | None — the home page states positioning only; specifics live on the service pages |
| `/about/` | 1, 3, 4, 7, 11 | Who the studio is, mission, vision, five values, brand voice, six service principles, delivery sequence | Why a coordinated engagement reduces rework (reasoning about process, not a performance claim) |
| `/services/` | 5–6, 7, 11 | All ten services, their scope summaries, the six principles, delivery-model neutrality | How services interact on one project (ceiling ↔ HVAC ↔ lighting ↔ furniture) |
| `/services/interior-design-and-execution/` | 5, 7–8, 11 | Service description, scope, process, documentation list | Survey sequencing, drawn-vs-built checks, sample approval workflow |
| `/services/false-ceiling-and-electrical/` | 5, 7, 11, 21–22 (image guide) | Service description, electrical coordination, Hephaestus motif note, ceiling image | Gypsum vs POP behaviour, cove and driver access, service voids, access panel logic |
| `/services/tiles-and-flooring/` | 5, 7, 11, 21–22 | Service description, material selection principle, stone-flooring image | Substrate flatness and moisture, movement joints, adhesive matching, maintenance realities |
| `/services/epoxy-flooring/` | 5, 7, 11, 21–22 | Service description, epoxy image | Slab preparation, moisture testing, slip and chemical duty selection, cure windows (qualitative only) |
| `/services/aluminium-and-glass/` | 5, 7, 11, 21–22 | Service description, glass-partition image | Frame/section choice, glazing build-up, acoustic limits of glass, hardware and sealing |
| `/services/wooden-and-modular/` | 5, 7, 11, 21–22 | Service description, modular-kitchen and fluted-wall images, Athena's owl motif | Carcass and shutter substrates, hardware ratings, kitchen work sequence, wardrobe internals |
| `/services/wall-design-and-finishes/` | 5, 7, 11, 21–22 | Service description, fluted feature wall image | Paint vs texture vs veneer behaviour, substrate preparation, sheen and lighting interaction |
| `/services/commercial-projects/` | 5, 6, 7, 9, 11, 21 | Service description, commercial portfolio category, office-interior image | Phasing around a live business, decanting, out-of-hours working, acoustics |
| `/services/residential-projects/` | 5, 6, 7, 9, 11, 23 | Service description, residential category, residential-exterior image | Storage planning by category, renovation risks in occupied homes |
| `/services/hvac-solutions/` | 5, 6, 7, 11 | Service description (offered only if confirmed), cooling/ventilation scope | Load basics, duct routing vs ceiling depth, fresh air, maintenance access |
| `/projects/` | 9, 19–23 | Portfolio categories and case-study template; the nine images and their captions | The explicit “Illustrative concept visual” labelling rule and why it exists |
| `/process/` | 7–8 | Eight delivery steps, documentation list, client-approval gates | What each deliverable is used for on site |
| `/insights/` (index) | 10 | The ten article titles and their keyword themes | — |
| Each article | 10 (+ 5–6 for service links) | Topic and keyword theme; service cross-links | The article body: written from general practice knowledge, conservative and non-numeric |
| `/contact/` | 12 | Enquiry fields, contact CTA wording, preferred-contact-method logic | The three-step grouping (a UX decision, not new company content) |
| `/privacy-policy/` | 16 (SEO/legal intent), 24 (data collected) | Data actually collected by the form, consent basis | DPDP/IT Act structure — flagged for legal review in `LEGAL_REVIEW.md` |
| `/terms-of-use/`, `/cookie-policy/`, `/disclaimer/` | 24 | Contact and data points, illustrative-image disclaimer | Standard legal scaffolding — drafts, flagged for review |
| `/thank-you/` | 12 | “What happens next” limited to verified process facts | — |
| `/404/` | 13 (navigation) | Navigation and brand voice | — |

## 2. Where the deck's own wording is reused verbatim

| Phrase | Location |
| --- | --- |
| “Designing Spaces. Creating Experiences.” | Header sub-line, footer sign-off, home H1 |
| “Architecture · Interior Design · Execution” | Home eyebrow, footer |
| “Discuss Your Project” / “Explore Our Work” | Hero and closing CTAs |
| “Thoughtful design, functional planning and careful execution” | Home promise, About, service pages |
| Contact CTA (“Tell us about your space…”) | Contact page introduction |
| The five values | About page, verbatim in meaning and order |
| The ten service names and one-line descriptions | Services hub, nav, form options, chatbot KB |

## 3. What is deliberately absent

These are marked unverified in the deck and are therefore absent from every page until
the owner confirms them in `src/config/site.config.ts`:

legal/trading name · city · address · phone · WhatsApp · email · business hours · years
in business · team members · qualifications · professional registrations ·
certifications · insurance · awards · testimonials · ratings · completed projects ·
client names · prices · timelines · warranty terms · in-house vs partner delivery.

## 3a. Service introductions (500–800 words each)

The deck's service paragraphs are 80–120 words. The brief requires a unique 500–800 word
introduction per service page, so each page carries six to eight paragraphs of **general
guidance** around the deck's scope: what the trade actually involves, what goes wrong,
and which decisions belong on a drawing rather than on site. Every added paragraph obeys
§4 below. Verified lengths (rendered, 2026-12-13): aluminium 510, residential 512,
wooden 520, false ceiling 531, tiles 534, interior 554, epoxy 552, HVAC 552, commercial
556, wall 576.

The deck's keyword clusters (pages 5–6) are stored in `src/data/keywords.json` and used
two ways: as editorial targets checked by `scripts/check-keywords.mjs`, and as the
mapping in `SEO_PLAYBOOK.md` §3. They are never printed as a keyword list on a page.

## 4. Expansion rules applied to every added passage

1. Describes *how a decision is made*, not how well the studio has performed.
2. No numbers that would need a source: no costs, thicknesses, curing times, service
   lives, load figures, percentages or dates.
3. No standard numbers or clause references; where a standard would matter, the text
   says “confirm with the specialist for your project”.
4. No superlatives that cannot be evidenced (“leading”, “best”, “award-winning”).
5. Every claim is either about the deck's own service scope or about how interiors
   behave in general.
