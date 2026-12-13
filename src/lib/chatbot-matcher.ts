/**
 * Deterministic intent matcher for the ARCHGRID assistant.
 *
 * No model, no network. Text is normalised, expanded with synonyms, scored by
 * IDF-weighted token overlap, topped up with a bounded Levenshtein fuzzy match,
 * and accepted only when the best intent clears an absolute threshold AND beats
 * the runner-up by a margin. Otherwise the caller shows the fallback.
 */

export interface KbIntent {
  id: string;
  topic: string;
  triggers: string[];
  answer?: string;
  configDriven?: boolean;
  chips: Array<{ label: string; intent?: string; query?: string }>;
  links: Array<{ label: string; href: string }>;
}

export interface Kb {
  version: string;
  fallback: { answer: string; chips: Array<{ label: string; intent: string }> };
  intents: KbIntent[];
}

export interface MatchResult {
  intent: KbIntent | null;
  score: number;
  runnerUpScore: number;
  margin: number;
  matchedTerms: string[];
}

const STOPWORDS = new Set([
  'a', 'an', 'and', 'are', 'as', 'at', 'be', 'been', 'but', 'by', 'can', 'could', 'did', 'do',
  'does', 'doing', 'for', 'from', 'had', 'has', 'have', 'he', 'her', 'here', 'him', 'his', 'how',
  'i', 'if', 'in', 'into', 'is', 'it', 'its', 'just', 'me', 'my', 'of', 'on', 'or', 'our', 'out',
  'please', 'she', 'so', 'some', 'such', 'than', 'that', 'the', 'their', 'them', 'then', 'there',
  'these', 'they', 'this', 'those', 'to', 'too', 'up', 'us', 'was', 'we', 'were', 'what', 'when',
  'where', 'which', 'while', 'who', 'whom', 'why', 'will', 'with', 'would', 'you', 'your', 'yours',
  'am', 'also', 'about', 'any', 'much', 'many', 'want', 'need', 'know', 'tell',
  'else', 'something', 'anything', 'nothing', 'entirely', 'thing', 'okay', 'ok', 'pls', 'plz',
]);

/** Domain synonyms: map everyday words to the vocabulary used in triggers. */
const SYNONYMS: Record<string, string[]> = {
  cost: ['price', 'pricing', 'budget', 'rate', 'charges'],
  price: ['cost', 'pricing', 'budget', 'quote'],
  pricing: ['price', 'cost', 'budget'],
  quote: ['quotation', 'estimate'],
  estimate: ['quotation', 'quote'],
  ac: ['hvac', 'air', 'conditioning'],
  aircon: ['hvac', 'air', 'conditioning'],
  cupboard: ['wardrobe', 'storage'],
  almirah: ['wardrobe'],
  kitchen: ['modular', 'kitchen'],
  tv: ['unit'],
  paint: ['finish', 'wall'],
  flooring: ['floor', 'tiles'],
  floor: ['flooring', 'tiles'],
  toilet: ['bathroom'],
  washroom: ['bathroom'],
  office: ['commercial', 'workplace'],
  shop: ['retail', 'commercial'],
  showroom: ['retail', 'commercial'],
  firm: ['studio', 'practice'],
  company: ['studio', 'practice'],
  designer: ['design'],
  architect: ['architecture', 'design'],
  begin: ['start'],
  start: ['begin'],
  plz: ['please'],
  call: ['phone', 'contact'],
  mail: ['email', 'contact'],
  whatsapp: ['contact'],
  duration: ['long', 'timeline'],
  time: ['timeline', 'duration'],
  warranty: ['guarantee', 'aftercare'],
  guarantee: ['warranty', 'aftercare'],
};

export function normalise(input: string): string {
  return input
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Very light stemmer: enough to align plurals and common suffixes. */
export function stem(word: string): string {
  if (word.length <= 3) return word;
  if (/(sses|ies)$/.test(word)) return word.replace(/(sses)$/, 'ss').replace(/ies$/, 'y');
  if (/ss$/.test(word)) return word;
  if (/ing$/.test(word) && word.length > 5) return word.slice(0, -3);
  if (/ed$/.test(word) && word.length > 4) return word.slice(0, -2);
  if (/ly$/.test(word) && word.length > 4) return word.slice(0, -2);
  if (/s$/.test(word)) return word.slice(0, -1);
  return word;
}

export interface QueryTerms {
  literal: Set<string>;
  inferred: Set<string>;
}

/**
 * Split a query into literal words (plus their stems) and inferred synonyms.
 * Inferred terms score at a discount: "call me" should not look as much like a
 * generic contact question as a literal mention of "phone" does.
 */
export function queryTerms(input: string): QueryTerms {
  const literal = new Set<string>();
  const inferred = new Set<string>();
  for (const word of normalise(input).split(' ')) {
    if (word.length < 2 || STOPWORDS.has(word)) continue;
    literal.add(word);
    if (word.length > 4) literal.add(stem(word));
    const syn = SYNONYMS[word];
    if (syn) syn.forEach((s) => inferred.add(s));
    if (word.length > 4) {
      const syn2 = SYNONYMS[stem(word)];
      if (syn2) syn2.forEach((s) => inferred.add(s));
    }
  }
  for (const term of literal) inferred.delete(term);
  return { literal, inferred };
}

/**
 * Tokenise a phrase.
 *
 * `expand` is true for user input, where everyday words are mapped onto the
 * trigger vocabulary, and false when indexing the knowledge base itself —
 * expanding both sides double-counts and makes generic words look decisive.
 */
export function tokenise(input: string, expand = true): string[] {
  const base = normalise(input)
    .split(' ')
    .filter((w) => w.length > 1 && !STOPWORDS.has(w));
  const expanded = new Set<string>();
  for (const word of base) {
    expanded.add(word);
    if (expand) {
      const syn = SYNONYMS[word];
      if (syn) syn.forEach((s) => expanded.add(s));
    }
    if (word.length > 4) {
      const stemmed = stem(word);
      expanded.add(stemmed);
      if (expand) {
        const syn = SYNONYMS[stemmed];
        if (syn) syn.forEach((s) => expanded.add(s));
      }
    }
  }
  return [...expanded];
}

export function levenshtein(a: string, b: string): number {
  if (a === b) return 0;
  if (!a.length) return b.length;
  if (!b.length) return a.length;
  let prev = new Array<number>(b.length + 1);
  let curr = new Array<number>(b.length + 1);
  for (let j = 0; j <= b.length; j++) prev[j] = j;
  for (let i = 1; i <= a.length; i++) {
    curr[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      const del = (prev[j] ?? 0) + 1;
      const ins = (curr[j - 1] ?? 0) + 1;
      const sub = (prev[j - 1] ?? 0) + cost;
      curr[j] = Math.min(del, ins, sub);
    }
    const tmp = prev;
    prev = curr;
    curr = tmp;
  }
  return prev[b.length] ?? 0;
}

/** Fuzzy equality for words longer than 4 chars: distance <= 1 (<=2 if >7). */
function fuzzyEqual(a: string, b: string): boolean {
  if (a === b) return true;
  if (a.length < 5 || b.length < 5) return false;
  const limit = a.length > 7 && b.length > 7 ? 2 : 1;
  return levenshtein(a, b) <= limit;
}

/**
 * Vocabulary that identifies an intent's own subject. When the user's words
 * contain it, that intent is almost certainly what they mean, so it earns a
 * proximity bonus on top of the token score.
 */
const TOPIC_TERMS: Record<string, string[]> = {
  pricing: ['price', 'pricing', 'cost', 'budget', 'rate', 'charges', 'fees', 'expensive'],
  quotation: ['quotation', 'quote', 'estimate'],
  timelines: ['timeline', 'duration', 'schedule', 'programme'],
  portfolio: ['portfolio', 'gallery', 'case study', 'projects'],
  warranty: ['warranty', 'guarantee', 'aftercare'],
  documentation: ['documentation', 'documents', 'drawings'],
  hvac: ['hvac', 'ventilation', 'air conditioning', 'cooling'],
};

interface IndexedIntent {
  intent: KbIntent;
  terms: string[];
  phrases: string[];
  /** Stopword-free phrases, so "hvac for office" still matches "hvac for the office". */
  compactPhrases: string[];
}

/** Normalise then drop stopwords, keeping word order. */
function compact(input: string): string {
  return normalise(input)
    .split(' ')
    .filter((w) => w && !STOPWORDS.has(w))
    .join(' ');
}

export interface Matcher {
  match(input: string): MatchResult;
  /** Top-N scored intents for a query — used by tests and the KB audit script. */
  debug(input: string, limit?: number): Array<{ id: string; score: number; matched: string[] }>;
  intents: IndexedIntent[];
}

export function createMatcher(kb: Kb): Matcher {
  const intents: IndexedIntent[] = kb.intents.map((intent) => {
    const terms = new Set<string>();
    const phrases = new Set<string>();
    const compactPhrases = new Set<string>();
    for (const trigger of intent.triggers) {
      const normalisedTrigger = normalise(trigger).trim();
      if (normalisedTrigger) phrases.add(normalisedTrigger);
      const compactTrigger = compact(trigger);
      if (compactTrigger) compactPhrases.add(compactTrigger);
      for (const token of tokenise(trigger, false)) terms.add(token);
    }
    return { intent, terms: [...terms], phrases: [...phrases], compactPhrases: [...compactPhrases] };
  });

  // Inverse document frequency over trigger tokens: rarer terms weigh more.
  const docFreq = new Map<string, number>();
  for (const entry of intents) {
    for (const term of entry.terms) docFreq.set(term, (docFreq.get(term) ?? 0) + 1);
  }
  const total = intents.length;
  const idf = (term: string): number => Math.log((total + 1) / ((docFreq.get(term) ?? 1) + 0.5));

  function scoreIntent(input: string, terms: QueryTerms, entry: IndexedIntent): { score: number; matched: string[] } {
    let score = 0;
    const matched: string[] = [];
    const set = new Set(entry.terms);

    // Phrase evidence outranks scattered tokens: "glass partition for office"
    // should resolve to the glazing intent, not to the generic commercial one.
    const normalisedInput = ` ${normalise(input)} `;
    const compactInput = ` ${compact(input)} `;
    for (const phrase of entry.phrases) {
      const wordCount = phrase.split(' ').length;
      if (wordCount < 2) continue;
      if (normalisedInput.includes(` ${phrase} `)) {
        score += 2.6 + Math.min(2.8, wordCount * 0.5);
        matched.push(phrase);
      }
    }
    for (const phrase of entry.compactPhrases) {
      const words = phrase.split(' ');
      if (words.length < 2) continue;
      // Skip phrases already credited verbatim above.
      if (normalisedInput.includes(` ${phrase} `)) continue;
      if (compactInput.includes(` ${phrase} `)) {
        score += 2.2 + Math.min(2.2, words.length * 0.4);
        matched.push(phrase);
      }
    }

    for (const phrase of TOPIC_TERMS[entry.intent.id] ?? []) {
      if (normalisedInput.includes(` ${phrase} `)) score += 1.2;
    }

    for (const token of [...terms.literal, ...terms.inferred]) {
      const inferred = !terms.literal.has(token);
      if (set.has(token)) {
        score += idf(token) * (inferred ? 0.7 : 1);
        matched.push(token);
        continue;
      }
      // Fuzzy: only for tokens that are not already an exact hit.
      let fuzzyHit: string | null = null;
      for (const term of entry.terms) {
        if (fuzzyEqual(token, term)) {
          fuzzyHit = term;
          break;
        }
      }
      if (fuzzyHit) {
        score += idf(fuzzyHit) * (inferred ? 0.4 : 0.55); // discounted
        matched.push(fuzzyHit);
      }
    }
    // No breadth normalisation: IDF already discounts terms that many intents
    // share, and normalising again rewards intents with very short trigger lists.
    return { score, matched };
  }

  const HANDOFF_CUE = /\b(call me|phone me|ring me|whatsapp me|message me|speak to (a )?human|talk to (a )?human|speak to (a )?person|real person)\b/;
  const PRICE_CUE = /\b(how much|cost|costing|price|pricing|rate|rates|charges|fees|budget|expensive|cheap)\b/;
  const QUOTE_CUE = /\b(quotation|quote|quoted|estimate|estimation)\b/;

  function match(input: string): MatchResult {
    const terms = queryTerms(input);
    const normalised = normalise(input);
    const pricing = intents.find((entry) => entry.intent.id === 'pricing');
    const quotation = intents.find((entry) => entry.intent.id === 'quotation');

    // "Call me please" is a request to be contacted, not a question about the
    // contact page, so route it to the handoff intent before scoring.
    const handoff = intents.find((entry) => entry.intent.id === 'human-handoff');
    if (handoff && HANDOFF_CUE.test(normalised)) {
      const detail = scoreIntent(input, terms, handoff);
      return {
        intent: handoff.intent,
        score: Number(detail.score.toFixed(3)),
        runnerUpScore: 0,
        margin: Number(detail.score.toFixed(3)),
        matchedTerms: detail.matched,
      };
    }

    // An explicit price question is answered as a pricing question even when it
    // also names a service — that is the intent behind the words.
    if (pricing && PRICE_CUE.test(normalised) && !QUOTE_CUE.test(normalised)) {
      const detail = scoreIntent(input, terms, pricing);
      return {
        intent: pricing.intent,
        score: Number(detail.score.toFixed(3)),
        runnerUpScore: 0,
        margin: Number(detail.score.toFixed(3)),
        matchedTerms: detail.matched,
      };
    }
    if (quotation && QUOTE_CUE.test(normalised) && PRICE_CUE.test(normalised)) {
      const detail = scoreIntent(input, terms, quotation);
      return {
        intent: quotation.intent,
        score: Number(detail.score.toFixed(3)),
        runnerUpScore: 0,
        margin: Number(detail.score.toFixed(3)),
        matchedTerms: detail.matched,
      };
    }

    const empty: MatchResult = { intent: null, score: 0, runnerUpScore: 0, margin: 0, matchedTerms: [] };
    // A greeting such as "who are you" is all stopwords; phrase evidence can
    // still carry it, so only give up when there is no text at all.
    if (!normalised) return empty;

    const scored = intents
      .map((entry) => ({ entry, ...scoreIntent(input, terms, entry) }))
      .sort((a, b) => b.score - a.score);

    const best = scored[0];
    const second = scored[1];
    if (!best) return empty;

    const bestScore = best.score;
    const secondScore = second ? second.score : 0;
    const margin = bestScore - secondScore;

    // Absolute floor plus a margin so ambiguous input falls back rather than guesses.
    const MIN_SCORE = 0.95;
    const MIN_MARGIN = 0.3;
    const confident = bestScore >= MIN_SCORE && (margin >= MIN_MARGIN || bestScore > MIN_SCORE * 2.2);

    return {
      intent: confident ? best.entry.intent : null,
      score: Number(bestScore.toFixed(3)),
      runnerUpScore: Number(secondScore.toFixed(3)),
      margin: Number(margin.toFixed(3)),
      matchedTerms: confident ? best.matched : [],
    };
  }

  function debug(input: string, limit = 5): Array<{ id: string; score: number; matched: string[] }> {
    const terms = queryTerms(input);
    return intents
      .map((entry) => {
        const { score, matched } = scoreIntent(input, terms, entry);
        return { id: entry.intent.id, score: Number(score.toFixed(3)), matched };
      })
      .sort((a, b) => b.score - a.score)
      .slice(0, limit)
      .filter((row) => row.score > 0);
  }

  return { match, debug, intents };
}

/** Build the answer for an intent, resolving config-driven answers elsewhere. */
export function answerFor(intent: KbIntent): string {
  if (intent.answer) return intent.answer;
  throw new Error(`Intent ${intent.id} is config-driven and must be resolved by the caller`);
}
