import { describe, it, expect } from "vitest";
import { chainPairs, giverOf, randomChain, receiverOf, removeFromChain, replaceInChain } from "../src/lib/pairing.ts";
import { suggestAssignments, buildGroups, moveTeam, groupsTooSmall } from "../src/lib/teams.ts";

const ids = (n: number, p = "p") => Array.from({ length: n }, (_, i) => `${p}${i}`);

describe("gift chain", () => {
  it("is one loop: nobody gets themselves, everyone gives once and receives once", () => {
    for (let n = 3; n < 40; n++) {
      const members = ids(n);
      const chain = randomChain(members);
      const pairs = chainPairs(chain);
      expect(pairs).toHaveLength(n);
      expect(new Set(pairs.map((p) => p[0])).size).toBe(n);
      expect(new Set(pairs.map((p) => p[1])).size).toBe(n);
      for (const [g, r] of pairs) expect(g === r).toBe(false);
      // following receivers returns to the start after exactly n steps: a single loop
      let cur = chain[0];
      for (let i = 0; i < n; i++) cur = receiverOf(chain, cur);
      expect(cur).toBe(chain[0]);
    }
  });
  it("is genuinely random", () => {
    const seen = new Set<string>();
    for (let i = 0; i < 40; i++) seen.add(randomChain(ids(8)).join(","));
    expect(seen.size).toBeGreaterThan(30);
  });
  it("delete closes the gap: A -> X -> B becomes A -> B", () => {
    const chain = ["a", "x", "b", "c"];
    const next = removeFromChain(chain, "x");
    expect(receiverOf(next, "a")).toBe("b");
    expect(giverOf(next, "b")).toBe("a");
    expect(next).toHaveLength(3);
  });
  it("replace keeps the exact position", () => {
    const chain = ["a", "x", "b", "c"];
    const next = replaceInChain(chain, "x", "n");
    expect(receiverOf(next, "a")).toBe("n");
    expect(receiverOf(next, "n")).toBe("b");
  });
});

describe("team merging", () => {
  const team = (name: string, n: number) => ({ name, memberIds: ids(n, name) });
  const sizes = (groups: ReturnType<typeof buildGroups>) => groups.map((g) => g.memberIds.length).sort((a, b) => a - b);

  it("leaves big teams alone", () => {
    const teams = [team("A", 5), team("B", 4)];
    const g = buildGroups(teams, suggestAssignments(teams));
    expect(sizes(g)).toEqual([4, 5]);
  });
  it("merges 2 + 2 into one group of 4", () => {
    const teams = [team("A", 6), team("B", 2), team("C", 2)];
    const g = buildGroups(teams, suggestAssignments(teams));
    expect(sizes(g)).toEqual([4, 6]);
    expect(groupsTooSmall(g)).toHaveLength(0);
  });
  it("merges 3 + 1 and 1 + 1 + 2 sensibly", () => {
    const a = [team("A", 3), team("B", 1)];
    expect(sizes(buildGroups(a, suggestAssignments(a)))).toEqual([4]);
    const b = [team("A", 1), team("B", 1), team("C", 2)];
    expect(sizes(buildGroups(b, suggestAssignments(b)))).toEqual([4]);
  });
  it("sends a lone leftover into the smallest existing group", () => {
    const teams = [team("A", 7), team("B", 4), team("C", 1)];
    const g = buildGroups(teams, suggestAssignments(teams));
    expect(sizes(g)).toEqual([5, 7]);
    expect(g.find((x) => x.teams.includes("C"))!.teams).toContain("B");
  });
  it("never leaves a group under 4 when there are enough people overall", () => {
    for (let trial = 0; trial < 200; trial++) {
      const count = 2 + Math.floor(Math.random() * 7);
      const teams = Array.from({ length: count }, (_, i) => team(`T${i}`, 1 + Math.floor(Math.random() * 7)));
      const total = teams.reduce((n, t) => n + t.memberIds.length, 0);
      const g = buildGroups(teams, suggestAssignments(teams));
      expect(g.reduce((n, x) => n + x.memberIds.length, 0)).toBe(total);
      if (total >= 4) expect(groupsTooSmall(g)).toHaveLength(0);
    }
  });
  it("lets the organizer move a team", () => {
    const teams = [team("A", 6), team("B", 5), team("C", 2), team("D", 2)];
    let a = suggestAssignments(teams);
    a = moveTeam(a, "C", "B"); // C joins B instead
    const g = buildGroups(teams, a);
    expect(g.find((x) => x.teams.includes("C"))!.teams).toContain("B");
  });
  it("flags everything-too-small as too small", () => {
    const teams = [team("A", 1), team("B", 2)];
    expect(groupsTooSmall(buildGroups(teams, suggestAssignments(teams)))).toHaveLength(1);
  });
});
