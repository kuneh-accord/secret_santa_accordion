// The gift chain. Each team gets ONE loop: A gives to B, B to C, ... last gives to A.
// That guarantees nobody gets themselves, nobody is skipped, and removing or
// replacing a person is a tiny, local change.

export function randomInt(maxExclusive: number): number {
  if (maxExclusive <= 1) return 0;
  const limit = Math.floor(0x1_0000_0000 / maxExclusive) * maxExclusive;
  const buf = new Uint32Array(1);
  do {
    crypto.getRandomValues(buf);
  } while (buf[0] >= limit);
  return buf[0] % maxExclusive;
}

export function shuffle<T>(items: readonly T[]): T[] {
  const a = items.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export function randomChain(ids: readonly string[]): string[] {
  return shuffle(ids);
}

export function receiverOf(chain: readonly string[], id: string): string {
  const i = chain.indexOf(id);
  if (i < 0) throw new Error(`${id} is not in the chain`);
  return chain[(i + 1) % chain.length];
}

export function giverOf(chain: readonly string[], id: string): string {
  const i = chain.indexOf(id);
  if (i < 0) throw new Error(`${id} is not in the chain`);
  return chain[(i - 1 + chain.length) % chain.length];
}

/** Removes someone; their giver now gives to their receiver (A -> X -> B becomes A -> B). */
export function removeFromChain(chain: readonly string[], id: string): string[] {
  return chain.filter((x) => x !== id);
}

/** Puts a new person into the exact position of the old one. */
export function replaceInChain(chain: readonly string[], oldId: string, newId: string): string[] {
  if (!chain.includes(oldId)) throw new Error(`${oldId} is not in the chain`);
  return chain.map((x) => (x === oldId ? newId : x));
}

export function chainPairs(chain: readonly string[]): [string, string][] {
  return chain.map((id, i) => [id, chain[(i + 1) % chain.length]]);
}
