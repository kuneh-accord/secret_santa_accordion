// The backup file holds the whole draw, including the gift chain, so it is wrapped
// (base64) to stop it being read by accident. This is NOT encryption: treat the file like a secret.

import { b64decode, b64encode, fromUtf8, utf8 } from "./encoding.ts";
import type { OrganizerState } from "./organizer.ts";

const FORMAT = "accordion-secret-santa-backup/v1";

export function encodeBackup(state: OrganizerState): string {
  return JSON.stringify(
    {
      format: FORMAT,
      note: "Keep this file private. Anyone who can read it could work out the pairings.",
      savedAt: new Date().toISOString(),
      data: b64encode(utf8(JSON.stringify(state))),
    },
    null,
    2,
  );
}

export function decodeBackup(text: string): OrganizerState {
  let wrapper: { format?: string; data?: string };
  try {
    wrapper = JSON.parse(text);
  } catch {
    throw new Error("That file is not a backup from this website.");
  }
  if (wrapper.format !== FORMAT || typeof wrapper.data !== "string") throw new Error("That file is not a backup from this website.");
  const state = JSON.parse(fromUtf8(b64decode(wrapper.data))) as OrganizerState;
  if (state.version !== 1 || typeof state.participants !== "object" || !state.event) throw new Error("This backup is damaged or from a different version.");
  return state;
}
