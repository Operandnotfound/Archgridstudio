#!/usr/bin/env node
/**
 * Builds src/data/chatbot-kb.json from vetted strings.
 * Every answer is authored here and reviewed in tests: the chatbot never
 * generates text, it only retrieves these strings.
 *
 * Run: npm run generate-kb
 */
import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');

const S = (slug, title) => ({ label: title, href: `/services/${slug}/` });
const A = (slug, title) => ({ label: title, href: `/insights/${slug}/` });

/** @type {Array<{id:string, triggers:string[], answer:string, chips?:Array<{label:string,intent:string}>|string[], links?:Array<{label:string,href:string}>, configDriven?:boolean, topic?:string}>} */
const intents = [
  {
    id: 'greeting',
    topic: 'greeting',
    triggers: ['hello', 'hi', 'hey', 'good morning', 'good afternoon', 'good evening', 'namaste', 'hi there', 'hello there', 'greetings'],
    answer:
      'Hello, and welcome to ARCHGRID STUDIO. I can explain our services, the delivery process, how quotations work, or help you start an enquiry. What would you like to know?',
    chips: ['What services do you offer?', 'How does the process work?', 'How do I start?'],
  },
  {
    id: 'about',
    topic: 'about',
    triggers: ['who are you', 'about you', 'about the studio', 'what is archgrid', 'tell me about archgrid', 'about archgrid studio', 'who is archgrid', 'what do you do', 'tell me about the company', 'who runs the studio'],
    answer:
      'ARCHGRID STUDIO is an architecture, interior design and coordinated execution practice. Our promise is thoughtful design, functional planning and careful execution. We work across residential and commercial interiors, from the first brief through to handover.',
    chips: ['What services do you offer?', 'How does the process work?', 'Show me the design gallery'],
    links: [{ label: 'About the studio', href: '/about/' }],
  },
  {
    id: 'services-overview',
    topic: 'services',
    triggers: ['what services', 'services do you offer', 'what do you offer', 'list of services', 'service list', 'what can you design', 'what kind of work', 'what work do you do', 'service offerings'],
    answer:
      'We offer ten coordinated services: interior design and execution, false ceiling and electrical work, tiles and flooring, epoxy flooring, aluminium and glass work, wooden and modular work, wall design and finishes, commercial projects, residential projects, and HVAC solutions. Each has its own page with scope, materials and FAQs.',
    chips: ['Interior design and execution', 'Modular kitchen and wardrobes', 'False ceiling work'],
    links: [{ label: 'All services', href: '/services/' }],
  },
  {
    id: 'svc-interior',
    topic: 'service',
    triggers: ['interior design', 'interior design and execution', 'full interior', 'complete interior', 'turnkey interior', 'design and build interior', 'interior work', 'home interior design', 'whole flat interior', 'flat designed', 'complete home interior'],
    answer:
      'Interior design and execution is our core coordinated service: measured survey and brief, space planning, concept and material direction, working drawings, an itemised quotation, then staged site coordination through to a handover walk-through. The point of doing it as one engagement is that the drawings, materials and trades all answer to the same brief.',
    chips: ['How does the process work?', 'What does a quotation include?', 'Start an enquiry'],
    links: [S('interior-design-and-execution', 'Interior design and execution')],
  },
  {
    id: 'svc-ceiling',
    topic: 'service',
    triggers: ['false ceiling', 'ceiling work', 'gypsum ceiling', 'pop ceiling', 'ceiling design', 'electrical work', 'ceiling and electrical', 'cove lighting', 'ceiling lighting', 'ceiling for living room', 'false ceiling design'],
    answer:
      'For false ceilings we map what has to be hidden and reached first — AC routes, wiring, beams, drain falls — then design the ceiling within that depth. Gypsum, POP, grid and hybrid systems are specified with the right board, frame and access panels, and the electrical layout is drawn at the same time so switch positions work with the furniture.',
    chips: ['Gypsum or POP?', 'How much height will I lose?', 'Start an enquiry'],
    links: [S('false-ceiling-and-electrical', 'False ceiling and electrical'), A('gypsum-vs-pop-false-ceilings-what-should-a-client-consider', 'Gypsum vs POP')],
  },
  {
    id: 'svc-tiles',
    topic: 'service',
    triggers: ['tiles', 'flooring', 'tile work', 'marble flooring', 'stone flooring', 'wooden flooring', 'floor tiles', 'vitrified tiles', 'floor finish'],
    answer:
      'Tiles and flooring are specified for wear, grip and maintenance as much as appearance. We check the substrate for flatness and moisture, set out the layout so cuts fall where they are least visible, and match the adhesive and movement joints to the tile format. Stone, porcelain, engineered timber and hybrid floors are all options, with the maintenance obligation explained before ordering.',
    chips: ['Marble or porcelain?', 'Is wooden flooring OK in a humid climate?', 'Start an enquiry'],
    links: [S('tiles-and-flooring', 'Tiles and flooring'), A('choosing-flooring-for-a-home-tile-stone-wood-and-maintenance', 'Choosing flooring')],
  },
  {
    id: 'svc-epoxy',
    topic: 'service',
    triggers: ['epoxy', 'epoxy flooring system', 'resin floor', 'seamless resin floor', 'seamless floor', 'metallic epoxy', 'industrial epoxy', 'epoxy floor', 'resin flooring', 'epoxy coating'],
    answer:
      'Epoxy flooring is a seamless resin system, common in commercial kitchens, clinics, workshops and showrooms. Most of the outcome depends on the slab: moisture testing, mechanical preparation and crack repair come before any resin. System thickness, slip rating and chemical resistance are chosen from the duty of the space.',
    chips: ['Can it be used at home?', 'How long before we can walk on it?', 'Start an enquiry'],
    links: [S('epoxy-flooring', 'Epoxy flooring'), A('what-to-check-before-selecting-an-epoxy-flooring-system', 'What to check before choosing epoxy')],
  },
  {
    id: 'svc-aluminium',
    topic: 'service',
    triggers: ['aluminium', 'glass work', 'glass partition', 'partition', 'windows', 'glass door', 'shower cubicle', 'aluminium and glass', 'glazed partition'],
    answer:
      'Aluminium and glass work covers partitions, windows, doors and balustrades. The key decisions are the acoustic build-up, safety glazing in doors and full-height panels, manifestation, and hardware rated for the leaf weight. A partition only performs acoustically when the glass, frame, seals and door hardware are specified as one system.',
    chips: ['Can glass block sound?', 'How do we get privacy?', 'Start an enquiry'],
    links: [S('aluminium-and-glass', 'Aluminium and glass'), A('glass-partitions-in-offices-privacy-light-and-layout', 'Glass partitions in offices')],
  },
  {
    id: 'svc-wood',
    topic: 'service',
    triggers: ['modular kitchen', 'wardrobe', 'wooden work', 'carpentry', 'joinery', 'modular', 'kitchen design', 'tv unit', 'cabinet', 'woodwork'],
    answer:
      'Wooden and modular work is designed from the inside out: internal storage is planned before shutter finishes, and in a kitchen the store–wash–prepare–cook–serve sequence drives the cabinetry. Carcass material, shutter substrate and hardware are named explicitly in the quotation, because "commercial ply" can mean almost anything.',
    chips: ['Plywood or MDF?', 'How deep should a wardrobe be?', 'Start an enquiry'],
    links: [S('wooden-and-modular', 'Wooden and modular work'), A('modular-kitchen-planning-layout-storage-and-finish-decisions', 'Modular kitchen planning')],
  },
  {
    id: 'svc-wall',
    topic: 'service',
    triggers: ['wall design', 'wall finish', 'texture paint', 'wallpaper', 'feature wall', 'panelling', 'wall panelling', 'polished plaster', 'wall treatment'],
    answer:
      'Wall design and finishes are matched to the room: scrub-resistant paint for hallways, fluted panelling where depth and rhythm help, textured plaster where a continuous surface is wanted. We review samples in the actual light of the room, and we are explicit about how easily each finish can be repaired later.',
    chips: ['Easiest finish to maintain?', 'Is panelling good for a small room?', 'Start an enquiry'],
    links: [S('wall-design-and-finishes', 'Wall design and finishes')],
  },
  {
    id: 'svc-commercial',
    topic: 'service',
    triggers: ['commercial', 'office interior', 'office fit out', 'retail interior', 'commercial project', 'workplace design', 'shop interior', 'restaurant interior', 'office design'],
    answer:
      'Commercial projects start from the operational brief — headcount, meeting culture, privacy, deliveries, opening hours and landlord constraints — and are tested as layouts before any finish is chosen. Acoustics, services capacity and phasing around trading hours are part of the design, not adjustments made later.',
    chips: ['Can you work while we stay open?', 'How is it priced?', 'Start an enquiry'],
    links: [S('commercial-projects', 'Commercial projects'), A('planning-an-office-fit-out-with-minimal-operational-disruption', 'Office fit-out planning')],
  },
  {
    id: 'svc-residential',
    topic: 'service',
    triggers: ['residential', 'home interior', 'apartment interior', 'villa interior', 'house design', 'home renovation', 'flat interior', 'residential project', 'home design'],
    answer:
      'Residential work begins with the household, not a style: who lives there, how mornings and evenings actually run, what is stored and where. Storage is planned by category — entry, utility, seasonal, everyday — and renovations are surveyed honestly for the condition of existing services before anything is promised.',
    chips: ['Can we live in the house during work?', 'How much storage do we need?', 'Start an enquiry'],
    links: [S('residential-projects', 'Residential projects'), A('how-to-plan-a-home-interior-project-from-brief-to-handover', 'Planning a home interior')],
  },
  {
    id: 'svc-hvac',
    topic: 'service',
    triggers: ['hvac', 'air conditioning', 'ac installation', 'ac design', 'ventilation', 'cooling', 'ducted ac', 'cassette ac', 'air conditioning design', 'hvac for office', 'air conditioning for the office', 'ventilation for kitchen', 'kitchen extract'],
    answer:
      'HVAC planning covers cooling load, equipment type, duct and diffuser routes, fresh air and maintenance access, coordinated with the ceiling rather than added after it. Where HVAC is part of your project, your quotation states how it will be delivered — directly or with specialist partners — before work begins.',
    chips: ['Cassette or ducted?', 'Can we avoid lowering the ceiling?', 'Start an enquiry'],
    links: [S('hvac-solutions', 'HVAC solutions'), A('how-lighting-and-ceiling-design-work-together', 'Lighting and ceiling design')],
  },
  {
    id: 'process',
    topic: 'process',
    triggers: ['process', 'how does it work', 'how do you work', 'steps', 'what happens next', 'delivery process', 'how it works', 'stages', 'timeline of work'],
    answer:
      'There are eight delivery steps: consultation and brief, site visit and assessment, concept and planning, design development and visualisation, quotation and approvals, execution and coordination, inspection and snag closure, then handover with documentation. Each step ends with something written that you approve before the next begins.',
    chips: ['What documentation do I get?', 'What can I expect at handover?', 'Start an enquiry'],
    links: [{ label: 'Full process', href: '/process/' }],
  },
  {
    id: 'quotation',
    topic: 'quotation',
    triggers: ['quotation', 'quote', 'estimate', 'what does a quotation include', 'quotation include', 'itemised quotation', 'how is the quote prepared', 'scope of quotation', 'i want a quotation', 'how do estimates work', 'get a quote'],
    answer:
      'A quotation is itemised after the brief and site visit: it lists the scope, quantities, materials, exclusions and any provisional sums, plus how changes will be priced. We do not publish per-square-foot figures, because they mislead across such different briefs. Ask for the exclusions list as carefully as the totals.',
    chips: ['What about changes later?', 'How do I get a quotation?', 'Start an enquiry'],
    links: [{ label: 'Read: what a quotation should include', href: A('what-should-an-interior-design-quotation-include', 'x').href }],
  },
  {
    id: 'documentation',
    topic: 'process',
    triggers: ['documentation', 'drawings', 'what documents', 'handover documents', 'documents do i get', 'as built', 'documentation list', 'what do I receive', 'what documents at handover'],
    answer:
      'Documentation typically includes the written brief and scope, survey notes and photos, approved drawings and 3D views, the finish schedule, the itemised quotation with exclusions and change-order process, the programme and progress updates, and at handover the warranties, maintenance notes and a handover checklist.',
    chips: ['What happens at handover?', 'How does the quotation work?', 'Start an enquiry'],
    links: [{ label: 'Process and documentation', href: '/process/' }],
  },
  {
    id: 'portfolio',
    topic: 'portfolio',
    triggers: ['portfolio', 'projects', 'gallery', 'past work', 'completed projects', 'case studies', 'examples', 'your work', 'design gallery'],
    answer:
      'Our Design Gallery currently shows concept visuals, each clearly labelled as an illustrative concept visual rather than a completed client project. When verified project case studies with permissions are published, they will appear in the same gallery with scope, materials and completion details.',
    chips: ['Show me the services', 'How do I start?', 'Tell me about the studio'],
    links: [{ label: 'Design Gallery: Concept Visuals', href: '/projects/' }],
  },
  {
    id: 'how-to-start',
    topic: 'enquiry',
    triggers: ['how do i start', 'get started', 'begin a project', 'i want to begin', 'enquire', 'enquiry', 'contact form', 'get in touch', 'book a consultation', 'reach out', 'talk to someone', 'request a quote'],
    answer:
      'Start with the enquiry form. It asks for your name and preferred contact method, project type, location and approximate area, the services you need, a short brief, and optionally a budget range, start window and callback time. The team reads every enquiry and replies using the method you choose.',
    chips: ['What does the form ask for?', 'Talk to the team', 'How does the process work?'],
    links: [{ label: 'Start an enquiry', href: '/contact/' }],
  },
  {
    id: 'contact',
    topic: 'contact',
    configDriven: true,
    triggers: ['contact', 'phone', 'email', 'whatsapp', 'phone number', 'email address', 'call you', 'contact details', 'how to reach you'],
    answer: '',
    chips: ['Start an enquiry', 'What are your hours?', 'Where are you based?'],
    links: [{ label: 'Contact page', href: '/contact/' }],
  },
  {
    id: 'hours-location',
    topic: 'contact',
    configDriven: true,
    triggers: ['hours', 'opening hours', 'business hours', 'where are you', 'location', 'address', 'office', 'city', 'service area', 'which areas do you serve', 'based in'],
    answer: '',
    chips: ['Contact details', 'Start an enquiry', 'What services do you offer?'],
    links: [{ label: 'Contact page', href: '/contact/' }],
  },
  {
    id: 'pricing',
    topic: 'pricing',
    triggers: ['price', 'pricing', 'cost', 'how much', 'budget', 'rate', 'charges', 'fees', 'per square foot', 'expensive'],
    answer:
      'We do not quote prices in chat, because a meaningful figure depends on the brief, site conditions and specifications. What we can do is explain how pricing is built: an itemised quotation after the brief and site visit, with quantities, materials, exclusions and a change-order route. Send an enquiry and the team will prepare that for your project.',
    chips: ['What does a quotation include?', 'Start an enquiry', 'How does the process work?'],
    links: [{ label: 'Start an enquiry', href: '/contact/' }, { label: 'What a quotation should include', href: '/insights/what-should-an-interior-design-quotation-include/' }],
  },
  {
    id: 'timelines',
    topic: 'timelines',
    triggers: ['how long', 'timeline', 'what is the timeline', 'duration', 'when can you start', 'how many weeks', 'how many months', 'schedule', 'programme', 'time taken'],
    answer:
      'Duration depends on area, the number of trades and how quickly decisions are approved, so we give a staged programme after the survey rather than a single figure that would be wrong for most projects. The programme is revised once the scope is quoted and is tracked with written progress updates.',
    chips: ['How does the process work?', 'Start an enquiry', 'What documentation do I get?'],
    links: [{ label: 'Process', href: '/process/' }],
  },
  {
    id: 'warranty',
    topic: 'warranty',
    triggers: ['warranty', 'aftercare', 'guarantee', 'maintenance', 'after handover', 'service after', 'support after', 'defects'],
    answer:
      'Warranty and aftercare terms depend on the products and scopes involved, so they are stated in writing in your quotation and handover documents rather than summarised in chat. Handover also includes care notes for the finishes used, so everything is maintained correctly from the first day.',
    chips: ['What happens at handover?', 'Talk to the team', 'Start an enquiry'],
    links: [{ label: 'Contact the team', href: '/contact/' }],
  },
  {
    id: 'delivery-model',
    topic: 'trust',
    triggers: ['in house', 'inhouse', 'do you have your own team', 'do you subcontract', 'who does the work', 'who actually does the work', 'labour', 'contractor', 'your own workers', 'partner'],
    answer:
      'Delivery is either direct or coordinated with specialist partners, agreed in the scope before work begins — the engagement model for your project is written into your quotation. We do not claim an in-house team where that has not been confirmed.',
    chips: ['What services do you offer?', 'How does the process work?', 'Start an enquiry'],
  },
  {
    id: 'privacy',
    topic: 'legal',
    triggers: ['privacy', 'personal data', 'gdpr', 'dpdp', 'data protection', 'cookies', 'what do you do with my data', 'consent'],
    answer:
      'We collect only what the enquiry needs, store it securely, and keep it for the retention period stated in the Privacy Policy. Consent is recorded with the policy version and timestamp, and you can ask for access, correction or erasure using the contact details on that page. Optional cookies never load before you accept them.',
    chips: ['Contact details', 'Start an enquiry', 'Who do I speak to?'],
    links: [{ label: 'Privacy Policy', href: '/privacy-policy/' }, { label: 'Cookie Policy', href: '/cookie-policy/' }],
  },
  {
    id: 'human-handoff',
    topic: 'handoff',
    triggers: ['talk to a person', 'human', 'speak to someone', 'real person', 'call me', 'talk to the team', 'agent', 'representative', 'connect me to the team', 'speak to the team'],
    answer:
      'Of course. The team reads every message. Use the enquiry form and choose your preferred contact method — email, phone or WhatsApp — and the time you would like to be contacted. If you prefer, send the enquiry here and it reaches the same team.',
    chips: ['Start an enquiry', 'Contact details', 'What are your hours?'],
    links: [{ label: 'Talk to the team', href: '/contact/' }],
  },
  {
    id: 'thanks',
    topic: 'social',
    triggers: ['thank you', 'thanks', 'thankyou', 'appreciate it', 'that helps', 'cheers'],
    answer:
      'You are very welcome. If anything else comes up — a service question, the process, or a quotation — just ask, or start an enquiry whenever you are ready.',
    chips: ['How do I start?', 'What services do you offer?'],
  },
  {
    id: 'goodbye',
    topic: 'social',
    triggers: ['bye', 'goodbye', 'see you', 'that is all', 'nothing else', 'good night', 'talk later'],
    answer:
      'Thank you for visiting ARCHGRID STUDIO. The enquiry form is always open, and we would be glad to discuss your space when the time is right.',
    chips: ['Start an enquiry', 'Contact details'],
  },
  {
    id: 'materials',
    topic: 'service',
    triggers: ['materials', 'what materials', 'finishes', 'which finish', 'material selection', 'samples', 'specification'],
    answer:
      'Materials are selected for how they age in that particular room, and every choice is accompanied by a real sample and a note on maintenance. Where a material carries an obligation — sealing stone, acclimatising timber, curing epoxy — that obligation is explained before the order is placed. Nothing is installed as a silent substitution for an approved finish.',
    chips: ['Tiles and flooring', 'Wall finishes', 'How does the process work?'],
    links: [{ label: 'Services', href: '/services/' }],
  },
  {
    id: 'out-of-scope',
    topic: 'fallback',
    triggers: ['do you sell furniture', 'do you do plumbing only', 'can you fix my car', 'do you build houses', 'civil construction', 'legal advice', 'medical'],
    answer:
      'That is outside what I can answer here. I can help with our ten interior services, the delivery process, quotations and starting an enquiry — for anything else, the team is the right people to ask.',
    chips: ['What services do you offer?', 'Talk to the team', 'Start an enquiry'],
    links: [{ label: 'Contact the team', href: '/contact/' }],
  },
];

// Basic quality gate: unique ids, triggers present, no placeholder tokens.
const ids = new Set();
for (const intent of intents) {
  if (ids.has(intent.id)) throw new Error(`Duplicate intent id: ${intent.id}`);
  ids.add(intent.id);
  if (!intent.configDriven && !intent.answer) throw new Error(`Intent ${intent.id} has no answer`);
  if (intent.answer.includes('__CONFIRM')) throw new Error(`Intent ${intent.id} leaks a placeholder`);
  if (intent.triggers.length < 4) throw new Error(`Intent ${intent.id} needs at least 4 triggers`);
}

const kb = {
  version: '1.0.0',
  generatedAt: '2026-12-13',
  note: 'Answers are fixed strings. No prices, timelines or unverified facts are ever produced.',
  fallback: {
    answer:
      'I am not certain I understood that. I can help with our services, the delivery process, quotations, documentation, privacy, or starting an enquiry — or I can pass you to the team.',
    chips: [
      { label: 'What services do you offer?', intent: 'services-overview' },
      { label: 'How does the process work?', intent: 'process' },
      { label: 'Talk to the team', intent: 'human-handoff' },
    ],
  },
  intents: intents.map((i) => ({
    id: i.id,
    topic: i.topic,
    triggers: i.triggers,
    ...(i.configDriven ? { configDriven: true } : { answer: i.answer }),
    chips: (i.chips || []).map((c) =>
      typeof c === 'string'
        ? { label: c, query: c }
        : c,
    ),
    links: i.links || [],
  })),
};

mkdirSync(join(root, 'src/data'), { recursive: true });
writeFileSync(join(root, 'src/data/chatbot-kb.json'), JSON.stringify(kb, null, 2) + '\n');
console.log(`KB written: ${kb.intents.length} intents, ${kb.intents.reduce((n, i) => n + i.triggers.length, 0)} trigger phrases`);
