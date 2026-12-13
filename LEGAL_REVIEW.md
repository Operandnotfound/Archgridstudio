# LEGAL_REVIEW.md — review required before launch

> **This file is not legal advice, and the pages it refers to were written by an
> engineer, not a lawyer.** The policies below are a careful, standard-aligned draft
> based on the India Digital Personal Data Protection Act 2023, the Information
> Technology Act 2000 with the SPDI Rules 2011, and GDPR-style principles. They are
> written to be *reviewed and corrected*, not published on trust.

**Before the site goes live, a qualified Indian lawyer with data-protection experience
must review the four pages below against how the business actually operates.** Budget
one review pass; the structure is already in place, so the work is correction, not
rewriting.

---

## 1. What exists

| Page | Route | Version | Covers |
| --- | --- | --- | --- |
| Privacy Policy | `/privacy-policy/` | `1.0.0` | What is collected, why, lawful basis, retention, sharing, rights, grievance route, children, cross-border, security, changes |
| Terms of Use | `/terms-of-use/` | `1.0.0` | Site use, acceptable use, IP, no professional advice, no offer, liability limits, third-party links, governing law |
| Cookie Policy | `/cookie-policy/` | `1.0.0` | Essential vs optional cookies, named storage keys, consent mechanism, how to withdraw |
| Disclaimer | `/disclaimer/` | `1.0.0` | Illustrative visuals, no project/price/timeline guarantee, no professional relationship until a signed engagement |

`site.policyVersion` in `src/config/site.config.ts` is the single source of the version
number, and the consent banner displays it. The version is stored with every consent
record, so changing a policy means bumping that value — otherwise re-consent cannot be
proven.

---

## 2. Facts the policies depend on — confirm each

Every row below must be wrong-proof before launch. Several are still placeholders.

| # | Fact | Where it appears | Status |
| --- | --- | --- | --- |
| 1 | **Legal entity name** and registered address | Privacy, Terms, Disclaimer, footer | `__CONFIRM_LEGAL_NAME__`, `__CONFIRM_ADDRESS__` |
| 2 | **Grievance Officer** name, email, phone, postal address | Privacy (DPDP requires an accessible grievance route) | `__CONFIRM_GRIEVANCE_OFFICER_*__` |
| 3 | **Data retention period** and the business reason for it | Privacy | Drafted as 24 months; `RETENTION_MONTHS` in `.env` must match |
| 4 | **Chat log retention** | Privacy, Cookie Policy | Drafted as 90 days; `CHAT_RETENTION_DAYS` must match |
| 5 | **Processors used** — hosting (Hostinger), email (Hostinger SMTP), any analytics once enabled | Privacy §sharing | Must list every real processor with location |
| 6 | **Cross-border transfers** — where the host and mail provider store data | Privacy §international | Must be stated accurately |
| 7 | **Analytics decision** — enabled or not | Privacy, Cookie Policy, consent banner | Built as "off by default"; if enabled, the processor must be named |
| 8 | **IP handling** — hashed with a rotating salt, never stored raw | Privacy, Security | Implemented; confirm the wording matches practice |
| 9 | **Age threshold** — 18+ consent, no processing of children's data | Privacy §children | Drafted as 18; confirm the business position |
| 10 | **Jurisdiction and governing law** | Terms | Drafted as Delhi, India; confirm |
| 11 | **GDPR stance** — whether EU/UK visitors are actively targeted | Privacy | Drafted as principles-adopted rather than full GDPR representation |
| 12 | **Insurance / liability position** | Terms | Drafted conservatively; confirm with the entity's insurer |

---

## 3. Specific questions for the lawyer

1. **DPDP Act 2023:** Does the consent flow (unchecked box, version + timestamp,
   withdrawable from the footer, purpose stated) meet the notice and consent
   requirements? Is a separate "consent manager" needed for this scale?
2. **Grievance Officer:** What details and response window must be published, and does
   the current placeholder block satisfy the DPDP and SPDI expectations once filled?
3. **Retention:** Is 24 months for enquiries defensible for an interiors business with
   long sales cycles, or should there be a documented justification (e.g. warranty
   period) rather than a flat period?
4. **Cookies:** Is the split between "essential" and "optional" correct for our actual
   storage keys (`archgrid:consent`, `archgrid:reduce-effects`, `archgrid:chat-open`,
   `archgrid_admin`)? Is `archgrid:reduce-effects` truly functional-essential?
5. **Illustrative visuals:** Is the on-image and caption labelling ("Illustrative
   concept visual") sufficient to prevent a misleading-advertising or consumer-law
   issue, given these are AI-generated images and not client projects?
6. **Testimonials and case studies:** What permissions are needed before publishing a
   client's project, photographs and quotation? Should we use a written consent form?
7. **Pricing language:** The site deliberately publishes no prices and no timelines. Is
   the current wording ("a quotation is prepared after the brief and site visit")
   sufficient to avoid an invitation-to-treat problem?
8. **Terms of Use:** Are the limitation-of-liability and IP clauses enforceable for the
   entity type, and is the arbitration/forum clause appropriate?
9. **Accessibility:** Does an accessibility statement need to be published separately,
   or is the commitment in the footer sufficient?
10. **Email marketing:** If a newsletter is added later, what consent record is needed
    under DPDP and the SPDI Rules?

---

## 4. Implementation notes for whoever edits the pages

- Policy text lives in the `.astro` pages under `src/pages/`. Edit content, not
  structure: headings and list markup carry the styling.
- After **any** substantive change: bump `site.policyVersion`, update the effective
  date shown at the top of the page, and re-run `npm run build:prod`.
- Do not add a claim the site cannot support (“ISO certified”, “award-winning”,
  “government approved”). `scripts/check-placeholders.mjs` blocks a list of such
  phrases, but it is a backstop, not a guarantee.
- If a processor is added (analytics, CRM, chat vendor, payment), the Privacy Policy
  **and** the Cookie Policy both need the change, plus the consent banner if a new
  cookie appears.
- The grievance contact must be a monitored channel. Publishing an address nobody
  reads is worse than publishing none.

---

## 5. Sign-off record

Complete this before launch; keep it with the business records.

| Item | Reviewer | Date | Notes / changes required |
| --- | --- | --- | --- |
| Privacy Policy | | | |
| Terms of Use | | | |
| Cookie Policy | | | |
| Disclaimer | | | |
| Consent flow and banner wording | | | |
| Grievance Officer details confirmed | | | |
| `policyVersion` updated after review | | | |

**Launch gate:** the site must not be announced publicly until every row above has a
reviewer and a date, and the placeholder facts in §2 are resolved.
