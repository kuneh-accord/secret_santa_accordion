export interface Participant {
  /** Normalised work email. It doubles as the person's id everywhere. */
  email: string;
  name: string;
  team: string;
  /** Short label (for example SS-K7QM). The organizer screens show only this once the draw has happened. */
  code: string;
  /** The key code (SSP-...) the person made themselves. It can lock a match but cannot open one. */
  publicKey: string;
  ideas: string[];
  /** Form completion time (ms since epoch) when known. */
  submittedAt: number | null;
  source: "form" | "replacement";
}

/** A person as read from the Forms export, before a short code is made for them. */
export type ParsedPerson = Omit<Participant, "code">;

export type IssueLevel = "error" | "warning" | "info";

export interface Issue {
  /** Spreadsheet row number as the organizer sees it (header = 1). */
  row: number | null;
  email?: string;
  level: IssueLevel;
  message: string;
}
