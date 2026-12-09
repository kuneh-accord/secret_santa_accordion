import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import nacl from "tweetnacl";
import { formatPublicKey } from "../src/lib/keys.ts";
import { buildParticipants, guessMapping, readCsv, readXlsx } from "../src/lib/importer.ts";

const xlsx = () => readFileSync(new URL("../samples/forms-export-sample.xlsx", import.meta.url));
const csv = () => readFileSync(new URL("../samples/forms-export-sample.csv", import.meta.url), "utf8");

describe("reading the Forms export", () => {
  it("reads the Excel file", async () => {
    const t = await readXlsx(xlsx());
    expect(t.headers).toHaveLength(13);
    expect(t.rows).toHaveLength(27);
    expect(t.headers[7]).toBe("Your work email");
  });
  it("reads the same data from csv", () => {
    const t = readCsv(csv());
    expect(t.headers).toHaveLength(13);
    expect(t.rows).toHaveLength(27);
  });
  it("handles quotes, commas, semicolons and blank lines in csv", () => {
    const t = readCsv('a;b;c\r\n"x;1";"he said ""hi""";z\r\n\r\n');
    expect(t.headers).toEqual(["a", "b", "c"]);
    expect(t.rows).toEqual([["x;1", 'he said "hi"', "z"]]);
  });
});

describe("guessing columns", () => {
  it("picks the typed email/name over Forms' automatic 'anonymous' columns", async () => {
    const t = await readXlsx(xlsx());
    const m = guessMapping(t.headers, t.rows);
    expect(t.headers[m.email]).toBe("Your work email");
    expect(t.headers[m.name]).toBe("Your name");
    expect(t.headers[m.participating]).toContain("taking part");
    expect(t.headers[m.team]).toBe("Your team");
    expect([m.idea1, m.idea2, m.idea3].map((i) => t.headers[i])).toEqual(["Gift idea 1", "Gift idea 2", "Gift idea 3"]);
    expect(t.headers[m.key]).toBe("Your key code");
    expect(t.headers[m.timestamp]).toBe("Completion time");
  });
  it("uses the automatic Email column when it holds real emails", () => {
    const m = guessMapping(["Email", "Name", "Team"], [["a@x.com", "A", "T"], ["b@x.com", "B", "T"]]);
    expect(m.email).toBe(0);
    expect(m.name).toBe(1);
  });
});

describe("turning rows into participants", () => {
  it("imports the sample and flags the edge cases", async () => {
    const t = await readXlsx(xlsx());
    const r = buildParticipants(t, guessMapping(t.headers, t.rows));
    expect(r.participants).toHaveLength(24);
    expect(r.stats.declined).toBe(1);
    expect(r.stats.duplicatesMerged).toBe(1);
    // the mistyped email is rejected with a clear reason
    const bad = r.issues.find((i) => i.email === "lakshmi.pai@example");
    expect(bad?.level).toBe("error");
    expect(bad?.message).toContain("not a valid email");
    // latest submission wins
    const aarav = r.participants.find((p) => p.email === "aarav.mehta@example.com")!;
    expect(aarav.ideas.includes("Old idea one")).toBe(false);
    // spelling variants of a team name become one team
    const finance = r.participants.filter((p) => p.team.toLowerCase() === "finance ops");
    expect(finance).toHaveLength(5);
    expect(new Set(finance.map((p) => p.team)).size).toBe(1);
  });
  it("gives the same result from csv as from xlsx", async () => {
    const tx = await readXlsx(xlsx());
    const tc = readCsv(csv());
    const a = buildParticipants(tx, guessMapping(tx.headers, tx.rows)).participants.map((p) => p.email).sort();
    const b = buildParticipants(tc, guessMapping(tc.headers, tc.rows)).participants.map((p) => p.email).sort();
    expect(b).toEqual(a);
  });
  it("skips people the organizer already removed", async () => {
    const t = await readXlsx(xlsx());
    const r = buildParticipants(t, guessMapping(t.headers, t.rows), ["Diya.Nair@example.com"]);
    expect(r.participants).toHaveLength(23);
  });
  it("leaves out rows with no email, bad email, no team, or no key code", () => {
    const headers = ["Email", "Name", "Team", "Key code"];
    const good = formatPublicKey(nacl.randomBytes(32));
    const r = buildParticipants(
      { headers, rows: [["", "A", "T", good], ["nope", "B", "T", good], ["c@x.com", "C", "", good], ["d@x.com", "D", "T", ""], ["e@x.com", "E", "T", "SSP-12345"]] },
      guessMapping(headers),
    );
    expect(r.participants).toHaveLength(0);
    expect(r.issues).toHaveLength(5);
    expect(r.issues[3].message).toContain("not given a key code");
    expect(r.issues[4].message).toContain("mistyped");
  });
  it("rejects two people sharing one key code", () => {
    const headers = ["Email", "Name", "Team", "Key code"];
    const a = formatPublicKey(nacl.randomBytes(32));
    const b = formatPublicKey(nacl.randomBytes(32));
    const r = buildParticipants(
      { headers, rows: [["a@x.com", "A", "T", a], ["b@x.com", "B", "T", a], ["c@x.com", "C", "T", b]] },
      guessMapping(headers),
    );
    expect(r.participants.map((p) => p.email)).toEqual(["c@x.com"]);
    expect(r.issues.filter((i) => i.message.includes("same as someone else")).length).toBe(2);
  });
});
