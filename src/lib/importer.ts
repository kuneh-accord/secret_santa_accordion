// Reads the Microsoft Forms Excel export (or a CSV) and turns it into participants.
// Column names are matched by guesswork and can be corrected by the organizer, so a
// differently-worded Form still imports.

import JSZip from "jszip";
import { MAX_IDEAS_PER_PERSON, MAX_IDEA_LENGTH } from "./config.ts";
import { formatPublicKey, isValidEmail, normalizeEmail, parsePublicKey } from "./keys.ts";
import { teamKey } from "./teams.ts";
import type { Issue, ParsedPerson } from "./types.ts";

export interface Table {
  headers: string[];
  rows: string[][];
}

// ---------- reading files ----------

function decodeEntities(text: string): string {
  return text
    .replace(/&#x([0-9a-fA-F]+);/g, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(parseInt(d, 10)))
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, "&");
}

function textRuns(xml: string): string {
  const cleaned = xml.replace(/<rPh[\s\S]*?<\/rPh>/g, "");
  let out = "";
  for (const m of cleaned.matchAll(/<t(?:\s[^>]*)?>([\s\S]*?)<\/t>/g)) out += m[1];
  return decodeEntities(out);
}

function columnIndex(ref: string): number {
  const letters = ref.replace(/[^A-Z]/gi, "").toUpperCase();
  let n = 0;
  for (const ch of letters) n = n * 26 + (ch.charCodeAt(0) - 64);
  return n - 1;
}

export async function readXlsx(data: ArrayBuffer | Uint8Array): Promise<Table> {
  const zip = await JSZip.loadAsync(data);

  const sharedFile = zip.file("xl/sharedStrings.xml");
  const shared: string[] = [];
  if (sharedFile) {
    const xml = await sharedFile.async("string");
    for (const m of xml.matchAll(/<si(?:\s[^>]*)?>([\s\S]*?)<\/si>/g)) shared.push(textRuns(m[1]));
  }

  // Find the first sheet.
  let sheetPath = "xl/worksheets/sheet1.xml";
  const wb = zip.file("xl/workbook.xml");
  const rels = zip.file("xl/_rels/workbook.xml.rels");
  if (wb && rels) {
    const wbXml = await wb.async("string");
    const relXml = await rels.async("string");
    const firstSheet = wbXml.match(/<sheet\b[^>]*\br:id="([^"]+)"/);
    if (firstSheet) {
      const relTag = [...relXml.matchAll(/<Relationship\b[^>]*>/g)].map((m) => m[0]).find((t) => t.includes(`Id="${firstSheet[1]}"`));
      const target = relTag?.match(/Target="([^"]+)"/)?.[1];
      if (target) sheetPath = target.startsWith("/") ? target.slice(1) : "xl/" + target.replace(/^\.\//, "");
    }
  }
  const sheetFile = zip.file(sheetPath) ?? zip.file("xl/worksheets/sheet1.xml");
  if (!sheetFile) throw new Error("This Excel file has no readable sheet.");
  const sheetXml = await sheetFile.async("string");

  const grid: string[][] = [];
  for (const rowMatch of sheetXml.matchAll(/<row\b([^>]*)>([\s\S]*?)<\/row>/g)) {
    const rowNumber = Number(rowMatch[1].match(/\br="(\d+)"/)?.[1] ?? grid.length + 1);
    const cells: string[] = [];
    for (const c of rowMatch[2].matchAll(/<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
      const attrs = c[1];
      const body = c[2] ?? "";
      const ref = attrs.match(/\br="([A-Z]+\d+)"/)?.[1];
      const type = attrs.match(/\bt="([^"]+)"/)?.[1];
      const col = ref ? columnIndex(ref) : cells.length;
      let value = "";
      if (type === "s") value = shared[Number(body.match(/<v>([\s\S]*?)<\/v>/)?.[1])] ?? "";
      else if (type === "inlineStr") value = textRuns(body);
      else value = decodeEntities(body.match(/<v>([\s\S]*?)<\/v>/)?.[1] ?? "");
      cells[col] = value;
    }
    for (let i = 0; i < cells.length; i++) cells[i] = cells[i] ?? "";
    grid[rowNumber - 1] = cells;
  }
  for (let i = 0; i < grid.length; i++) grid[i] = grid[i] ?? [];
  return tableFromGrid(grid);
}

export function readCsv(text: string): Table {
  const clean = text.replace(/^\uFEFF/, "");
  const firstLine = clean.split(/\r?\n/, 1)[0] ?? "";
  const delimiter = [",", ";", "\t"].map((d) => [d, firstLine.split(d).length] as const).sort((a, b) => b[1] - a[1])[0][0];
  const grid: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  for (let i = 0; i < clean.length; i++) {
    const ch = clean[i];
    if (quoted) {
      if (ch === '"' && clean[i + 1] === '"') {
        cell += '"';
        i++;
      } else if (ch === '"') quoted = false;
      else cell += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === delimiter) {
      row.push(cell);
      cell = "";
    } else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && clean[i + 1] === "\n") i++;
      row.push(cell);
      grid.push(row);
      row = [];
      cell = "";
    } else cell += ch;
  }
  if (cell !== "" || row.length > 0) {
    row.push(cell);
    grid.push(row);
  }
  return tableFromGrid(grid);
}

function tableFromGrid(grid: string[][]): Table {
  const nonEmpty = grid.filter((r) => r.some((c) => String(c ?? "").trim() !== ""));
  if (nonEmpty.length === 0) throw new Error("The file is empty.");
  const headers = nonEmpty[0].map((h) => String(h ?? "").trim());
  const rows = nonEmpty.slice(1).map((r) => headers.map((_, i) => String(r[i] ?? "")));
  return { headers, rows };
}

export async function readTableFile(file: File): Promise<Table> {
  const name = file.name.toLowerCase();
  if (name.endsWith(".csv") || name.endsWith(".txt")) return readCsv(await file.text());
  if (name.endsWith(".xlsx") || name.endsWith(".xlsm")) return readXlsx(await file.arrayBuffer());
  throw new Error("Please upload the Excel (.xlsx) export from Microsoft Forms, or a .csv file.");
}

// ---------- mapping columns ----------

export type Field = "participating" | "name" | "email" | "team" | "key" | "idea1" | "idea2" | "idea3" | "timestamp";

export const FIELD_LABELS: Record<Field, string> = {
  participating: "Participating? (yes / no)",
  name: "Name",
  email: "Work email",
  team: "Team",
  key: "Key code (SSP-…)",
  idea1: "Gift idea 1",
  idea2: "Gift idea 2",
  idea3: "Gift idea 3",
  timestamp: "Submitted at (used to keep the latest answer)",
};

export type Mapping = Record<Field, number>; // -1 = not mapped

export function guessMapping(headers: string[], rows: string[][] = []): Mapping {
  const h = headers.map((x) => x.toLowerCase());
  const find = (test: (s: string) => boolean) => h.findIndex((s) => test(s));
  const values = (i: number) => rows.map((r) => (r[i] ?? "").trim()).filter(Boolean);
  const share = (i: number, ok: (v: string) => boolean) => {
    const v = values(i);
    return v.length === 0 ? 0.5 : v.filter(ok).length / v.length; // no data: stay neutral
  };

  // Forms writes "anonymous" into its automatic Email / Name columns when sign-in is not recorded,
  // so choose by what the data looks like, not just the header.
  const email = (() => {
    const cands = h.map((s, i) => ({ s, i })).filter(({ s }) => s.includes("email") || s.includes("e-mail"));
    const good = cands.filter(({ i }) => share(i, isValidEmail) >= 0.6);
    const pool = good.length > 0 ? good : cands;
    return (pool.find(({ s }) => s === "email") ?? pool[0])?.i ?? -1;
  })();
  const name = (() => {
    const cands = h.map((s, i) => ({ s, i })).filter(({ s }) => s.includes("name") && !/team|project|email/.test(s));
    const good = cands.filter(({ i }) => share(i, (v) => v.toLowerCase() !== "anonymous") >= 0.6);
    const pool = good.length > 0 ? good : cands;
    return (pool.find(({ s }) => s !== "name") ?? pool[0])?.i ?? -1; // the question people typed beats the automatic column
  })();
  const participating = find((s) => /particip|joining|\bjoin\b|tak(e|ing) part|are you in|opt in|count you in/.test(s));
  const team = find((s) => /team|project|squad|\bpod\b/.test(s));
  const timestamp = (() => {
    const completion = h.findIndex((s) => s.includes("completion"));
    return completion >= 0 ? completion : find((s) => /submitted|timestamp|\btime\b/.test(s));
  })();
  const key = find((s) => /key code|public|\bkey\b/.test(s));
  const used = [email, participating, team, name, timestamp, key].filter((i) => i >= 0);
  const ideaCols = h
    .map((s, i) => ({ s, i }))
    .filter(({ s, i }) => !used.includes(i) && /idea|wish|gift|prefer|like to (get|receive)/.test(s))
    .map(({ i }) => i);

  return {
    participating,
    name,
    email,
    team,
    key,
    idea1: ideaCols[0] ?? -1,
    idea2: ideaCols[1] ?? -1,
    idea3: ideaCols[2] ?? -1,
    timestamp,
  };
}

// ---------- turning rows into participants ----------

function answerKind(value: string): "yes" | "no" | "unknown" {
  const v = value.trim().toLowerCase();
  if (!v) return "no";
  if (/^(n|no|false|0)\b/.test(v) || /\b(not|can'?t|cannot|skip|decline|next time)\b/.test(v)) return "no";
  if (/^(y|yes|true|1)\b/.test(v) || /\b(yes|i'?m in|count me in|sure|definitely)\b/.test(v)) return "yes";
  return "unknown";
}

export function parseTimestamp(value: string): number | null {
  const v = value.trim();
  if (!v) return null;
  if (/^\d+(\.\d+)?$/.test(v)) {
    const serial = Number(v);
    // Excel serial date -> ms since epoch
    return serial > 20000 && serial < 80000 ? Math.round((serial - 25569) * 86400 * 1000) : null;
  }
  const t = Date.parse(v);
  return Number.isNaN(t) ? null : t;
}

function splitIdeas(value: string): string[] {
  return value.split(/[;\n]+/).map((s) => s.trim()).filter(Boolean);
}

export interface ImportResult {
  participants: ParsedPerson[];
  issues: Issue[];
  stats: { rows: number; participating: number; declined: number; duplicatesMerged: number; excluded: number };
}

export function buildParticipants(table: Table, mapping: Mapping, removedEmails: string[] = []): ImportResult {
  const issues: Issue[] = [];
  const removed = new Set(removedEmails.map(normalizeEmail));
  const cell = (row: string[], field: Field) => (mapping[field] >= 0 ? (row[mapping[field]] ?? "").trim() : "");
  const unknownAnswers = new Set<string>();

  type Candidate = ParsedPerson & { rowNumber: number; order: number };
  const byEmail = new Map<string, Candidate>();
  let declined = 0;
  let duplicates = 0;

  table.rows.forEach((row, index) => {
    const rowNumber = index + 2;
    const rawEmail = cell(row, "email");

    if (mapping.participating >= 0) {
      const kind = answerKind(cell(row, "participating"));
      if (kind === "unknown") unknownAnswers.add(cell(row, "participating"));
      if (kind !== "yes") {
        declined++;
        return;
      }
    }

    if (!rawEmail) {
      issues.push({ row: rowNumber, level: "error", message: "No email on this row, so it was left out." });
      return;
    }
    if (!isValidEmail(rawEmail)) {
      issues.push({ row: rowNumber, email: rawEmail, level: "error", message: `"${rawEmail}" is not a valid email, so this row was left out.` });
      return;
    }
    const email = normalizeEmail(rawEmail);
    if (removed.has(email)) {
      issues.push({ row: rowNumber, email, level: "info", message: "This person was removed earlier, so the row was skipped." });
      return;
    }

    const name = cell(row, "name");
    if (!name) {
      issues.push({ row: rowNumber, email, level: "error", message: "No name on this row, so it was left out." });
      return;
    }
    const team = cell(row, "team").replace(/\s+/g, " ");
    if (!team) {
      issues.push({ row: rowNumber, email, level: "error", message: `${name} has no team, so they were left out.` });
      return;
    }

    const parsedKey = parsePublicKey(cell(row, "key"));
    if (!parsedKey) {
      const none = !cell(row, "key");
      issues.push({
        row: rowNumber,
        email,
        level: "error",
        message: none ? `${name} has not given a key code, so they were left out.` : `${name}'s key code looks mistyped or incomplete, so they were left out.`,
      });
      return;
    }

    let ideas: string[];
    if (mapping.idea2 < 0 && mapping.idea3 < 0) ideas = splitIdeas(cell(row, "idea1"));
    else ideas = [cell(row, "idea1"), cell(row, "idea2"), cell(row, "idea3")].map((s) => s.trim()).filter(Boolean);
    if (ideas.length > MAX_IDEAS_PER_PERSON) {
      issues.push({ row: rowNumber, email, level: "info", message: `${name} listed more than ${MAX_IDEAS_PER_PERSON} ideas. Only the first ${MAX_IDEAS_PER_PERSON} were kept.` });
      ideas = ideas.slice(0, MAX_IDEAS_PER_PERSON);
    }
    ideas = ideas.map((i) => i.replace(/\s+/g, " ").slice(0, MAX_IDEA_LENGTH));

    const candidate: Candidate = {
      email,
      name,
      team,
      publicKey: formatPublicKey(parsedKey),
      ideas,
      submittedAt: parseTimestamp(cell(row, "timestamp")),
      source: "form",
      rowNumber,
      order: index,
    };

    const existing = byEmail.get(email);
    if (existing) {
      duplicates++;
      const newer =
        candidate.submittedAt !== null && existing.submittedAt !== null
          ? candidate.submittedAt >= existing.submittedAt
          : candidate.order > existing.order;
      issues.push({ row: rowNumber, email, level: "info", message: `${name} submitted more than once. The latest answer was kept.` });
      if (newer) byEmail.set(email, candidate);
    } else {
      byEmail.set(email, candidate);
    }
  });

  if (unknownAnswers.size > 0) {
    issues.push({
      row: null,
      level: "warning",
      message: `Some "participating" answers were not recognised and were treated as "no": ${[...unknownAnswers].map((a) => `"${a}"`).join(", ")}.`,
    });
  }

  // Two people can never share a key code, or one could open the other's match.
  const byKey = new Map<string, string[]>();
  for (const c of byEmail.values()) byKey.set(c.publicKey, [...(byKey.get(c.publicKey) ?? []), c.email]);
  for (const emails of byKey.values()) {
    if (emails.length < 2) continue;
    for (const e of emails) {
      issues.push({ row: byEmail.get(e)!.rowNumber, email: e, level: "error", message: "This key code is the same as someone else's, so the row was left out. Ask each person to make their own." });
      byEmail.delete(e);
    }
  }

  // Team spelling: group by lower-case key and use the most common spelling.
  const spellings = new Map<string, Map<string, number>>();
  for (const c of byEmail.values()) {
    const k = teamKey(c.team);
    const counts = spellings.get(k) ?? new Map<string, number>();
    counts.set(c.team, (counts.get(c.team) ?? 0) + 1);
    spellings.set(k, counts);
  }
  const label = new Map<string, string>();
  for (const [k, counts] of spellings) {
    label.set(k, [...counts.entries()].sort((a, b) => b[1] - a[1] || (a[0] === a[0].toLowerCase() ? 1 : -1))[0][0]);
  }
  const participants = [...byEmail.values()]
    .sort((a, b) => a.order - b.order)
    .map(({ rowNumber: _r, order: _o, ...p }) => ({ ...p, team: label.get(teamKey(p.team))! }));

  return {
    participants,
    issues,
    stats: {
      rows: table.rows.length,
      participating: participants.length,
      declined,
      duplicatesMerged: duplicates,
      excluded: issues.filter((i) => i.level === "error").length,
    },
  };
}
