import type { OrganizerState } from "../lib/organizer.ts";
import type { Run } from "./useOrganizer.ts";

export type StepId = "setup" | "import" | "teams" | "draw" | "manage";

export interface StepProps {
  state: OrganizerState;
  run: Run;
  go: (step: StepId) => void;
}
