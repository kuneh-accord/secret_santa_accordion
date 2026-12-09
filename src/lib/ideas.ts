// Gift ideas are free text, so "coffee mug", "Mugs!" and "a mug for coffee" should
// count as the same idea. This groups similar ideas, ranks them by how many
// teammates wrote them, and builds the team wishlist board fairly: everyone's first
// preference first, then second preferences, then third, with random picks when a round does not fit.

import { BOARD_SIZE, MAX_IDEAS_PER_PERSON, MAX_IDEA_LENGTH } from "./config.ts";

const STOP_WORDS = new Set([
  "a", "an", "the", "some", "any", "for", "of", "and", "to", "my", "me", "with", "in", "on", "good", "nice", "new",
  "gift", "something", "anything", "like", "i", "would", "want", "love", "small", "big", "best", "pack", "box",
]);

// Many words, one idea. Add more here as you see real data. Keys are singular, lower-case.
const SYNONYMS: Record<string, string> = {
  chai: "tea", coffee: "coffee", espresso: "coffee", latte: "coffee", nescafe: "coffee", brew: "coffee",
  novel: "book", reading: "book", read: "book", kindle: "book", ebook: "book", comic: "book",
  choco: "chocolate", chocolates: "chocolate", cocoa: "chocolate", cadbury: "chocolate", ferrero: "chocolate",
  mithai: "sweet", candy: "sweet", dessert: "sweet", cake: "sweet", laddoo: "sweet",
  cup: "mug", tumbler: "mug", flask: "bottle", sipper: "bottle",
  succulent: "plant", bonsai: "plant", terrarium: "plant", cactus: "plant", greenery: "plant",
  diary: "notebook", journal: "notebook", planner: "notebook", notepad: "notebook",
  pens: "pen", pencil: "pen", marker: "pen",
  earphone: "headphone", earbud: "headphone", airpod: "headphone", headset: "headphone",
  fragrance: "perfume", deodorant: "perfume", deo: "perfume", cologne: "perfume", attar: "perfume",
  munchies: "snack", chips: "snack", namkeen: "snack", popcorn: "snack", nuts: "snack",
  boardgame: "game", puzzle: "game", cards: "game", chess: "game", ludo: "game", lego: "game",
  purse: "wallet", backpack: "bag", tote: "bag", pouch: "bag",
  candles: "candle", diya: "candle", incense: "candle", aroma: "candle",
  moisturiser: "skincare", moisturizer: "skincare", lotion: "skincare", facewash: "skincare", selfcare: "skincare", spa: "skincare",
  tee: "tshirt", tshirts: "tshirt", hoodie: "sweater", sweatshirt: "sweater", jacket: "sweater",
  charger: "gadget", powerbank: "gadget", cable: "gadget", stand: "gadget", speaker: "gadget",
  voucher: "giftcard", coupon: "giftcard", amazon: "giftcard", card: "giftcard",
  cushion: "pillow", blanket: "pillow", throw: "pillow",
};

function stem(token: string): string {
  if (token.length > 4 && token.endsWith("ies")) return token.slice(0, -3) + "y";
  if (token.length > 4 && /(ses|xes|ches|shes)$/.test(token)) return token.slice(0, -2);
  if (token.length > 3 && token.endsWith("s") && !token.endsWith("ss")) return token.slice(0, -1);
  return token;
}

/** Tidied words in the order they were written (duplicates removed). */
function orderedTokens(raw: string): string[] {
  const cleaned = raw
    .normalize("NFKD")
    .replace(/\p{M}+/gu, "")
    .toLowerCase()
    .replace(/t-shirt/g, "tshirt")
    .replace(/&/g, " and ")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
  const out = new Set<string>();
  for (const word of cleaned.split(" ")) {
    if (!word) continue;
    const s = stem(word);
    const canon = SYNONYMS[word] ?? SYNONYMS[s] ?? s;
    if (!STOP_WORDS.has(canon) && !STOP_WORDS.has(word)) out.add(canon);
  }
  return [...out];
}

export function ideaTokens(raw: string): string[] {
  return orderedTokens(raw).sort();
}

/** The last word of a phrase is usually the thing itself: "coffee mug" is a kind of "mug". */
function headToken(raw: string): string | null {
  const t = orderedTokens(raw);
  return t.length > 0 ? t[t.length - 1] : null;
}

/** Stable identity of an idea after tidying. Used to remember organizer edits. */
export function ideaKey(raw: string): string {
  const tokens = ideaTokens(raw);
  return tokens.length > 0 ? tokens.join("+") : raw.trim().toLowerCase();
}

function editDistanceAtMostOne(a: string, b: string): boolean {
  if (a === b) return true;
  if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  let j = 0;
  let edits = 0;
  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) {
      i++;
      j++;
    } else {
      if (++edits > 1) return false;
      if (a.length > b.length) i++;
      else if (a.length < b.length) j++;
      else {
        i++;
        j++;
      }
    }
  }
  return edits + (a.length - i) + (b.length - j) <= 1;
}

function sameToken(a: string, b: string): boolean {
  return a === b || (a.length >= 5 && b.length >= 5 && editDistanceAtMostOne(a, b));
}

function similarity(a: string[], b: string[]): number {
  if (a.length === 0 || b.length === 0) return 0;
  const shared = a.filter((x) => b.some((y) => sameToken(x, y))).length;
  return shared / (a.length + b.length - shared);
}

export interface IdeaCluster {
  label: string;
  /** Number of different people who wrote this idea. */
  count: number;
  keys: string[];
  raws: string[];
}

interface Item {
  raw: string;
  key: string;
  tokens: string[];
  head: string | null;
  person: number;
}

function clean(raw: string): string {
  return raw.trim().replace(/\s+/g, " ").slice(0, MAX_IDEA_LENGTH);
}

function capitalise(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

export function clusterIdeas(ideasByPerson: string[][]): IdeaCluster[] {
  const items: Item[] = [];
  ideasByPerson.forEach((ideas, person) => {
    for (const raw of ideas.map(clean).filter(Boolean)) {
      const key = ideaKey(raw);
      items.push({ raw, key, tokens: ideaTokens(raw), head: headToken(raw), person });
    }
  });

  // 1. automatic grouping
  const clusters: { tokens: string[]; items: Item[] }[] = [];
  for (const item of items) {
    let best = -1;
    let bestScore = 0;
    clusters.forEach((c, i) => {
      let score = item.tokens.length === 0 ? (c.items[0].key === item.key ? 1 : 0) : similarity(item.tokens, c.tokens);
      // "mug" joins "coffee mug", and "coffee mug" joins "mug" (but "coffee" does not join "coffee mug").
      if (item.tokens.length === 1 && c.items.some((x) => x.tokens.length > 1 && x.head && sameToken(x.head, item.tokens[0]))) score = Math.max(score, 1);
      if (item.tokens.length > 1 && item.head && c.tokens.length === 1 && sameToken(item.head, c.tokens[0])) score = Math.max(score, 1);
      if (score > bestScore) {
        bestScore = score;
        best = i;
      }
    });
    if (best >= 0 && bestScore >= 0.67) clusters[best].items.push(item);
    else clusters.push({ tokens: item.tokens, items: [item] });
  }

  return clusters
    .map((c) => {
      const keys = [...new Set(c.items.map((i) => i.key))];
      // Label = the most common wording of the most common version of the idea.
      const keyFreq = new Map<string, number>();
      for (const i of c.items) keyFreq.set(i.key, (keyFreq.get(i.key) ?? 0) + 1);
      const topKey = [...keyFreq.entries()].sort((x, y) => y[1] - x[1] || y[0].length - x[0].length)[0][0];
      const freq = new Map<string, number>();
      for (const i of c.items.filter((x) => x.key === topKey)) {
        const text = i.raw.toLowerCase().replace(/[!.?\s]+$/g, "");
        freq.set(text, (freq.get(text) ?? 0) + 1);
      }
      const common = [...freq.entries()].sort((x, y) => y[1] - x[1] || x[0].length - y[0].length)[0][0];
      return {
        label: capitalise(common),
        count: new Set(c.items.map((i) => i.person)).size,
        keys,
        raws: c.items.map((i) => i.raw),
      };
    })
    .sort((x, y) => y.count - x.count || x.label.localeCompare(y.label));
}

/** Small deterministic random generator, so a team's board stays the same when it is recomputed. */
function seededRandom(seed: string): () => number {
  let h = 1779033703 ^ seed.length;
  for (let i = 0; i < seed.length; i++) {
    h = Math.imul(h ^ seed.charCodeAt(i), 3432918353);
    h = (h << 13) | (h >>> 19);
  }
  let a = h >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t = (t + Math.imul(t ^ (t >>> 7), t | 61)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffled<T>(items: T[], rnd: () => number): T[] {
  const a = items.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/**
 * The team wishlist: `limit` ideas, no names.
 * Round 1 takes everyone's first preference, round 2 everyone's second, round 3 everyone's third.
 * If a round has more ideas than room left, the rest are picked at random. Similar ideas count once.
 * The same seed always gives the same board.
 */
export function fairBoard(ideasByPerson: string[][], seed: string, limit = BOARD_SIZE): string[] {
  const rnd = seededRandom(seed);
  const clusters = clusterIdeas(ideasByPerson);
  const clusterOf = new Map<string, number>();
  clusters.forEach((c, i) => c.raws.forEach((raw) => clusterOf.set(clean(raw), i)));

  const people = ideasByPerson.map((ideas) => ideas.map(clean).filter(Boolean));
  const chosen: number[] = [];
  const taken = new Set<number>();

  for (let round = 0; round < MAX_IDEAS_PER_PERSON && chosen.length < limit; round++) {
    const candidates: number[] = [];
    for (const ideas of people) {
      const idea = ideas[round];
      const c = idea === undefined ? undefined : clusterOf.get(idea);
      if (c !== undefined && !taken.has(c) && !candidates.includes(c)) candidates.push(c);
    }
    const room = limit - chosen.length;
    for (const c of candidates.length <= room ? candidates : shuffled(candidates, rnd).slice(0, room)) {
      chosen.push(c);
      taken.add(c);
    }
  }
  return shuffled(chosen, rnd).map((c) => clusters[c].label);
}
