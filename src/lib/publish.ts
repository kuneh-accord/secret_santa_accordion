// Builds pairings.json: the one small file that goes on the website.
// It holds locked boxes only. No readable names, emails or pairings.

import { FORMAT_ID } from "./config.ts";
import { b64decode } from "./encoding.ts";
import { parsePublicKey } from "./keys.ts";
import { receiverOf } from "./pairing.ts";
import { emailLabel, seal } from "./seal.ts";
import type { RevealPayload, SealedBox } from "./seal.ts";
import type { OrganizerState } from "./organizer.ts";

export interface PairingsFile {
  format: string;
  event: { name: string; revealAt: string; exchangeOn: string };
  salt: string;
  generatedAt: string;
  entries: Record<string, SealedBox>;
}

export function publishProblems(state: OrganizerState): string[] {
  const problems: string[] = [];
  if (!state.draw) problems.push("Run the draw first.");
  if (!state.event.revealAt || Number.isNaN(new Date(state.event.revealAt).getTime())) problems.push("Set the reveal date and time in Setup.");
  return problems;
}

export function buildPairingsFile(state: OrganizerState): PairingsFile {
  if (!state.draw) throw new Error("Run the draw first.");
  if (!state.event.revealAt) throw new Error("Set the reveal date and time in Setup.");
  const salt = b64decode(state.draw.salt);
  const revealAt = new Date(state.event.revealAt).toISOString();
  const entries: Record<string, SealedBox> = {};

  for (const group of state.draw.groups) {
    for (const email of group.order) {
      const giver = state.participants[email];
      const receiver = state.participants[receiverOf(group.order, email)];
      const key = parsePublicKey(giver.publicKey ?? "");
      if (!key) throw new Error(`${giver.code} has no valid key code.`);
      const payload: RevealPayload = {
        v: 1,
        giver: giver.name,
        receiver: receiver.name,
        team: group.label,
        ideas: group.board,
        eventName: state.event.name,
        revealAt,
        exchangeOn: state.event.exchangeOn,
      };
      entries[emailLabel(email, salt)] = seal(payload, key);
    }
  }

  return {
    format: FORMAT_ID,
    event: { name: state.event.name, revealAt, exchangeOn: state.event.exchangeOn },
    salt: state.draw.salt,
    generatedAt: new Date().toISOString(),
    entries,
  };
}
