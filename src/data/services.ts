/**
 * Service content — expanded from the company profile deck §2.
 * Every paragraph is unique to its service (no duplicated text across pages).
 * Facts stay inside what the deck supports; delivery model is always neutral
 * until src/config/site.config.ts confirms it.
 */

export interface ServiceFaq {
  q: string;
  a: string;
}

export interface Service {
  slug: string;
  number: string;
  title: string;
  h1: string;
  metaTitle: string;
  metaDescription: string;
  summary: string;
  image: string;
  imageAlt: string;
  ornament?: string;
  intro: string[];
  scope: string[];
  process: string[];
  specChecks: string[];
  faqs: ServiceFaq[];
  related: string[];
  articles: string[];
}

/**
 * Miller's law grouping: ten services are never shown as an undifferentiated
 * wall. The same three clusters are used on the hub, in the Action Spiral, and
 * in the enquiry form's service picker.
 */
export interface ServiceCluster {
  id: 'spaces' | 'finishes' | 'envelope';
  label: string;
  blurb: string;
  slugs: string[];
}

export const clusters: ServiceCluster[] = [
  {
    id: 'spaces',
    label: 'Spaces',
    blurb: 'Whole-space design, and the residential and commercial work it is applied to.',
    slugs: ['interior-design-and-execution', 'residential-projects', 'commercial-projects'],
  },
  {
    id: 'finishes',
    label: 'Finishes and joinery',
    blurb: 'Ceilings, floors, walls and built-in work — the surfaces that decide how a room feels and ages.',
    slugs: [
      'false-ceiling-and-electrical',
      'tiles-and-flooring',
      'epoxy-flooring',
      'wall-design-and-finishes',
      'wooden-and-modular',
    ],
  },
  {
    id: 'envelope',
    label: 'Envelope and systems',
    blurb: 'Openings, glazing and comfort systems that the rest of the design has to respect.',
    slugs: ['aluminium-and-glass', 'hvac-solutions'],
  },
];

/** Cluster a service belongs to, or undefined for an unknown slug. */
export function clusterFor(slug: string): ServiceCluster | undefined {
  return clusters.find((cluster) => cluster.slugs.includes(slug));
}

export const services: Service[] = [
  {
    slug: 'interior-design-and-execution',
    number: '01',
    title: 'Interior Design & Execution',
    h1: 'Interior design and execution, coordinated from brief to handover',
    metaTitle: 'Interior Design and Execution | ARCHGRID STUDIO',
    metaDescription:
      'Interior design and execution for homes, offices and retail spaces: concept, drawings, material selection and coordinated site delivery from one studio.',
    summary: 'Design intent carried through drawings, materials and site coordination.',
    image: '/images/living-room',
    imageAlt: 'Living room with a fluted feature wall, low sofa and a ring chandelier',
    intro: [
      'Interior design and execution is the service that holds a project together. It begins with the way a space is actually used — how a family moves through a home in the morning, where a team gathers to think, how a customer first sees a store — and ends with a room that behaves the way the drawing promised. At ARCHGRID STUDIO this is a single coordinated engagement rather than two disconnected stages, so the drawings, the materials and the trades all answer to the same brief.',
      'The work starts with a measured survey and an honest conversation about priorities. Not every project needs every intervention. A layout that removes one awkward wall may matter far more than a decorative ceiling, and part of the value of a design engagement is deciding where budget earns the most visible improvement. We test options in plan and in simple three-dimensional studies before anything is committed, because moving a door on paper costs nothing and moving it on site costs a great deal.',
      'Material selection follows the design, not the other way round. Finishes are chosen for how they will age in that particular room: a family kitchen needs a worktop that tolerates heat and staining, a reception desk needs a surface that still looks considered after two years of keys and coffee cups. Wherever a choice carries a maintenance obligation — natural stone, timber veneer, polished plaster, epoxy — that obligation is explained before the order is placed, not after.',
      'Execution is where good design is most often lost. Our role is to keep specification and site aligned: issuing drawings that a contractor can actually build from, checking samples against the approved schedule, and flagging a substitution before it is installed rather than after. The result is a space that reads as one idea, with joinery, lighting, flooring and wall finishes detailed to meet cleanly instead of being patched at the end.',
    ],
    scope: [
      'Measured survey, brief development and space planning options',
      'Concept direction with mood boards, material palettes and 3D views',
      'Working drawings for joinery, ceilings, flooring and services coordination',
      'Finish schedules with samples, references and maintenance notes',
      'Coordination of civil, electrical, carpentry, painting and specialist trades',
      'Site checks at agreed stages with a written observation record',
      'Snag closure and handover documentation',
    ],
    process: [
      'Brief and survey — priorities, constraints, budget bands and a measured drawing of the existing space',
      'Concept — two planning options with a material direction, reviewed and narrowed with you',
      'Design development — dimensioned drawings, elevations, lighting layout and a finish schedule',
      'Quotation — itemised scope with clearly listed exclusions and a change-order route',
      'Execution — staged site coordination, sample approvals and progress updates',
      'Handover — inspection walk-through, snag list, warranty documents and maintenance guidance',
    ],
    specChecks: [
      'Ceiling height and beam positions before any false ceiling or HVAC route is fixed',
      'Door and window swing clearances against furniture layouts',
      'Electrical load, circuit distribution and switch positions against actual furniture placement',
      'Floor build-up and level transitions between rooms and thresholds',
      'Moisture-prone zones — wet areas, external walls, under-sink cabinets — and the specified substrate',
      'Joinery hardware rating against expected daily use and door weights',
    ],
    faqs: [
      {
        q: 'Do you take on design-only projects, or only full execution?',
        a: 'Both models can be discussed. The engagement is written into the scope so it is clear from the start whether the studio is coordinating execution or handing over drawings for your own contractor. Nothing is assumed either way.',
      },
      {
        q: 'How long does an interior project usually take?',
        a: 'Duration depends on area, the number of trades involved and how quickly decisions are approved. Rather than publish a single figure that would be wrong for most projects, we give a staged programme after the survey and revise it once the scope is quoted.',
      },
      {
        q: 'Can we use furniture or materials we already own?',
        a: 'Yes, and it is worth telling us early. Existing pieces often set the proportions for a new layout, and reusing them can redirect budget to the elements that will be seen and touched most.',
      },
      {
        q: 'How are changes handled once work has started?',
        a: 'Changes are documented. A written variation states what is being added or removed, the cost effect and the effect on the programme, and work proceeds once it is approved. This protects both sides from surprises at the end.',
      },
      {
        q: 'Will we see the design before work begins?',
        a: 'Yes. Concept direction, material samples and three-dimensional views are reviewed before execution drawings are issued, so the appearance of the finished space is agreed before site work starts.',
      },
      {
        q: 'What happens if a material we approved is unavailable?',
        a: 'A substitution is proposed with a sample and a written note on where it differs. Nothing is installed as a silent replacement of an approved finish.',
      },
      {
        q: 'Do you provide maintenance guidance after handover?',
        a: 'Yes. Handover includes care notes for the finishes used, plus warranty documents for products that carry them, so the space can be maintained correctly from day one.',
      },
    ],
    related: ['residential-projects', 'commercial-projects', 'wooden-and-modular'],
    articles: ['how-to-plan-a-home-interior-project-from-brief-to-handover', 'what-should-an-interior-design-quotation-include'],
  },

  {
    slug: 'false-ceiling-and-electrical',
    number: '02',
    title: 'False Ceiling & Electrical',
    h1: 'False ceiling and electrical work designed as one coordinated layer',
    metaTitle: 'False Ceiling and Electrical Work | ARCHGRID STUDIO',
    metaDescription:
      'Gypsum and POP false ceilings with coordinated electrical layout, lighting design, cove details and service routes planned before the first frame is fixed.',
    summary: 'Ceilings that hide services cleanly and light the room properly.',
    image: '/images/ceiling-lighting',
    imageAlt: 'Circular ceiling detail with a ring chandelier and concealed cove lighting',
    ornament: 'helios',
    intro: [
      'A false ceiling is often described as decoration. In practice it is the layer where the difficult parts of a room are resolved: the wiring that would otherwise run across a slab, the duct that has to reach a diffuser, the light fittings that decide whether a room feels generous or gloomy. Get that layer right and almost everything above eye level disappears into calm geometry. Get it wrong and every later trade has to work around a mistake cast in plaster.',
      'We start with what must be hidden and what must be reached. Air-conditioning routes, sprinkler positions, structural beams, drainage from the floor above and the depth available below the slab all constrain how far a ceiling can drop. Only once those are mapped does the ceiling design take shape — whether that is a flat plane with a shadow gap, a stepped cove, a curved feature or a series of floating panels above a work zone.',
      'Electrical layout is drawn at the same time, not afterwards. Switch positions are tested against the furniture plan so that nobody has to walk behind a sofa to turn on a lamp. Circuits are grouped by use so that a failure or a maintenance trip affects one zone rather than the whole floor. Where dimming is specified, the lamp, driver and dimmer are checked as a compatible set, because mismatched components are one of the most common causes of flicker and premature failure.',
      'The choices between gypsum and POP, between a concealed frame and an exposed grid, between a cove and a direct fixture, all have maintenance and cost consequences. Our approach is to explain those consequences in plain language at specification stage so the ceiling you approve is the ceiling you are willing to live with.',
    ],
    scope: [
      'Ceiling height survey and services route mapping',
      'Gypsum, POP, grid and hybrid ceiling specifications',
      'Cove, shadow-gap, curved and stepped ceiling details',
      'Lighting layout with fixture, driver and dimmer compatibility',
      'Electrical points, circuit distribution and distribution board schedule',
      'Access panels for AC units, drivers and junction boxes',
      'Fan, projector and fixture support planning',
    ],
    process: [
      'Survey the slab, beams and existing services; record available depths',
      'Agree the lighting intent room by room — task, ambient and accent',
      'Draw the ceiling plan with fixture positions and service routes',
      'Confirm frame system, board type and joint treatment for each area',
      'Install in sequence with electrical first-fix inspected before closing',
      'Commission lighting, test circuits and hand over an as-built ceiling plan',
    ],
    specChecks: [
      'Available depth below beam soffits versus required duct and drain falls',
      'Board type and thickness for the span, humidity and fire requirement of each room',
      'Frame spacing and gauge against the specified board weight',
      'Driver location and ventilation, with an accessible panel for replacement',
      'Dimmer compatibility with the exact driver and lamp combination',
      'Earthing and RCD protection for wet-area and outdoor circuits',
      'Acoustic consequences where a ceiling separates occupied rooms',
    ],
    faqs: [
      {
        q: 'Is gypsum better than POP for a false ceiling?',
        a: 'They solve different problems. Gypsum board is factory-made, consistent and quick to install with a dry jointing system. POP is applied wet and suits complex curves and organic shapes but depends heavily on applicator skill and curing conditions. The right choice depends on the geometry, the moisture in the room and the finish you want.',
      },
      {
        q: 'How much ceiling height will I lose?',
        a: 'That depends on what has to pass through the void. A minimal flat ceiling with surface wiring can be very shallow; a ceiling containing ductwork and a deep cove needs considerably more. The exact drop is drawn before work starts so you can see it in section.',
      },
      {
        q: 'Can we add a false ceiling later if we skip it now?',
        a: 'It is possible, but retrofitting means re-routing wiring and possibly moving fixtures, which is usually more disruptive than planning it with the first fit-out. If you are undecided, a partial ceiling over the service-heavy zones is a reasonable middle path.',
      },
      {
        q: 'Will a false ceiling make the room feel smaller?',
        a: 'Not automatically. A well-proportioned ceiling with a perimeter cove can make a room feel wider by washing light up the wall. A heavy central drop with low clearance does the opposite. Proportion and lighting matter more than whether a ceiling exists at all.',
      },
      {
        q: 'How do we maintain the lights and AC units above the ceiling?',
        a: 'Access panels are specified at every point that needs servicing. Hiding a driver or a valve behind a sealed ceiling is a false economy, so the access strategy is part of the ceiling drawing rather than an afterthought.',
      },
      {
        q: 'Do you handle the electrical work as well?',
        a: 'Ceiling and electrical layouts are designed together and delivered directly or coordinated with specialist partners as agreed in the scope. The engagement model for your project is stated in your quotation.',
      },
      {
        q: 'Can ceilings help with sound between floors?',
        a: 'They can. Adding insulation above the board and decoupling the frame reduces airborne and impact sound. The specification is chosen for the noise source — footsteps, voices or equipment — because the treatments differ.',
      },
    ],
    related: ['hvac-solutions', 'wall-design-and-finishes', 'interior-design-and-execution'],
    articles: ['gypsum-vs-pop-false-ceilings-what-should-a-client-consider', 'how-lighting-and-ceiling-design-work-together'],
  },

  {
    slug: 'tiles-and-flooring',
    number: '03',
    title: 'Tiles & Flooring',
    h1: 'Tiles and flooring specified for how the room is actually used',
    metaTitle: 'Tiles and Flooring | ARCHGRID STUDIO',
    metaDescription:
      'Tile, stone, timber and hybrid flooring selection with substrate checks, level planning, slip considerations and maintenance guidance for homes and offices.',
    summary: 'Floor finishes chosen for wear, grip, level and maintenance.',
    image: '/images/stone-flooring',
    imageAlt: 'Polished stone floor in a bright lobby with large-format tiles and soft reflections',
    intro: [
      'The floor is the surface a space is judged by before any other detail is noticed. It also takes more punishment than anything else in the room: grit under shoes, water at a doorway, a chair dragged back a thousand times. Choosing a floor is therefore a technical decision as much as a visual one, and the two need to agree.',
      'Tile is the most familiar option and the most varied. Porcelain and vitrified tiles handle moisture and heavy traffic well, and large formats reduce the number of joints that collect dirt. Natural stone — marble, granite, limestone, travertine — offers depth and movement that no printed tile fully reproduces, but it is porous, needs sealing, and behaves differently from batch to batch. We show the real sample, including the variation between pieces, rather than a photograph that flatters the material.',
      'Timber and engineered wood bring warmth and acoustic softness that hard floors cannot match. They also move with humidity, so the substrate, the expansion gaps and the underlay all matter. In a humid climate, an engineered board with a stable core is usually more predictable than a solid plank. Where a room is likely to see water — kitchens, utility areas, bathrooms — we would rather specify a material that tolerates it than one that looks right for six months.',
      'Preparation decides how the floor performs. A substrate that is flat, sound, dry and clean is the difference between a floor that stays put and one that hollows and lifts at the edges. Our specification always includes the substrate requirement, the adhesive or fixing method, the joint width and the movement provision, because those are the details that fail silently and show up years later.',
    ],
    scope: [
      'Floor finish selection with physical samples and slip considerations',
      'Large-format tile, stone, engineered timber and hybrid flooring',
      'Substrate assessment, levelling and moisture testing requirements',
      'Layout setting-out to control cut sizes and visible joints',
      'Skirting, threshold and transition detailing',
      'Grouting, sealing and post-installation care guidance',
    ],
    process: [
      'Assess the existing floor, its level tolerance and moisture condition',
      'Present finishes with samples and a clear note on maintenance',
      'Set out the layout so cuts fall where they will be least visible',
      'Prepare and prime the substrate to the specified standard',
      'Lay with the specified adhesive, joint width and movement joints',
      'Seal, clean and hand over care instructions for the finish used',
    ],
    specChecks: [
      'Substrate flatness against the tolerance required for the tile or plank size',
      'Moisture content of the screed before any impermeable covering is laid',
      'Slip resistance for wet areas, entrances and ramps',
      'Tile batch, calibre and shade variation before ordering',
      'Expansion and movement joints at the correct spacing and at every perimeter',
      'Adhesive class matched to tile format, substrate and exposure',
      'Underfloor heating compatibility where specified',
    ],
    faqs: [
      {
        q: 'Are large-format tiles harder to install?',
        a: 'They need more careful substrate preparation and a suitable adhesive, and they are less forgiving of an uneven floor. In return they give a calmer surface with fewer joints. Whether they make sense depends on the state of your existing screed.',
      },
      {
        q: 'How do I choose between marble and porcelain?',
        a: 'Marble offers depth and natural variation but needs sealing and careful cleaning; porcelain is more consistent, easier to maintain and generally more resistant to staining. In high-traffic or wet areas porcelain usually wins on practicality.',
      },
      {
        q: 'Is wooden flooring suitable in a humid climate?',
        a: 'Engineered timber is usually more stable than solid wood because its core resists movement. Acclimatisation, expansion gaps and humidity control still matter, and we would not specify it in a room with frequent standing water.',
      },
      {
        q: 'Why do tiles sometimes sound hollow?',
        a: 'Hollow sound usually means inadequate adhesive coverage or a substrate that was not flat or clean. It is a workmanship and preparation issue rather than a property of the tile, which is why our specification states coverage requirements explicitly.',
      },
      {
        q: 'How soon can a floor be used after installation?',
        a: 'It depends on the adhesive and grout system. The curing window is stated in the handover notes so that furniture and foot traffic do not disturb a floor that is still setting.',
      },
      {
        q: 'Can we lay new flooring over the existing floor?',
        a: 'Sometimes, if the existing surface is sound, flat and at a height that still works with doors and thresholds. It is assessed on site rather than assumed, because a raised floor can create problems at every doorway.',
      },
      {
        q: 'How do I maintain a stone floor?',
        a: 'Use a pH-neutral cleaner, avoid acidic products, and reseal on the schedule appropriate to the stone and the traffic. Handover includes the specific care note for the stone you chose.',
      },
    ],
    related: ['epoxy-flooring', 'wall-design-and-finishes', 'residential-projects'],
    articles: ['choosing-flooring-for-a-home-tile-stone-wood-and-maintenance'],
  },

  {
    slug: 'epoxy-flooring',
    number: '04',
    title: 'Epoxy Flooring',
    h1: 'Epoxy flooring systems specified for the traffic and chemistry of the space',
    metaTitle: 'Epoxy Flooring | ARCHGRID STUDIO',
    metaDescription:
      'Seamless epoxy flooring for commercial, industrial and specialist interior spaces: system selection, substrate preparation, curing and maintenance planning.',
    summary: 'Seamless resin floors for spaces that need hygiene and durability.',
    image: '/images/epoxy-flooring',
    imageAlt: 'Seamless grey metallic epoxy floor with soft cloud-like reflections',
    intro: [
      'Epoxy flooring is a resin system applied in liquid form that cures into a seamless surface. Because there are no joints, there is nowhere for dirt, water or bacteria to collect, which is why it is common in commercial kitchens, clinics, workshops, laboratories and showrooms. It is also available in an unusually wide range of finishes, from a plain industrial grey to a metallic swirl that reads almost like polished stone.',
      'The most important part of an epoxy floor is not the resin — it is the slab beneath it. Epoxy bonds to concrete mechanically and chemically, and it will not forgive a weak, dusty, damp or contaminated substrate. Surface preparation by mechanical grinding or shot-blasting, moisture testing and crack repair are not optional extras; they are what separates a floor that lasts a decade from one that blisters within a season.',
      'System choice follows use. A light-duty decorative floor in a boutique is a different specification from a floor that will carry forklift traffic or withstand hot oil and chemical spills. Coat thickness, aggregate broadcast, slip rating and chemical resistance all change with the duty. We specify from the use case rather than from a picture of the finish.',
      'Curing and logistics need planning too. Epoxy is applied to a sealed area, at a controlled temperature, and needs time before it can take traffic. In a working building that means scheduling around operations, which is where a written programme matters as much as the material data sheet.',
    ],
    scope: [
      'Duty assessment and epoxy system selection',
      'Substrate preparation by mechanical grinding or shot-blasting',
      'Moisture testing, crack and joint repair, and priming',
      'Self-levelling, trowel-applied, flake and metallic finishes',
      'Cove detailing, line marking and slip-resistant broadcast',
      'Sealing, curing management and maintenance guidance',
    ],
    process: [
      'Survey the slab, record moisture and identify repairs needed',
      'Agree the duty, finish and slip requirement for each zone',
      'Prepare the substrate mechanically and verify the profile',
      'Prime, repair and apply the base coat to the specified thickness',
      'Apply the finish layer, broadcast and seal as specified',
      'Cure, then inspect coverage and hand over care instructions',
    ],
    specChecks: [
      'Slab moisture and the need for a moisture-suppression primer',
      'Concrete strength and surface profile after preparation',
      'Ambient and substrate temperature within the product window',
      'Chemical exposure — oils, acids, solvents, hot water — against the resin type',
      'Slip rating required for wet or traffic-heavy zones',
      'Cure time and the traffic and furniture loading programme',
      'UV stability where daylight will reach the floor',
    ],
    faqs: [
      {
        q: 'Can epoxy be applied over an existing floor?',
        a: 'Over sound concrete, usually yes, after proper mechanical preparation. Over tile or old coatings it depends on adhesion testing; sometimes the existing surface has to be removed first. It is never applied blind over an unknown substrate.',
      },
      {
        q: 'How long before we can walk on it?',
        a: 'Foot traffic is typically possible after the initial cure and full loading after a longer period. The exact windows depend on the system, the temperature and the number of coats, and they are stated in the programme before work begins.',
      },
      {
        q: 'Will it be slippery when wet?',
        a: 'A plain gloss epoxy can be. Slip-resistant aggregates or a textured topcoat are specified for entrances, wash areas and ramps. The slip requirement is decided by zone, not applied uniformly.',
      },
      {
        q: 'Can epoxy be used in a home?',
        a: 'Yes, most often in utility areas, garages, basements and some living spaces with a decorative finish. For main living areas the choice depends on how the household feels about a hard, seamless, cool-toned floor.',
      },
      {
        q: 'How is it cleaned?',
        a: 'Usually with a neutral cleaner and a mop; abrasive pads and harsh solvents are avoided. A care note for the specific system is provided at handover.',
      },
      {
        q: 'Does epoxy yellow in sunlight?',
        a: 'Standard epoxy can yellow under UV exposure. Where daylight is significant, a UV-stable topcoat or a polyurethane finish is specified instead.',
      },
      {
        q: 'What causes epoxy to peel?',
        a: 'Almost always inadequate preparation or moisture rising through the slab. That is why moisture testing and mechanical preparation are fixed steps in our process rather than optional ones.',
      },
    ],
    related: ['tiles-and-flooring', 'commercial-projects', 'wall-design-and-finishes'],
    articles: ['what-to-check-before-selecting-an-epoxy-flooring-system'],
  },

  {
    slug: 'aluminium-and-glass',
    number: '05',
    title: 'Aluminium & Glass Work',
    h1: 'Aluminium and glass work for light, privacy and clean partitions',
    metaTitle: 'Aluminium and Glass Work | ARCHGRID STUDIO',
    metaDescription:
      'Aluminium windows, doors and glass partitions detailed for daylight, acoustics, privacy and safety, with glazing specification and hardware coordination.',
    summary: 'Glazed partitions and openings that balance daylight with privacy.',
    image: '/images/glass-partition',
    imageAlt: 'Glass office partition with black frames separating a meeting room from a corridor',
    intro: [
      'Glass is the most efficient way to borrow light from one room into another without knocking down a wall. A well-detailed glazed partition can turn an internal corridor into a bright, usable space while keeping a meeting room acoustically separate. The difference between a partition that works and one that merely looks modern is almost entirely in the specification: glass type, frame system, seals and door hardware.',
      'Aluminium is the usual frame material because it is light, dimensionally stable and available in slim profiles that let the glass do the visual work. Powder-coated finishes in black, bronze or a warm grey suit most interiors; anodised finishes are harder-wearing in high-touch areas. The frame profile chosen determines how slim the sightlines can be, how the door closes, and whether the system can carry the glass thickness the acoustic requirement demands.',
      'Glass itself is not one material. Toughened glass is used where impact safety matters; laminated glass with a PVB or SGP interlayer holds together if broken and adds acoustic mass; acoustic laminated glass is the difference between a meeting room where you can hear a conversation in the corridor and one where you cannot. Frosted film, reeded glass and manifestation bands solve privacy without losing light. Each is chosen for the specific room, not applied as a default.',
      'Safety and compliance are part of the design. Glass in critical locations must be safety glass, edges must be protected, and manifestation is required where people might walk into a full-height pane. We specify these as standard rather than as an upgrade, because a beautiful partition that fails a safety requirement is not a finished detail.',
    ],
    scope: [
      'Aluminium window, door and partition systems',
      'Frameless and semi-frameless glass partitions',
      'Acoustic, toughened, laminated and textured glazing',
      'Sliding, folding, pivoting and swing door hardware',
      'Manifestation, frosting and privacy film',
      'Sealant, gasket and perimeter detailing',
      'Shopfronts, railings and balustrade coordination',
    ],
    process: [
      'Survey the opening and agree the acoustic and privacy need',
      'Select the frame system and glazing build-up for that need',
      'Detail the door hardware, seals and floor fixings',
      'Fabricate to measured sizes with a pre-installation check',
      'Install, align and adjust so doors close cleanly and quietly',
      'Verify seals, manifestation and safety glazing before handover',
    ],
    specChecks: [
      'Acoustic rating required and the glazing build-up needed to achieve it',
      'Safety glazing in doors, sidelights and full-height panels',
      'Manifestation at the correct height and visibility',
      'Frame profile and glass thickness compatibility',
      'Door closer, lock and pivot hardware rated for the leaf weight',
      'Seal continuity at head, jamb and floor to preserve the acoustic rating',
      'Thermal performance and condensation risk at external openings',
    ],
    faqs: [
      {
        q: 'Can a glass partition actually block sound?',
        a: 'Yes, if the whole system is acoustic — glass build-up, frame profile, seals and door hardware together. A thick pane in a leaky frame will still let sound through, so the specification is treated as a system rather than a single product.',
      },
      {
        q: 'Is frameless glass safe?',
        a: 'Frameless systems use toughened or laminated safety glass and are safe when correctly specified and installed. The important checks are glass type, edge protection and the fixing method.',
      },
      {
        q: 'How do we get privacy without losing light?',
        a: 'Frosted film, reeded or fluted glass, and manifestation bands all diffuse the view while transmitting light. The choice depends on whether you need complete visual privacy or just a softer boundary.',
      },
      {
        q: 'Do glass partitions need a false ceiling?',
        a: 'Often the head detail is neater when a ceiling channel can receive the frame, but surface-mounted channels work too. The ceiling design and the partition head are coordinated before either is installed.',
      },
      {
        q: 'How are aluminium frames finished?',
        a: 'Powder coating in a chosen colour or anodising for a metallic finish. Powder coating gives the widest colour range; anodising is more resistant to scratching in high-contact areas.',
      },
      {
        q: 'Can we add a glass partition later?',
        a: 'Usually yes, though the floor, ceiling and adjacent finishes should be checked for how the frame will be fixed and how the joint will be closed. Retrofits are planned as carefully as new work.',
      },
      {
        q: 'What about cleaning and fingerprints?',
        a: 'A microfibre cloth and a glass cleaner handle most marks. Anti-fingerprint coatings are available for high-touch doors, and reeded glass hides marks better than clear glass.',
      },
    ],
    related: ['commercial-projects', 'wooden-and-modular', 'interior-design-and-execution'],
    articles: ['glass-partitions-in-offices-privacy-light-and-layout'],
  },

  {
    slug: 'wooden-and-modular',
    number: '06',
    title: 'Wooden & Modular Work',
    h1: 'Wooden and modular work detailed around storage you will actually use',
    metaTitle: 'Wooden and Modular Work | ARCHGRID STUDIO',
    metaDescription:
      'Modular kitchens, wardrobes, TV units and bespoke joinery with honest material choices, hardware planning and internal storage designed around daily use.',
    summary: 'Joinery and modular storage built around real daily routines.',
    image: '/images/modular-kitchen',
    imageAlt: 'Modular kitchen with a stone-topped island, handleless shutters and integrated seating',
    ornament: 'athena',
    intro: [
      'Modular work is where a design either becomes comfortable or becomes a daily irritation. A kitchen that looks beautiful in a photograph but forces you to walk around the island to reach the sink will be complained about every evening. A wardrobe with the right internal divisions disappears into routine; one with the wrong ones is a permanent negotiation with hanging space.',
      'We design from the inside out. Before a shutter finish is chosen, the internal layout is planned: how many long garments, how much folded storage, where the suitcase goes, whether the ironing board lives in the wardrobe or beside it. In a kitchen the sequence comes first — store, wash, prepare, cook, serve — and the cabinetry follows that sequence. Only then do the doors, handles and finishes get decided.',
      'Material choice is a balance of moisture tolerance, weight, cost and feel. Plywood with a quality core is generally the most dependable carcass in humid conditions; MDF machines beautifully for painted shutters but dislikes water; particle board is economical where the environment is dry and the span is short. We name the material in the quotation rather than describing it vaguely as "commercial ply", because that phrase can mean almost anything.',
      'Hardware is what people touch every day, and it is where cheap joinery fails first. Hinges, drawer runners, lift systems and handles are specified by the weight and frequency they will carry. A soft-close runner rated for light use will not survive a family kitchen; a heavy-duty hinge on a rarely opened cupboard is money wasted. The right hardware for the right door is the whole principle.',
    ],
    scope: [
      'Modular kitchens with work-triangle planning',
      'Wardrobes with planned internal storage and shutter systems',
      'TV units, bookshelves, study desks and wall-mounted joinery',
      'Crockery units, bar units, shoe racks and utility storage',
      'Handleless, profile, push-to-open and traditional handle options',
      'Carcass, shutter and countertop material specification',
      'Hardware selection rated for door weight and frequency of use',
    ],
    process: [
      'Measure the space and record every service position and obstruction',
      'Agree storage requirements item by item with you',
      'Draw elevations and internal layouts for approval',
      'Specify carcass, shutter, countertop and hardware explicitly',
      'Fabricate to measured sizes and coordinate site installation',
      'Align doors, test every runner and hand over care instructions',
    ],
    specChecks: [
      'Carcass material and core grade for the room’s humidity',
      'Shutter substrate and finish compatibility with the handle system',
      'Runner and hinge load rating against door or drawer weight',
      'Countertop material, edge detail and sink cut-out sealing',
      'Service positions — water, waste, gas, power — before cabinetry is fixed',
      'Ventilation and clearance around heat-generating appliances',
      'Skirting and ceiling junctions for a clean, closed installation',
    ],
    faqs: [
      {
        q: 'Plywood, MDF or particle board — which should we choose?',
        a: 'Plywood is generally the most moisture-tolerant carcass; MDF is excellent for painted shutters but should be kept away from water; particle board is economical in dry conditions with short spans. The right answer depends on the room, not on a universal rule.',
      },
      {
        q: 'What makes a modular kitchen last?',
        a: 'A sound carcass, correctly rated hardware, sealed cut-outs and a layout that does not force you to abuse the cabinets. The finish is the visible part; the structure and the runners decide how long it lasts.',
      },
      {
        q: 'Should we choose handleless shutters?',
        a: 'Handleless profiles give a calm, contemporary look and are easy to wipe. They require a consistent gap tolerance and a profile that suits the shutter thickness. Traditional handles remain more comfortable for some users and are easier to grip with wet hands.',
      },
      {
        q: 'How deep should a wardrobe be?',
        a: 'Depth is set by what it holds — a standard hanging rail needs enough depth for the shoulder width of the clothes, and sliding doors need additional depth for the track. Internal depth, not external depth, is what matters.',
      },
      {
        q: 'Can modular units be moved later?',
        a: 'Modular carcasses can be dismantled and reconfigured, though the countertop and any scribed fillers may not survive the move. This is worth knowing if you plan to shift the layout in a few years.',
      },
      {
        q: 'How do we protect cabinets near the sink and hob?',
        a: 'Sealed cut-outs, moisture-resistant carcass in wet zones, a heat barrier beside the hob and correct ventilation. These are specified at design stage rather than added later.',
      },
      {
        q: 'Do you make custom sizes?',
        a: 'Yes. Units are fabricated to measured sizes so gaps, services and ceiling heights are accommodated properly instead of being closed with oversized fillers.',
      },
    ],
    related: ['interior-design-and-execution', 'wall-design-and-finishes', 'residential-projects'],
    articles: ['modular-kitchen-planning-layout-storage-and-finish-decisions', 'wardrobe-planning-internal-storage-shutters-and-hardware'],
  },

  {
    slug: 'wall-design-and-finishes',
    number: '07',
    title: 'Wall Design & Finishes',
    h1: 'Wall design and finishes that hold up as well as they look',
    metaTitle: 'Wall Design and Finishes | ARCHGRID STUDIO',
    metaDescription:
      'Feature walls, panelling, texture paints, wallpapers and polished plaster specified for durability, repairability and the light in each room.',
    summary: 'Feature walls and finishes detailed for durability and repair.',
    image: '/images/fluted-feature-wall',
    imageAlt: 'Fluted timber feature wall behind a slim console with warm accent lighting',
    intro: [
      'Walls do most of the quiet work in an interior. They set the light level, the acoustic feel and the visual temperature of a room before any furniture arrives. They are also the surface most likely to be touched, scuffed, splashed and reconsidered, which makes specification a practical exercise as much as an aesthetic one.',
      'A feature wall is a decision about emphasis. Fluted panelling adds depth and rhythm and can hide an uneven wall; a textured plaster gives a soft, continuous surface that changes through the day; wallpaper brings pattern and colour at a lower cost but needs a smoother substrate and a careful installation. Using one strong treatment in a room and letting everything else recede almost always reads better than treating every wall as a feature.',
      'Durability differs enormously. Paint is cheap and repairable; a textured finish is beautiful but difficult to patch invisibly; veneer panelling is warm but sensitive to humidity and direct sun; vinyl wallpaper tolerates cleaning better than paper. We match the finish to the room — a hallway needs scrub resistance, a bedroom can afford something more delicate.',
      'Lighting changes everything. A dark matte finish in a north-facing room can feel heavy; a gloss finish under a downlight can produce glare. We review finish samples in the actual room at different times of day where possible, because a colour that looks perfect in a showroom can read quite differently at home.',
    ],
    scope: [
      'Feature walls in fluted timber, veneer, laminate and MDF profiles',
      'Texture paints, limewash, polished plaster and microcement',
      'Wallpapers, murals and digital print installation',
      'Wall panelling, wainscoting and moulding profiles',
      'Anti-fungal and moisture-resistant treatments for wet zones',
      'Colour and finish schedules per room',
      'Substrate preparation and crack treatment',
    ],
    process: [
      'Review the wall condition, light and moisture in each room',
      'Agree the emphasis wall and the finish schedule',
      'Prepare the substrate — fill, sand, prime and treat cracks',
      'Apply the finish with the specified number of coats or panels',
      'Check appearance under the final lighting',
      'Hand over care and touch-up guidance for each finish',
    ],
    specChecks: [
      'Substrate flatness and moisture before any textured or paper finish',
      'Scrub and stain resistance for halls, kitchens and children’s rooms',
      'Repairability — how a scuff or a crack will be made good later',
      'Colour rendering under warm, neutral and daylight sources',
      'Adhesive and primer compatibility with the chosen finish',
      'Fire performance where required for panelling in commercial spaces',
      'Expansion and movement provision for large veneer panels',
    ],
    faqs: [
      {
        q: 'Which wall finish is easiest to maintain?',
        a: 'Good-quality washable paint is the easiest to clean and the simplest to touch up. Wallpaper and textured plasters look richer but require more careful repair. For busy hallways, paint or a scrubbable vinyl is usually the sensible choice.',
      },
      {
        q: 'Can textured finishes be repaired?',
        a: 'Small areas can often be blended, but a truly invisible repair is difficult because texture and sheen vary with application. It is worth keeping a small quantity of the material for future touch-ups.',
      },
      {
        q: 'Is fluted panelling suitable for a small room?',
        a: 'Vertical fluting can make a ceiling feel higher and adds useful acoustic softness, but deep profiles eat into floor area. In small rooms a shallower profile or a single panelled wall usually works better.',
      },
      {
        q: 'How do we stop walls in wet areas from deteriorating?',
        a: 'Moisture-resistant substrate, an effective waterproofing layer behind tiled or wet zones, anti-fungal treatment and ventilation. Paint alone cannot solve a damp problem.',
      },
      {
        q: 'Will a dark feature wall make a room feel smaller?',
        a: 'It can, especially in a poorly lit room. In a well-lit space a dark wall can add depth and make the room feel more enveloping. The lighting design and the wall treatment should be decided together.',
      },
      {
        q: 'How long does wall finishing take?',
        a: 'Drying and curing time between coats often sets the pace more than application itself, and humidity affects it. The programme allows for that rather than compressing it and hoping.',
      },
      {
        q: 'Can we use wallpaper in a bathroom?',
        a: 'Only with a product rated for humid environments and a well-ventilated room. In most bathrooms a moisture-tolerant paint or tile is the more reliable choice.',
      },
    ],
    related: ['false-ceiling-and-electrical', 'wooden-and-modular', 'tiles-and-flooring'],
    articles: ['how-lighting-and-ceiling-design-work-together'],
  },

  {
    slug: 'commercial-projects',
    number: '08',
    title: 'Commercial Projects',
    h1: 'Commercial interiors planned around operations, not just appearance',
    metaTitle: 'Commercial Interior Projects | ARCHGRID STUDIO',
    metaDescription:
      'Office, retail and hospitality interior fit-outs planned around workflow, acoustics, services and phased delivery that keeps your business running.',
    summary: 'Offices and retail fit-outs planned around how the business runs.',
    image: '/images/office-interior',
    imageAlt: 'Open-plan office with glass meeting rooms, timber slat ceiling and task lighting',
    intro: [
      'A commercial interior has to earn its cost. In an office that means supporting focused work, collaboration and the occasional difficult conversation without the room fighting the people in it. In retail it means guiding a customer from the entrance to the till while making the product easy to see. In hospitality it means turning tables efficiently without making guests feel rushed. Every one of those outcomes is a planning problem before it is a styling problem.',
      'We begin with the operational brief: headcount and growth, meeting culture, privacy needs, storage, deliveries, staff facilities, opening hours and any constraints from the landlord or the building services. From that we produce a layout that can be tested against a real working day, not just a mood board. Circulation widths, sightlines and the position of noisy or private functions are settled early because they are expensive to change later.',
      'Acoustics and services separate a professional fit-out from a decorative one. A glass meeting room needs an acoustic strategy; an open ceiling needs a plan for reverberation; a server or comms room needs cooling and access. Lighting is designed to the task — screen-based work, retail display and food service all need different colour temperatures and illuminance levels.',
      'Phasing is often the deciding factor. Many clients cannot vacate the premises, so work is sequenced around trading hours, temporary partitions and weekend milestones. A realistic programme that acknowledges the constraint is more valuable than an optimistic one that ignores it.',
    ],
    scope: [
      'Workplace strategy, space planning and test-fits',
      'Office fit-out: workstations, meeting rooms, cabins and breakout areas',
      'Retail layout, display joinery and customer circulation',
      'Reception, signage and brand environment coordination',
      'Acoustic treatment and privacy planning',
      'Services coordination with HVAC, electrical and data',
      'Phased delivery and out-of-hours working',
    ],
    process: [
      'Operational brief and site survey, including landlord constraints',
      'Test-fit layouts with circulation and headcount checks',
      'Concept and material direction reviewed with stakeholders',
      'Detailed drawings, services coordination and itemised quotation',
      'Phased execution with agreed milestones and site reporting',
      'Handover with as-built drawings, warranties and maintenance notes',
    ],
    specChecks: [
      'Landlord approvals, working hours and building service capacities',
      'Circulation widths against occupancy and accessibility requirements',
      'Acoustic separation between meeting, focus and social zones',
      'Electrical and data capacity against equipment load',
      'Fire strategy — escape routes, detection and exit signage',
      'Floor loading and finish durability for the expected traffic',
      'Phasing plan that keeps the business operational',
    ],
    faqs: [
      {
        q: 'Can you work while our office remains open?',
        a: 'Yes, with a phased programme, temporary protection and agreed noisy-work windows. The schedule is built around your operating hours from the beginning rather than adjusted when problems appear.',
      },
      {
        q: 'Do you handle landlord approvals?',
        a: 'We prepare the drawings and information a landlord typically requires and coordinate the submission. The approval itself rests with the landlord, and the timeline is built into the programme.',
      },
      {
        q: 'How do you plan for future headcount growth?',
        a: 'By designing the services and the layout so that desks can be added without reworking the ceiling, electrical distribution or meeting-room provision. Growth assumptions are stated in the brief so the design can flex.',
      },
      {
        q: 'What is the biggest cause of fit-out delays?',
        a: 'Late decisions on layout, finishes or equipment, and services capacity discovered after design. Early surveys and a decision schedule remove most of that risk.',
      },
      {
        q: 'Can you match our brand guidelines?',
        a: 'Yes. Brand colours, typography and materials are translated into the interior palette and signage. Where a brand colour is unsuitable as a large surface, we propose a calibrated alternative and explain the reason.',
      },
      {
        q: 'Do commercial projects include furniture?',
        a: 'Furniture can be included in the scope or supplied separately. Either way the layout is designed around the actual furniture dimensions so the two agree on site.',
      },
      {
        q: 'How is a commercial project priced?',
        a: 'As an itemised quotation after the brief and survey, with a clear scope, exclusions and a change-order route. We do not publish a per-square-foot figure because it would be misleading across such different briefs.',
      },
    ],
    related: ['aluminium-and-glass', 'epoxy-flooring', 'interior-design-and-execution'],
    articles: ['planning-an-office-fit-out-with-minimal-operational-disruption'],
  },

  {
    slug: 'residential-projects',
    number: '09',
    title: 'Residential Projects',
    h1: 'Residential interiors designed for the way your household actually lives',
    metaTitle: 'Residential Interior Projects | ARCHGRID STUDIO',
    metaDescription:
      'Home interiors for apartments, villas and renovations: layout, storage, lighting and finishes planned around family routines and long-term maintenance.',
    summary: 'Homes planned around family routines and long-term upkeep.',
    image: '/images/residential-exterior',
    imageAlt: 'Modern two-storey residence at dusk with warm interior lighting and a landscaped entrance',
    intro: [
      'A home is the only project where the client lives inside the design every day, so the small decisions carry disproportionate weight. Where the switch is when you come in with shopping bags. Whether the dining table can be pulled out for eight people. How the morning routine works when everyone needs the bathroom at once. These are not decorative questions, but they are the ones that determine whether a home feels effortless.',
      'We start with the household, not the style. How many people, what ages, whether anyone works from home, how often guests stay, whether there are pets, what is stored and where. A layout that suits a couple working from home is wrong for a family with two young children, even in the same apartment. The plan is tested against a weekday morning and a weekend evening before it is drawn in detail.',
      'Storage is planned as a system rather than a series of cupboards. Entry storage for shoes and keys, utility storage for cleaning equipment, seasonal storage for luggage and bedding, and everyday storage within easy reach in each room. When storage is planned by category, the visible surfaces stay clear, which is what makes a home look considered long after the photographs are taken.',
      'Renovations add their own layer of complexity: what can be kept, what must be replaced, and how to live through the work. We survey the existing services honestly, because a bathroom that looks fine may have pipework at the end of its life. Where something can be retained and refurbished rather than replaced, we say so — it is usually better for both budget and waste.',
    ],
    scope: [
      'Full-home interiors for apartments, villas and independent houses',
      'Renovation and refurbishment of existing homes',
      'Layout reconfiguration and space planning',
      'Kitchens, wardrobes, storage systems and utility areas',
      'Lighting, ceiling and electrical planning',
      'Bathroom and wet-area coordination',
      'Phased execution for occupied homes',
    ],
    process: [
      'Household brief — routines, storage, priorities and budget bands',
      'Survey including existing services and structural constraints',
      'Layout options tested against daily routines',
      'Design development with material samples and 3D views',
      'Itemised quotation with a clear exclusions list',
      'Execution, inspection and a handover walk-through',
    ],
    specChecks: [
      'Structural constraints before any wall is removed or opened',
      'Existing plumbing and electrical condition in a renovation',
      'Storage volume against the household’s actual belongings',
      'Ventilation and moisture management in kitchens and bathrooms',
      'Child-safety details — stair guards, glass, sharp edges, socket shutters',
      'Accessibility provisions if a household member needs them now or later',
      'Maintenance effort the household is willing to take on',
    ],
    faqs: [
      {
        q: 'Can we stay in the house during renovation?',
        a: 'Often yes, if the work is phased and dust is controlled with temporary partitions. It is more comfortable to vacate the areas being worked on, and the programme is built around what is realistic for your household.',
      },
      {
        q: 'How much storage does a home need?',
        a: 'Enough for categories, not just volume: entry, utility, seasonal and everyday. We plan by category and check the total against your actual belongings rather than applying a rule of thumb.',
      },
      {
        q: 'Do you work with existing furniture?',
        a: 'Yes. Existing pieces can anchor a layout and redirect budget towards what is missing. We ask early so the plan accommodates the pieces you want to keep.',
      },
      {
        q: 'Is it worth renovating rather than moving?',
        a: 'That is a personal and financial decision, but a good renovation can often deliver the layout and storage a household needs without the cost and disruption of moving. A survey will tell you what the existing structure can support.',
      },
      {
        q: 'Can you design for ageing in place?',
        a: 'Yes. Wider doorways, level thresholds, grab-rail provision and better lighting can be built in now or prepared for later. It is easier and cheaper to plan for than to retrofit.',
      },
      {
        q: 'How do you handle dust and mess?',
        a: 'Temporary partitions, floor protection, a defined cutting area and daily clean-down. On occupied projects this discipline matters as much as the design.',
      },
      {
        q: 'What should we decide before work starts?',
        a: 'Layout, finishes, appliances and any built-in equipment. Late changes to those are the most common cause of delay, so we work through them at design stage with a decision list.',
      },
    ],
    related: ['interior-design-and-execution', 'wooden-and-modular', 'tiles-and-flooring'],
    articles: ['how-to-plan-a-home-interior-project-from-brief-to-handover', 'wardrobe-planning-internal-storage-shutters-and-hardware'],
  },

  {
    slug: 'hvac-solutions',
    number: '10',
    title: 'HVAC Solutions',
    h1: 'HVAC solutions coordinated with the ceiling and the room',
    metaTitle: 'HVAC Solutions | ARCHGRID STUDIO',
    metaDescription:
      'Air-conditioning and ventilation planning coordinated with ceiling design, duct routes and interior layouts for comfortable, quiet, efficient rooms.',
    summary: 'Air-conditioning and ventilation planned with the ceiling, not after it.',
    image: '/images/ceiling-lighting',
    imageAlt: 'Ceiling with concealed services and a linear diffuser detail above a seating area',
    intro: [
      'Comfort in a room is decided long before the air-conditioner is switched on. It depends on where the unit sits, how the air reaches the far corner, whether the return path is blocked and whether the ceiling had room for the duct. HVAC is therefore a design coordination problem, and it is far cheaper to solve on a ceiling plan than on a finished ceiling.',
      'The first question is load, not brand. Room volume, glazing area and orientation, occupancy and the heat given off by equipment all determine capacity. Oversizing is as much a problem as undersizing: a unit that is too large cools quickly, switches off, and leaves the room feeling clammy because it has not run long enough to remove humidity. A correctly sized system runs steadily and quietly.',
      'Distribution matters as much as capacity. A cassette in the centre of a room throws air in four directions; a ducted system can deliver through linear diffusers that disappear into the ceiling and spread air gently. Where a ceiling cannot be lowered, a high-wall unit may be the honest choice. The layout, the furniture and the ceiling all have to agree about where the air enters and leaves.',
      'Ventilation is often forgotten. Fresh air, extract in kitchens and bathrooms, and a path for stale air to leave are part of the system. In tightly sealed modern interiors, planned ventilation is what keeps air quality acceptable, and it should be designed with the air-conditioning rather than added afterwards.',
    ],
    scope: [
      'Cooling load assessment and equipment capacity planning',
      'Split, cassette, ducted and VRF system coordination',
      'Duct routing, diffuser and return-air planning',
      'Fresh-air and exhaust ventilation strategy',
      'Ceiling and services coordination for concealed units',
      'Condensate drainage and access planning',
      'Commissioning checks and maintenance access',
    ],
    process: [
      'Assess the space, glazing, occupancy and internal heat gains',
      'Agree the comfort target and the acceptable noise level',
      'Select the system type and plan routes with the ceiling design',
      'Coordinate power, drainage and access with other trades',
      'Install, pressure-test and commission to measured performance',
      'Hand over settings, filters and a maintenance schedule',
    ],
    specChecks: [
      'Heat load against room volume, glazing and occupancy',
      'Ceiling void depth and duct route against structural beams',
      'Condensate drain fall and a reliable discharge point',
      'Noise level of the indoor unit at the lowest comfortable speed',
      'Return-air path so the room is not starved of circulation',
      'Fresh-air provision for sealed, well-insulated rooms',
      'Access for filter cleaning and service without dismantling the ceiling',
    ],
    faqs: [
      {
        q: 'Is HVAC available as a service?',
        a: 'HVAC is offered where it can be delivered directly or coordinated with specialist partners, as agreed in the scope of your project. Your quotation states exactly how it will be delivered before work begins.',
      },
      {
        q: 'Which is better, cassette or ducted air-conditioning?',
        a: 'Cassettes are simpler to service and suit open rooms where a central ceiling position is available. Ducted systems disappear into the ceiling and distribute air more gently, but need void depth and careful diffuser placement. The room decides.',
      },
      {
        q: 'Can we add air-conditioning without lowering the ceiling?',
        a: 'Often yes, with high-wall units or a shallow ducted route. The constraint is the depth available below beams and the path for drainage, both of which are checked at survey.',
      },
      {
        q: 'Why does a room feel cold but humid?',
        a: 'Usually because the unit is oversized and short-cycles, or because the fan speed is too high for the load. Correct sizing and a steady run remove more moisture than blasting cold air briefly.',
      },
      {
        q: 'How often should filters be cleaned?',
        a: 'In most homes monthly during heavy use; more often in dusty locations or commercial spaces. Access is designed in so cleaning does not require removing a ceiling panel.',
      },
      {
        q: 'Do you provide fresh-air ventilation?',
        a: 'Where the brief requires it, ventilation is planned alongside cooling — fresh-air intake, extract in wet areas and a route for stale air. It is specified as part of the coordinated scope.',
      },
      {
        q: 'What about noise from the unit?',
        a: 'Indoor unit noise is checked at the lowest comfortable speed, and ducted systems are specified with acoustic lining where needed. A quiet bedroom needs a different specification from a busy shop floor.',
      },
    ],
    related: ['false-ceiling-and-electrical', 'commercial-projects', 'interior-design-and-execution'],
    articles: ['how-lighting-and-ceiling-design-work-together'],
  },
];

export const serviceBySlug = (slug: string): Service | undefined =>
  services.find((s) => s.slug === slug);
