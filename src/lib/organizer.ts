// All organizer actions as plain functions: (state, input) -> new state.
// Keeping them free of UI makes them easy to test and easy to reason about.

import nacl from "tweetnacl";
import { b64encode } from "./encoding.ts";
import { MIN_CHAIN_SIZE, MIN_GROUP_SIZE } from "./config.ts";
import { fairBoard } from "./ideas.ts";
import { formatPublicKey, generateCode, isValidEmail, normalizeEmail, parsePublicKey } from "./keys.ts";
import { randomChain, removeFromChain, replaceInChain } from "./pairing.ts";
import { buildGroups, groupsTooSmall, suggestAssignments, teamKey } from "./teams.ts";
import type { Assignments, Group, TeamInfo } from "./teams.ts";
import type { Issue, ParsedPerson, Participant } from "./types.ts";

export interface DrawGroup {
  id: string;
  label: string;
  /** The gift chain: each person gives to the next one. Never shown in the UI. */
  order: string[];
  board: string[];
}

export interface DrawState {
  drawnAt: string;
  salt: string;
  groups: DrawGroup[];
  /** Goes up on every change after the draw, so the UI can tell what still needs publishing / backing up. */
  revision: number;
  publishedRevision: number;
  backedUpRevision: number;
}

export interface OrganizerState {
  version: 1;
  event: { name: string; revealAt: string; exchangeOn: string };
  participants: Record<string, Participant>;
  removed: string[];
  issues: Issue[];
  lastImport: { fileName: string; at: string; rows: number; declined: number } | null;
  assignments: Assignments | null;
  teamsConfirmed: boolean;
  draw: DrawState | null;
}

export function emptyState(): OrganizerState {
  return {
    version: 1,
    event: { name: "Accordion Secret Santa", revealAt: "", exchangeOn: "" },
    participants: {},
    removed: [],
    issues: [],
    lastImport: null,
    assignments: null,
    teamsConfirmed: false,
    draw: null,
  };
}

// ---------- teams ----------

export function activeTeams(state: OrganizerState): TeamInfo[] {
  const teams = new Map<string, TeamInfo>();
  for (const p of Object.values(state.participants)) {
    const k = teamKey(p.team);
    const t = teams.get(k) ?? { name: p.team, memberIds: [] };
    t.memberIds.push(p.email);
    teams.set(k, t);
  }
  return [...teams.values()].sort((a, b) => a.name.localeCompare(b.name));
}

/** Keeps merge choices when the roster changes; starts over from the suggestion if teams appear or vanish. */
export function reconcileAssignments(teams: TeamInfo[], current: Assignments | null): { assignments: Assignments; changed: boolean } {
  const names = new Set(teams.map((t) => t.name));
  const valid =
    current &&
    teams.every((t) => current[t.name] && names.has(current[t.name])) &&
    Object.keys(current).every((k) => names.has(k));
  if (valid) return { assignments: current!, changed: false };
  return { assignments: suggestAssignments(teams), changed: true };
}

export function currentGroups(state: OrganizerState): Group[] {
  const teams = activeTeams(state);
  const { assignments } = reconcileAssignments(teams, state.assignments);
  return buildGroups(teams, assignments);
}

export function withAssignments(state: OrganizerState, assignments: Assignments, confirmed = false): OrganizerState {
  return { ...state, assignments, teamsConfirmed: confirmed };
}

// ---------- import / remove ----------

export function applyImport(
  state: OrganizerState,
  result: { participants: ParsedPerson[]; issues: Issue[]; stats: { rows: number; declined: number } },
  fileName: string,
): OrganizerState {
  if (state.draw) throw new Error("The draw has already happened. Use Delete or Replace instead of importing again.");
  const participants: Record<string, Participant> = {};
  const taken = new Set(Object.values(state.participants).map((p) => p.code));
  for (const p of result.participants) {
    const before = state.participants[p.email]; // keep a person's short code if they were imported before
    if (before) participants[p.email] = { ...p, code: before.code };
    else {
      const code = generateCode(taken);
      taken.add(code);
      participants[p.email] = { ...p, code };
    }
  }
  const next: OrganizerState = {
    ...state,
    participants,
    issues: result.issues,
    lastImport: { fileName, at: new Date().toISOString(), rows: result.stats.rows, declined: result.stats.declined },
    teamsConfirmed: false,
    assignments: null,
  };
  return { ...next, assignments: reconcileAssignments(activeTeams(next), null).assignments };
}

function boardFor(salt: string, groupId: string, memberIds: string[], participants: Record<string, Participant>): string[] {
  return fairBoard(memberIds.map((id) => participants[id]?.ideas ?? []), `${salt}|${groupId}`);
}

export function removePerson(state: OrganizerState, emailInput: string): OrganizerState {
  const email = normalizeEmail(emailInput);
  if (!state.participants[email]) return state;
  const participants = { ...state.participants };
  delete participants[email];
  const removed = [...new Set([...state.removed, email])];

  if (!state.draw) {
    const next = { ...state, participants, removed, teamsConfirmed: false, assignments: null };
    return { ...next, assignments: reconcileAssignments(activeTeams(next), null).assignments };
  }

  const group = state.draw.groups.find((g) => g.order.includes(email));
  if (!group) return { ...state, participants, removed };
  const order = removeFromChain(group.order, email);
  if (order.length < MIN_CHAIN_SIZE) {
    throw new Error(
      `${group.label} would have only ${order.length} people left, which is too few for a gift chain. Use Replace to bring someone new in, or start over with a fresh draw.`,
    );
  }
  const salt = state.draw.salt;
  const groups = state.draw.groups.map((g) => (g.id === group.id ? { ...g, order, board: boardFor(salt, g.id, order, participants) } : g));
  return {
    ...state,
    participants,
    removed,
    draw: {
      ...state.draw,
      groups,
      revision: state.draw.revision + 1,
    },
  };
}

export function restorePerson(state: OrganizerState, email: string): OrganizerState {
  return { ...state, removed: state.removed.filter((e) => e !== normalizeEmail(email)) };
}

// ---------- draw ----------

export function drawProblems(state: OrganizerState): string[] {
  const problems: string[] = [];
  const people = Object.keys(state.participants).length;
  if (people === 0) problems.push("Nobody has been imported yet.");
  if (!state.teamsConfirmed) problems.push("Confirm the teams first.");
  const small = groupsTooSmall(currentGroups(state));
  for (const g of small) {
    problems.push(`${g.label} has ${g.memberIds.length} ${g.memberIds.length === 1 ? "person" : "people"}. Every group needs at least ${MIN_GROUP_SIZE}.`);
  }
  return problems;
}

export function runDraw(state: OrganizerState): OrganizerState {
  const problems = drawProblems(state);
  if (problems.length > 0) throw new Error(problems[0]);
  const salt = b64encode(nacl.randomBytes(16));
  const groups: DrawGroup[] = currentGroups(state).map((g) => ({
    id: g.id,
    label: g.label,
    order: randomChain(g.memberIds),
    board: boardFor(salt, g.id, g.memberIds, state.participants),
  }));
  return {
    ...state,
    draw: {
      drawnAt: new Date().toISOString(),
      salt,
      groups,
      revision: 1,
      publishedRevision: 0,
      backedUpRevision: 0,
    },
  };
}

/** Throws away the draw (and any pending replacements) so people can be re-imported and drawn again. */
export function resetDraw(state: OrganizerState): OrganizerState {
  return { ...state, draw: null, teamsConfirmed: false };
}

// ---------- find by code ----------

export function emailForCode(state: OrganizerState, code: string): string | null {
  const wanted = code.trim().toUpperCase();
  return Object.values(state.participants).find((p) => p.code.toUpperCase() === wanted)?.email ?? null;
}

// ---------- replace ----------

/** A new person takes the exact place of someone already in the draw. They bring the key code they made. */
export function replacePerson(
  state: OrganizerState,
  outgoingEmail: string,
  person: { name: string; email: string; publicKey: string },
): { state: OrganizerState; code: string } {
  if (!state.draw) throw new Error("Replacements only apply after the draw.");
  const outgoing = normalizeEmail(outgoingEmail);
  const name = person.name.trim().replace(/\s+/g, " ");
  const email = normalizeEmail(person.email);
  if (!name) throw new Error("Enter the new person's name.");
  if (!isValidEmail(email)) throw new Error("Enter the new person's work email.");
  const parsed = parsePublicKey(person.publicKey);
  if (!parsed) throw new Error("Enter the new person's key code in full. It starts with SSP-.");
  const publicKey = formatPublicKey(parsed);
  if (Object.values(state.participants).some((p) => p.email !== outgoing && p.publicKey === publicKey)) throw new Error("Someone else already uses that key code.");
  const group = state.draw.groups.find((g) => g.order.includes(outgoing));
  if (!group) throw new Error("That person is not in the draw.");
  if (email !== outgoing && state.participants[email]) throw new Error("That email is already in the draw.");

  const old = state.participants[outgoing];
  const participants = { ...state.participants };
  delete participants[outgoing];
  const code = generateCode(new Set(Object.values(state.participants).map((p) => p.code)));
  participants[email] = { email, name, team: old?.team ?? group.label, code, publicKey, ideas: [], submittedAt: Date.now(), source: "replacement" };
  const order = replaceInChain(group.order, outgoing, email);
  const salt = state.draw.salt;
  const groups = state.draw.groups.map((g) => (g.id === group.id ? { ...g, order, board: boardFor(salt, g.id, order, participants) } : g));
  return {
    code,
    state: {
      ...state,
      participants,
      removed: state.removed.filter((e) => e !== email),
      draw: { ...state.draw, groups, revision: state.draw.revision + 1 },
    },
  };
}

// ---------- bookkeeping ----------

export function markPublished(state: OrganizerState): OrganizerState {
  return state.draw ? { ...state, draw: { ...state.draw, publishedRevision: state.draw.revision } } : state;
}

export function markBackedUp(state: OrganizerState): OrganizerState {
  return state.draw ? { ...state, draw: { ...state.draw, backedUpRevision: state.draw.revision } } : state;
}

export function needsPublish(state: OrganizerState): boolean {
  return !!state.draw && state.draw.publishedRevision < state.draw.revision;
}

export function needsBackup(state: OrganizerState): boolean {
  return !!state.draw && state.draw.backedUpRevision < state.draw.revision;
}
