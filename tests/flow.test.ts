import { describe, it, expect } from "vitest";
import nacl from "tweetnacl";
import { readFileSync } from "node:fs";
import { buildParticipants, guessMapping, readCsv, readXlsx } from "../src/lib/importer.ts";
import { deriveKeyPair, formatPublicKey } from "../src/lib/keys.ts";
import {
  activeTeams, applyImport, currentGroups, drawProblems, emptyState, emailForCode, markPublished, needsBackup, needsPublish,
  removePerson, replacePerson, runDraw, withAssignments,
} from "../src/lib/organizer.ts";
import type { OrganizerState } from "../src/lib/organizer.ts";
import { buildPairingsFile, publishProblems } from "../src/lib/publish.ts";
import type { PairingsFile } from "../src/lib/publish.ts";
import { emailLabel, open } from "../src/lib/seal.ts";
import { b64decode } from "../src/lib/encoding.ts";
import { moveTeam } from "../src/lib/teams.ts";
import { receiverOf } from "../src/lib/pairing.ts";

// People's private keys exist only on their own devices. Tests keep them here, keyed by email.
const secrets = new Map<string, Uint8Array>();

async function makeKey(email: string, round = 0) {
  const pair = await deriveKeyPair(email, `passkey-${round}-${email}-long`, 1000);
  secrets.set(email + "#" + round, pair.secretKey);
  return { publicKey: formatPublicKey(pair.publicKey), secret: pair.secretKey };
}

/** Gives every imported person a real key pair, as if they had made their own. */
async function withKeys(state: OrganizerState): Promise<OrganizerState> {
  const participants = { ...state.participants };
  for (const p of Object.values(participants)) {
    const k = await makeKey(p.email);
    participants[p.email] = { ...p, publicKey: k.publicKey };
  }
  return { ...state, participants };
}

/** What each person would see when they open their match with their own private key. */
function revealAll(file: PairingsFile, state: OrganizerState) {
  const salt = b64decode(file.salt);
  const out = new Map<string, ReturnType<typeof open>>();
  for (const p of Object.values(state.participants)) {
    const box = file.entries[emailLabel(p.email, salt)];
    const secret = secrets.get(p.email + "#0");
    out.set(p.email, box && secret ? open(box, secret) : null);
  }
  return out;
}

async function imported(): Promise<OrganizerState> {
  const t = await readXlsx(readFileSync(new URL("../samples/forms-export-sample.xlsx", import.meta.url)));
  const result = buildParticipants(t, guessMapping(t.headers, t.rows));
  let s = applyImport(emptyState(), result, "sample.xlsx");
  s = { ...s, event: { name: "Test Santa", revealAt: "2026-12-15T10:00", exchangeOn: "2026-12-22" } };
  return withKeys(s);
}

describe("whole flow with the sample data", () => {
  it("merges small teams, asks for confirmation, then draws only inside groups", async () => {
    let s = await imported();
    expect(Object.keys(s.participants)).toHaveLength(24);

    const groups = currentGroups(s);
    expect(groups.every((g) => g.memberIds.length >= 4)).toBe(true);
    const designQa = groups.find((g) => g.teams.includes("Design"))!;
    expect(designQa.teams).toContain("QA"); // 3 + 2 merged
    expect(groups.find((g) => g.teams.includes("Support"))!.teams.length).toBeGreaterThan(1); // the lone person joined a group

    expect(drawProblems(s)[0]).toContain("Confirm the teams"); // nothing happens until the organizer confirms
    expect(() => runDraw(s)).toThrow("Confirm the teams");

    s = { ...s, teamsConfirmed: true };
    s = runDraw(s);
    expect(s.draw!.groups).toHaveLength(groups.length);

    const file = buildPairingsFile(s);
    expect(Object.keys(file.entries)).toHaveLength(24);
    expect(JSON.stringify(file)).not.toContain("example.com"); // no readable emails
    expect(JSON.stringify(file)).not.toContain("Aarav"); // no readable names

    const seen = revealAll(file, s);
    const teamOf = new Map(s.draw!.groups.flatMap((g) => g.order.map((e) => [e, g.id] as const)));
    const nameToEmail = new Map(Object.values(s.participants).map((p) => [p.name, p.email]));
    const receivers = new Set<string>();
    for (const [email, payload] of seen) {
      expect(payload).toBeTruthy();
      expect(payload!.giver).toBe(s.participants[email].name);
      const receiverEmail = nameToEmail.get(payload!.receiver)!;
      expect(receiverEmail === email).toBe(false); // never yourself
      expect(teamOf.get(receiverEmail)).toBe(teamOf.get(email)); // always inside the same group
      receivers.add(receiverEmail);
      expect(payload!.ideas.length).toBeGreaterThan(0);
      expect(payload!.ideas.length).toBeLessThanOrEqual(15);
    }
    expect(receivers.size).toBe(24); // everybody receives exactly once
  });

  it("gives everyone in a group the same anonymous board, and never names a person", async () => {
    let s = await imported();
    s = runDraw({ ...s, teamsConfirmed: true });
    const file = buildPairingsFile(s);
    const seen = revealAll(file, s);
    for (const g of s.draw!.groups) {
      const boards = new Set(g.order.map((e) => JSON.stringify(seen.get(e)!.ideas)));
      expect(boards.size).toBe(1);
    }
  });

  it("lets the organizer move a team before confirming", async () => {
    let s = await imported();
    const teams = activeTeams(s).map((t) => t.name);
    const a = moveTeam(s.assignments!, "Support", "Platform");
    s = withAssignments(s, a);
    expect(currentGroups(s).find((g) => g.teams.includes("Support"))!.teams).toContain("Platform");
    expect(teams).toContain("Support");
  });

  it("someone else's private key opens nothing, and the public key code alone opens nothing", async () => {
    let s = await imported();
    s = runDraw({ ...s, teamsConfirmed: true });
    const file = buildPairingsFile(s);
    const salt = b64decode(file.salt);
    const aarav = s.participants["aarav.mehta@example.com"];
    const diya = s.participants["diya.nair@example.com"];
    const box = file.entries[emailLabel(aarav.email, salt)];
    expect(open(box, secrets.get(aarav.email + "#0")!)).toBeTruthy();
    expect(open(box, secrets.get(diya.email + "#0")!)).toBeNull();
    expect(open(box, nacl.box.keyPair.fromSecretKey(secrets.get(diya.email + "#0")!).publicKey)).toBeNull();
    expect(JSON.stringify(s.participants)).not.toContain(Buffer.from(secrets.get(aarav.email + "#0")!).toString("base64"));
  });

  it("gives everyone a short code and keeps each person's key code, even on a re-import", async () => {
    const s = await imported();
    const people = Object.values(s.participants);
    expect(new Set(people.map((p) => p.publicKey)).size).toBe(24);
    expect(new Set(people.map((p) => p.code)).size).toBe(24);
    expect(emailForCode(s, people[3].code.toLowerCase())).toBe(people[3].email);
    const t = await readXlsx(readFileSync(new URL("../samples/forms-export-sample.xlsx", import.meta.url)));
    const again = applyImport(s, buildParticipants(t, guessMapping(t.headers, t.rows)), "sample.xlsx");
    expect(again.participants["aarav.mehta@example.com"].code).toBe(s.participants["aarav.mehta@example.com"].code);
  });
});

describe("after the draw", () => {
  async function drawn() {
    let s = await imported();
    s = runDraw({ ...s, teamsConfirmed: true });
    const file = buildPairingsFile(s);
    s = markPublished(s);
    const seen = revealAll(file, s);
    const map = new Map([...seen].map(([e, p]) => [s.participants[e].name, p!.receiver]));
    return { s, map };
  }

  it("delete: the giver of the removed person now gives to the removed person's receiver", async () => {
    const { s, map } = await drawn();
    const group = s.draw!.groups.find((g) => g.order.length >= 5)!;
    const victim = group.order[2];
    const victimName = s.participants[victim].name;
    const giverName = s.participants[group.order[1]].name;
    const victimsReceiver = map.get(victimName)!;

    const after = removePerson(s, victim);
    expect(needsPublish(after)).toBe(true);
    expect(needsBackup(after)).toBe(true);
    const file = buildPairingsFile(after);
    const seen = revealAll(file, after);
    expect(seen.get(victim)).toBeUndefined();
    const nowMap = new Map([...seen].map(([e, p]) => [after.participants[e].name, p!.receiver]));
    expect(nowMap.get(giverName)).toBe(victimsReceiver);
    for (const [giver, receiver] of nowMap) {
      if (giver !== giverName) expect(receiver).toBe(map.get(giver)); // everyone else unchanged
    }
    // the removed person's own link no longer opens anything
    const salt = b64decode(file.salt);
    expect(file.entries[emailLabel(victim, salt)]).toBeUndefined();
  });

  it("delete refuses to shrink a chain below 3", () => {
    const people = ["a", "b", "c", "d"].map((n) => ({ email: `${n}@x.com`, name: n.toUpperCase(), team: "Solo", code: `SS-000${n}`, publicKey: formatPublicKey(nacl.randomBytes(32)), ideas: ["mug"], submittedAt: null, source: "form" as const }));
    let s = emptyState();
    s = { ...s, event: { name: "T", revealAt: "2026-12-15T10:00", exchangeOn: "" }, participants: Object.fromEntries(people.map((p) => [p.email, p])) };
    s = runDraw({ ...s, assignments: { Solo: "Solo" }, teamsConfirmed: true });
    s = removePerson(s, "a@x.com"); // 4 -> 3 is fine
    expect(() => removePerson(s, "b@x.com")).toThrow("too few");
  });

  it("replace: the new person takes the exact place, with their own key, and the old key stops working", async () => {
    const { s, map } = await drawn();
    const group = s.draw!.groups[0];
    const out = group.order[1];
    const outName = s.participants[out].name;
    const oldSecret = secrets.get(out + "#0")!;
    const giverName = s.participants[group.order[0]].name;
    const outReceiver = map.get(outName)!;

    const fresh = await makeKey("new.joiner@example.com");
    const done = replacePerson(s, out, { name: "Nina Newjoiner", email: "New.Joiner@example.com", publicKey: fresh.publicKey });
    expect(done.state.participants["new.joiner@example.com"].code).toBe(done.code);
    expect(needsPublish(done.state)).toBe(true);
    expect(publishProblems(done.state)).toEqual([]);

    const file = buildPairingsFile(done.state);
    const seen = revealAll(file, done.state);
    expect(seen.get("new.joiner@example.com")!.receiver).toBe(outReceiver); // takes the old place
    expect(seen.get(group.order[0])!.receiver).toBe("Nina Newjoiner"); // their giver now gives to the newcomer
    expect(seen.get(group.order[0])!.giver).toBe(giverName);
    expect(file.entries[emailLabel(out, b64decode(file.salt))]).toBeUndefined();
    expect(open(file.entries[emailLabel("new.joiner@example.com", b64decode(file.salt))], oldSecret)).toBeNull();
    for (const [email, p] of seen) {
      const name = done.state.participants[email].name;
      if (name !== "Nina Newjoiner" && name !== giverName) expect(p!.receiver).toBe(map.get(name)); // everyone else unchanged
    }
  });

  it("replace works for someone who forgot their passkey (same email, new key code)", async () => {
    const { s } = await drawn();
    const group = s.draw!.groups[0];
    const email = group.order[0];
    const person = s.participants[email];
    const fresh = await makeKey(email, 1);
    const done = replacePerson(s, email, { name: person.name, email, publicKey: fresh.publicKey });
    const file = buildPairingsFile(done.state);
    const box = file.entries[emailLabel(email, b64decode(file.salt))];
    expect(open(box, fresh.secret)!.receiver).toBe(done.state.participants[receiverOf(group.order, email)].name);
    expect(open(box, secrets.get(email + "#0")!)).toBeNull();
  });

  it("rejects bad replacements with a clear message", async () => {
    const { s } = await drawn();
    const [a, b] = s.draw!.groups[0].order;
    const k = (await makeKey("q@x.com")).publicKey;
    expect(() => replacePerson(s, a, { name: "", email: "q@x.com", publicKey: k })).toThrow("name");
    expect(() => replacePerson(s, a, { name: "Q", email: "nope", publicKey: k })).toThrow("work email");
    expect(() => replacePerson(s, a, { name: "Q", email: "q@x.com", publicKey: "SSP-123" })).toThrow("key code");
    expect(() => replacePerson(s, a, { name: "Q", email: "q@x.com", publicKey: s.participants[b].publicKey })).toThrow("already uses");
    expect(() => replacePerson(s, a, { name: "Q", email: b, publicKey: k })).toThrow("already in the draw");
    expect(() => replacePerson(s, "ghost@x.com", { name: "Q", email: "q@x.com", publicKey: k })).toThrow("not in the draw");
  });

  it("will not publish without a reveal date", async () => {
    let s = await imported();
    s = runDraw({ ...s, teamsConfirmed: true });
    s = { ...s, event: { ...s.event, revealAt: "" } };
    expect(publishProblems(s)[0]).toContain("reveal date");
    expect(() => buildPairingsFile(s)).toThrow();
  });

  it("before the draw, removing someone drops them from the roster and teams", async () => {
    let s = await imported();
    s = removePerson(s, "yash.pandey@example.com");
    expect(s.participants["yash.pandey@example.com"]).toBeUndefined();
    expect(activeTeams(s).some((t) => t.name === "Support")).toBe(false);
    expect(s.teamsConfirmed).toBe(false);
  });
});

describe("the server and the site agree on the file format", () => {
  it("accepts exactly the format the site publishes", async () => {
    const { FORMAT_ID } = await import("../src/lib/config.ts");
    const worker = readFileSync(new URL("../worker/index.js", import.meta.url), "utf8");
    expect(worker).toContain(`const FORMAT_ID = "${FORMAT_ID}"`);
  });
});
