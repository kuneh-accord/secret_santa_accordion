import { describe, it, expect } from "vitest";
import { clusterIdeas, fairBoard, ideaTokens } from "../src/lib/ideas.ts";

describe("idea grouping", () => {
  it("treats wording variants as one idea", () => {
    const c = clusterIdeas([["Coffee mug"], ["mugs"], ["a mug for coffee"], ["Coffee Mug!"]]);
    const top = c[0];
    expect(top.count).toBe(4);
    expect(top.label.toLowerCase()).toBe("coffee mug");
  });
  it("understands common synonyms", () => {
    const c = clusterIdeas([["chai"], ["Tea"], ["green tea"], ["books"], ["a good novel"]]);
    const labels = c.map((x) => x.count);
    expect(labels[0]).toBeGreaterThanOrEqual(2);
    expect(ideaTokens("Chocolates")).toEqual(["chocolate"]);
    expect(ideaTokens("T-shirt")).toEqual(["tshirt"]);
  });
  it("tolerates a small typo in longer words", () => {
    const c = clusterIdeas([["chocolate"], ["choclate"], ["chocolatte"]]);
    expect(c).toHaveLength(1);
  });
  it("keeps different ideas apart", () => {
    const c = clusterIdeas([["coffee mug"], ["board game"], ["plant"], ["notebook"]]);
    expect(c).toHaveLength(4);
  });
  it("counts people, not mentions", () => {
    const c = clusterIdeas([["mug", "coffee mug", "mugs"], ["mug"]]);
    expect(c[0].count).toBe(2);
  });
});

describe("team wishlist board (15, fair)", () => {
  const W = ["telescope", "umbrella", "kettle", "skateboard", "lantern", "harmonica", "compass", "backgammon", "hammock", "wristwatch", "binoculars", "typewriter", "scarf", "drone", "guitar", "paintbrush", "thermos", "yoyo", "globe", "apron", "tripod", "mixer", "sketchpad", "fountain", "trumpet", "helmet", "snorkel", "origami", "bookend", "kaleidoscope", "ladder", "pillow", "trowel", "sundial", "abacus", "bagpipe", "cymbal", "dumbbell", "easel", "flute", "gazebo", "harness", "igloo", "jigsaw", "kayak", "lasso", "magnet", "nutcracker", "oboe", "parasol", "quill", "raft", "saddle", "teapot", "ukulele", "vase", "windmill", "xylophone", "yacht", "zipper"];
  // person i has three clearly different ideas: W[3i], W[3i+1], W[3i+2]
  const team = (n: number) => Array.from({ length: n }, (_, i) => [W[3 * i], W[3 * i + 1], W[3 * i + 2]]);
  const col = (n: number, k: number) => new Set(team(n).map((p) => p[k].toLowerCase()));
  const lower = (b: string[]) => b.map((x) => x.toLowerCase());

  it("a team of 10 gets everyone's first preference, then 5 second preferences at random", () => {
    const board = lower(fairBoard(team(10), "seed"));
    expect(board).toHaveLength(15);
    for (const f of col(10, 0)) expect(board).toContain(f);
    expect(board.filter((x) => col(10, 1).has(x))).toHaveLength(5);
    expect(board.filter((x) => col(10, 2).has(x))).toHaveLength(0);
  });
  it("a team of 15 gets exactly everyone's first preference", () => {
    const board = lower(fairBoard(team(15), "seed"));
    expect(board).toHaveLength(15);
    expect(new Set(board)).toEqual(col(15, 0));
  });
  it("a team of 7 gets the first two of each, plus one third preference at random", () => {
    const board = lower(fairBoard(team(7), "seed"));
    expect(board).toHaveLength(15);
    for (const f of col(7, 0)) expect(board).toContain(f);
    for (const f of col(7, 1)) expect(board).toContain(f);
    expect(board.filter((x) => col(7, 2).has(x))).toHaveLength(1);
  });
  it("a team of 5 gets all three of each", () => {
    expect(fairBoard(team(5), "seed")).toHaveLength(15);
  });
  it("a team bigger than 15 gets 15 first preferences", () => {
    const board = lower(fairBoard(team(20), "seed"));
    expect(board).toHaveLength(15);
    expect(board.every((x) => col(20, 0).has(x))).toBe(true);
  });
  it("a small team just gets everything it has", () => {
    expect(fairBoard(team(3), "seed")).toHaveLength(9);
    expect(fairBoard([["mug"], ["plant"], ["book"]], "seed")).toHaveLength(3);
  });
  it("counts similar ideas once and keeps filling from later preferences", () => {
    const board = fairBoard([["mug", "plant"], ["coffee mug", "book"], ["mugs", "tea"]], "seed");
    expect(board.filter((x) => /mug/i.test(x))).toHaveLength(1);
    expect(board).toHaveLength(4);
  });
  it("is the same for the same seed and does not follow the people order", () => {
    expect(fairBoard(team(7), "same")).toEqual(fairBoard(team(7), "same"));
    const orders = new Set(Array.from({ length: 20 }, (_, i) => fairBoard(team(7), `s${i}`).join("|")));
    expect(orders.size).toBeGreaterThan(5);
  });
  it("copes with empty input", () => {
    expect(fairBoard([], "s")).toEqual([]);
    expect(fairBoard([[], []], "s")).toEqual([]);
  });
});
