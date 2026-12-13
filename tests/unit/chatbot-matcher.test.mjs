import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  createMatcher,
  normalise,
  tokenise,
  stem,
  levenshtein,
} from '../../src/lib/chatbot-matcher.ts';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const kb = JSON.parse(readFileSync(join(root, 'src/data/chatbot-kb.json'), 'utf8'));
const matcher = createMatcher(kb);

/* -------------------------------------------------------------------------- */
/* Primitive behaviour                                                        */
/* -------------------------------------------------------------------------- */

test('normalise strips punctuation, case and accents', () => {
  assert.equal(normalise('  Hello, WORLD!!  '), 'hello world');
  assert.equal(normalise('Café — naïve'), 'cafe naive');
});

test('stem collapses common English suffixes', () => {
  assert.equal(stem('ceilings'), 'ceiling');
  assert.equal(stem('planning'), 'plann');
  assert.equal(stem('tiles'), 'tile');
  assert.equal(stem('glass'), 'glass');
});

test('tokenise removes stopwords and expands synonyms', () => {
  const tokens = tokenise('what is the cost of a modular kitchen');
  assert.ok(tokens.includes('price') || tokens.includes('cost'), 'synonym expansion');
  assert.ok(!tokens.includes('the'), 'stopword removed');
});

test('levenshtein distance is correct for small edits', () => {
  assert.equal(levenshtein('kitten', 'sitting'), 3);
  assert.equal(levenshtein('tile', 'tile'), 0);
  assert.equal(levenshtein('', 'abc'), 3);
});

test('empty and nonsense input returns no intent', () => {
  assert.equal(matcher.match('').intent, null);
  assert.equal(matcher.match('???').intent, null);
  assert.equal(matcher.match('the of and').intent, null);
});

/* -------------------------------------------------------------------------- */
/* Knowledge base integrity                                                   */
/* -------------------------------------------------------------------------- */

test('knowledge base has at least 20 intents including all ten services', () => {
  assert.ok(kb.intents.length >= 20, `only ${kb.intents.length} intents`);
  const ids = kb.intents.map((i) => i.id);
  const required = [
    'greeting', 'about', 'services-overview', 'process', 'quotation', 'documentation',
    'portfolio', 'how-to-start', 'contact', 'hours-location', 'pricing', 'timelines',
    'warranty', 'privacy', 'human-handoff', 'thanks', 'goodbye', 'out-of-scope',
    'svc-interior', 'svc-ceiling', 'svc-tiles', 'svc-epoxy', 'svc-aluminium',
    'svc-wood', 'svc-wall', 'svc-commercial', 'svc-residential', 'svc-hvac',
  ];
  for (const id of required) assert.ok(ids.includes(id), `missing intent: ${id}`);
});

test('every answer is a vetted string with no placeholder or invented number claims', () => {
  for (const intent of kb.intents) {
    if (intent.configDriven) continue;
    assert.ok(typeof intent.answer === 'string' && intent.answer.length > 40, `short answer: ${intent.id}`);
    assert.ok(!intent.answer.includes('__CONFIRM'), `placeholder leaked in ${intent.id}`);
    assert.ok(!/\baward[- ]winning\b/i.test(intent.answer), `banned claim in ${intent.id}`);
    assert.ok(!/\bno\.?\s*1\b/i.test(intent.answer), `banned claim in ${intent.id}`);
    assert.ok(!/\bbest in india\b/i.test(intent.answer), `banned claim in ${intent.id}`);
    // The assistant must never quote a price or a duration figure.
    assert.ok(!/(?:₹|rs\.?|inr)\s?\d/i.test(intent.answer), `price quoted in ${intent.id}`);
    assert.ok(!/\b\d+\s*(?:weeks|months|days)\b/i.test(intent.answer), `duration quoted in ${intent.id}`);
    assert.ok(!/\byears? of experience\b/i.test(intent.answer), `experience claim in ${intent.id}`);
  }
});

test('no two intents share an answer', () => {
  const answers = kb.intents.filter((i) => i.answer).map((i) => i.answer);
  assert.equal(new Set(answers).size, answers.length, 'duplicate answer strings');
});

test('every chip points at a real intent or a question string', () => {
  const ids = new Set(kb.intents.map((i) => i.id));
  for (const intent of kb.intents) {
    for (const chip of intent.chips) {
      assert.ok(chip.label && chip.label.length > 2, `chip without label in ${intent.id}`);
      if (chip.intent) assert.ok(ids.has(chip.intent), `chip points at missing intent ${chip.intent}`);
      if (!chip.intent) assert.ok(chip.query, `chip in ${intent.id} has neither intent nor query`);
    }
  }
});

test('every link inside the KB is an internal path', () => {
  for (const intent of kb.intents) {
    for (const link of intent.links ?? []) {
      assert.ok(link.href.startsWith('/'), `external link in KB: ${link.href}`);
      assert.ok(!link.href.includes('__CONFIRM'), 'placeholder link');
    }
  }
});

/* -------------------------------------------------------------------------- */
/* 70 phrasing variants across intents                                        */
/* -------------------------------------------------------------------------- */

const VARIANTS = [
  ['svc-interior', ['do you do interior design', 'i need my whole flat designed', 'turnkey interior work', 'complete interior for a 3bhk', 'can you design and build the interior', 'interior work for my home']],
  ['svc-ceiling', ['false ceiling work for my living room', 'gypsum ceiling design', 'pop ceiling for living room', 'i need ceiling work done', 'cove lighting in ceiling', 'electrical and ceiling together']],
  ['svc-tiles', ['tile work for bathrooms', 'marble flooring for hall', 'which flooring is best', 'vitrified tiles laying', 'wooden flooring for bedroom', 'floor tiles and fitting']],
  ['svc-epoxy', ['epoxy floor for my clinic', 'resin flooring for a workshop', 'metallic epoxy finish', 'seamless floor for kitchen area', 'industrial flooring options']],
  ['svc-aluminium', ['glass partition for office', 'aluminium windows and doors', 'shower cubicle glass', 'glazed partition for meeting room', 'glass work in the house']],
  ['svc-wood', ['modular kitchen design', 'wardrobe with internal drawers', 'carpentry and joinery work', 'tv unit design', 'wooden work for bedrooms', 'kitchen cabinets']],
  ['svc-wall', ['texture paint on the wall', 'wallpaper for bedroom', 'feature wall design', 'wall panelling idea', 'polished plaster finish']],
  ['svc-commercial', ['office interior fit out', 'retail shop interior', 'commercial project enquiry', 'workplace design for 50 people', 'restaurant interior design']],
  ['svc-residential', ['home interior for apartment', 'villa interior design', 'renovation of my flat', 'house design and interiors', 'residential project']],
  ['svc-hvac', ['air conditioning design', 'hvac for the office', 'ducted ac planning', 'ventilation for kitchen', 'cassette ac placement']],
  ['process', ['how does your process work', 'what are the steps', 'how do you work with clients', 'what happens after the first meeting', 'stages of the project']],
  ['quotation', ['what is included in a quote', 'do you give itemised quotations', 'how do estimates work', 'i want a quotation', 'is the quotation detailed']],
  ['pricing', ['how much for a false ceiling', 'how much will it cost', 'what is the price', 'your charges please', 'budget for interiors', 'rate per square foot']],
  ['timelines', ['how long does it take', 'what is the timeline', 'when can you start work', 'how many weeks for a 2bhk', 'duration of the project']],
  ['portfolio', ['show me your projects', 'do you have a portfolio', 'past work gallery', 'case studies of completed work', 'your design gallery']],
  ['how-to-start', ['how do i start', 'i want to begin a project', 'how to enquire', 'book a consultation', 'get in touch about my flat']],
  ['documentation', ['what documents do i get', 'do you provide drawings', 'handover documents', 'what documents do i get at handover']],
  ['warranty', ['what warranty do you give', 'after handover support', 'guarantee on the work', 'maintenance after completion']],
  ['privacy', ['how do you handle my data', 'privacy of my information', 'do you use cookies', 'data protection policy']],
  ['human-handoff', ['can i talk to a person', 'speak to a human', 'call me please', 'connect me to the team']],
  ['about', ['who are you', 'tell me about the studio', 'what is archgrid', 'about your company']],
  ['services-overview', ['what services do you offer', 'list your services', 'what kind of work do you do', 'what can you design']],
  ['delivery-model', ['do you have in house workers', 'do you subcontract', 'who actually does the work', 'is it your own team']],
  ['thanks', ['thank you so much', 'thanks that helps', 'appreciate the help']],
  ['goodbye', ['bye', 'that is all for now', 'good night']],
  ['out-of-scope', ['do you sell furniture', 'can you fix my car', 'do you do legal advice']],
];

let variantCount = 0;
for (const [expected, phrases] of VARIANTS) {
  test(`intent "${expected}" matches ${phrases.length} phrasing variants`, () => {
    for (const phrase of phrases) {
      variantCount++;
      const result = matcher.match(phrase);
      assert.equal(
        result.intent?.id,
        expected,
        `"${phrase}" → got ${result.intent?.id ?? 'fallback'} (score ${result.score}, margin ${result.margin})`,
      );
    }
  });
}

test('at least 60 phrasing variants were exercised', () => {
  assert.ok(variantCount >= 60, `only ${variantCount} variants`);
});

/* -------------------------------------------------------------------------- */
/* Ambiguity and safety                                                       */
/* -------------------------------------------------------------------------- */

test('ambiguous or unrelated input falls back instead of guessing', () => {
  const cases = ['what about it', 'something else entirely', 'the quick brown fox', 'zzzzzz'];
  for (const input of cases) {
    const result = matcher.match(input);
    assert.equal(result.intent, null, `"${input}" should fall back, got ${result.intent?.id}`);
    assert.equal(result.matchedTerms.length, 0);
  }
});

test('a confident match clears the margin test', () => {
  const result = matcher.match('false ceiling');
  assert.ok(result.intent, 'expected a match');
  assert.ok(result.score >= 1.1);
  assert.ok(result.margin > 0, 'margin should be positive');
});

test('case, punctuation and typos still resolve', () => {
  assert.equal(matcher.match('FALSE CEILING!!!').intent?.id, 'svc-ceiling');
  assert.equal(matcher.match('modular kithcen').intent?.id, 'svc-wood');
  assert.equal(matcher.match('quotation plz').intent?.id, 'quotation');
  assert.equal(matcher.match('warrenty').intent?.id, 'warranty');
});

test('no intent can be matched by a single stopword', () => {
  for (const word of ['the', 'a', 'is', 'to', 'of']) {
    assert.equal(matcher.match(word).intent, null, `stopword "${word}" matched something`);
  }
});
