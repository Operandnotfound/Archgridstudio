# CONTENT_TODO.md — what the owner must supply

Everything in this file is missing because supplying it would have meant inventing a
fact about the business. Each item has one home in the code and one visible effect when
filled.

**The production build deliberately fails until the first table is complete.** That is
the guard, not a bug: `npm run build:prod` prints the list of unresolved values and
stops, so a site that claims “call us” with no number can never reach the public.

---

## 1. Blocking — 18 values in `src/config/site.config.ts`

Open the file, replace each `__CONFIRM_*__` string with the real value, and set
`verified: true` on that object. Nothing else needs to change.

| Field | Placeholder | Where it appears once verified | Notes |
| --- | --- | --- | --- |
| `legalName` | `__CONFIRM_LEGAL_NAME__` | Footer legal line, Privacy, Terms, Disclaimer, `Organization` schema | Registered entity name exactly as on the GST certificate |
| `city` | `__CONFIRM_CITY__` | Contact page, footer, `LocalBusiness` schema, assistant answers | City only — no invented “studio in …” claims |
| `address` | `__CONFIRM_ADDRESS__` | Contact page, `LocalBusiness`, Google Business Profile consistency | Full postal address, or leave unverified if there is no client-facing office |
| `phone` | `__CONFIRM_PHONE__` | Header, contact page, footer, `tel:` links, schema | E.164 or local format; used verbatim in `tel:` |
| `whatsapp` | `__CONFIRM_WHATSAPP__` | Contact page, `wa.me` link | Digits only for the link; display value may include spacing |
| `email` | `__CONFIRM_EMAIL__` | Contact page, footer, `mailto:` | Must be the same mailbox as `MAIL_TO_COMPANY` in `private/.env` |
| `businessHours` | `__CONFIRM_BUSINESS_HOURS__` | Contact page, assistant's location answer | e.g. “Monday–Saturday, 10:00–19:00 IST” |
| `gstin` | `__CONFIRM_GSTIN__` | Footer legal block, quotations reference | Leave unverified if not registered; the row then hides |
| `cin` | `__CONFIRM_CIN__` | Footer legal block | Only for a registered company |
| `reviewer` | `__CONFIRM_REVIEWER__` | Article byline + `Article` schema author | A named person who actually reviewed the articles |
| `social.instagram` | `__CONFIRM_INSTAGRAM_URL__` | Footer social row | Full profile URL |
| `social.linkedin` | `__CONFIRM_LINKEDIN_URL__` | Footer social row | Company page URL |
| `social.pinterest` | `__CONFIRM_PINTEREST_URL__` | Footer social row | Optional |
| `social.behance` | `__CONFIRM_BEHANCE_URL__` | Footer social row | Optional |
| `social.houzz` | `__CONFIRM_HOUZZ_URL__` | Footer social row | Optional |
| `grievance.name` | `__CONFIRM_GRIEVANCE_OFFICER_NAME__` | Privacy Policy | Required by DPDP; a monitored channel |
| `grievance.email` | `__CONFIRM_GRIEVANCE_OFFICER_EMAIL__` | Privacy Policy | Must be read regularly |
| `grievance.phone` | `__CONFIRM_GRIEVANCE_OFFICER_PHONE__` | Privacy Policy | Optional if email is provided |

### Delivery model — 10 services

Each entry in `site.services[]` has `deliveryModel: '__CONFIRM__'` and
`verified: false`. Set the real position — `'direct'`, `'partner'` or `'mixed'` — and
`verified: true`, per service. Until then the service pages simply omit the delivery
line rather than claiming an in-house team the business may not have.

### Social links

Any social row you do not want can stay unverified — it hides rather than linking to a
dead profile. Do not point them at placeholder URLs.

---

## 2. Confirm, do not invent

| Item | Current state | What to confirm |
| --- | --- | --- |
| Canonical domain | `https://archgridstudio.com`, non-www | Confirm the domain and that no other variant must stay live |
| Brand name | `ARCHGRID STUDIO` (deck) | Confirm the exact trading style and capitalisation |
| Tagline | “Designing Spaces. Creating Experiences.” (deck) | Confirm it is still current |
| Service list | The ten services from the deck, all `offered: true` | Confirm all ten are actually sold; set `offered: false` for any that are not, and it disappears from nav, sitemap and schema |
| Cities served | None claimed | Add only if you genuinely serve them and can write unique local content |
| Years in business | Never claimed | Add only with a verifiable start date |

---

## 3. Images

The nine visuals are AI-generated concept renders, labelled “Illustrative concept
visual” in the caption and in the image credit. They must never be presented as
completed projects.

| Task | Why |
| --- | --- |
| Replace concept visuals with real project photography, when permissions exist | Real work is the strongest trust signal |
| Supply `alt` text corrections if any description does not match a replaced image | Accessibility and image search |
| Add written client permission for every photograph showing a client's space | Legal exposure if published without it |
| Keep the label on any remaining concept visual | Honesty requirement |

To replace one: drop the new master JPEG into `public/images/source/` using the same
name, run `npm run optimize-images`, and update `imageAlt` where it is used in
`src/content/insights/*.md` or `src/data/images.json`.

---

## 4. Real project case studies (portfolio)

`src/content/projects/` contains only `_template.md` (inert: `permissions: false`,
`verified: false`, and filtered out of every listing by id). `/projects/` shows a labelled
concept gallery instead. To publish real work:

1. Add `src/content/projects/<slug>.md` with `verified: true`, `permissions: true`,
   scope, location, materials and completion details.
2. Set `portfolio.realProjectsVerified: true` in `src/config/site.config.ts`.
3. The gallery heading changes from “Design Gallery: Concept Visuals” to the project
   gallery, and the entries appear in the sitemap.
4. Only publish with the client's written consent, and never with their full address.

---

## 5. Runtime configuration (not in the repository)

These live in `private/.env` on the host and are needed for the enquiry pipeline to
work end to end:

| Value | Consequence if missing |
| --- | --- |
| `DB_*` | `/healthz.php` returns 503; enquiries cannot be stored |
| `SMTP_*`, `MAIL_FROM`, `MAIL_TO_COMPANY` | Enquiries store, but both emails fail and queue for retry |
| `IP_HASH_SALT` | Rate limiting cannot be trusted; generate a long random value |
| `TURNSTILE_*` | Only if you decide to enable Cloudflare Turnstile |

Full instructions: `DEPLOYMENT.md` §4.

---

## 6. Copy that is drafted but needs a business decision

| Page / section | Decision needed |
| --- | --- |
| `/process/` step 8 “Handover and documentation” | The deck lists seven steps; the brief asks for eight. Step 8 was split out so handover is explicit — confirm you are happy to present eight |
| Home hero | Confirm the primary action should be “Discuss Your Project” (currently primary) with “Explore Our Work” secondary |
| Assistant answers | Read the 30 answers in `src/data/chatbot-kb.json` and correct anything that does not match how you actually work |
| Warranty wording | Currently “stated in writing in your quotation and handover documents” — confirm that is the real policy |
| Turnaround wording | Currently “a staged programme after the survey” — no durations published by design |
| Insight articles | Ten articles written from general practice knowledge; a named reviewer is required before the byline appears |
| Service introductions | Each service page carries a 500–800 word introduction. Read them for tone and for any claim you would not make; the deck's scope is unchanged, the explanatory detail is general guidance |
| Process grouping | The eight steps are presented as “Brief and design” (1–4) and “Build and hand over” (5–8). The deck lists seven steps; the eighth separates handover from documentation. Rename the groups if you prefer your own language |
| Chat handoff wording | The assistant's enquiry links carry a topic into the form, which ticks the matching service and seeds an editable first line. Check the sentences are ones you would write |

---

## 7. Post-launch content queue

The twelve next articles are prioritised in `SEO_PLAYBOOK.md` §4. Write them in that
order; each one should link to the service page it supports and to two related
articles.

---

## 8. Definition of done for this file

- [ ] All 18 values in §1 replaced and `verified: true`.
- [ ] All ten `deliveryModel` values set.
- [ ] `npm run build:prod` completes without printing any placeholder.
- [ ] `private/.env` filled and `/healthz.php` returns 200.
- [ ] Legal pages reviewed (`LEGAL_REVIEW.md`) and `policyVersion` bumped if changed.
- [ ] Social URLs either real or left unverified.
- [ ] Any remaining concept visual is still labelled “Illustrative concept visual”.
- [ ] `npm run verify` passes end to end, including the duplicate-paragraph check.
- [ ] Host-run suites recorded in `AUDIT.md` §2 (Lighthouse, Playwright, PHP, live HTTP).

---

## 9. What to review in this revision (v2)

The second pass implemented nine UX laws and restructured the parts of the site the owner
will actually touch. These are the things worth a look before sign-off — none of them
introduce a business fact, so none of them block the placeholder gate.

| Area | What changed | Where to look |
| --- | --- | --- |
| Services grouping | The ten services are now shown in three clusters — **Spaces**, **Finishes and joinery**, **Envelope and systems** | `/services/`, the Action Spiral labels on `/`, and the service picker on `/contact/` |
| Enquiry form | Three steps (About you / The project / Brief and timing) instead of one long page | `/contact/` — try it on a phone, and once with JavaScript disabled |
| Mobile enquiry bar | A thumb-zone “Discuss your project” bar appears after scrolling, on mobile only | `/about/` on a phone |
| Spiral progress | A ring plus “Station n of 10” so the sequence has a visible end | `/` |
| Thank-you page | A gold-leaf bloom marks the end of the journey | `/thank-you/` (submit a test enquiry, or visit it directly) |
| Image files | Renamed to `archgrid-studio-<subject>-concept-<width>.<ext>` so a downloaded file explains itself | `public/images/generated/` |
| Docs | `UX_LAWS.md`, `CONTENT_SOURCES.md`, `THIRD_PARTY.md` added; `AUDIT.md` and `SECURITY.md` retagged | Repository root |

If a cluster name does not match how you describe your own work, change the `name` in
`clusters` (`src/data/services.ts`) — every surface follows it automatically. Likewise, the
form's three step titles live in one place in `src/pages/contact.astro`.
