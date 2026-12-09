// Merging small teams. A team needs MIN_GROUP_SIZE people; smaller teams are
// combined with others until the combined group is big enough.

import { MIN_GROUP_SIZE } from "./config.ts";

export interface TeamInfo {
  name: string;
  memberIds: string[];
}

/** team name -> "anchor" team it is drawn with (a team that is its own anchor is a group on its own). */
export type Assignments = Record<string, string>;

export interface Group {
  id: string; // anchor team name
  label: string; // "Team A + Team B"
  teams: string[];
  memberIds: string[];
}

export function teamKey(name: string): string {
  return name.trim().replace(/\s+/g, " ").toLowerCase();
}

export function suggestAssignments(teams: TeamInfo[], min = MIN_GROUP_SIZE): Assignments {
  const result: Assignments = {};
  const big = teams.filter((t) => t.memberIds.length >= min);
  const small = teams
    .filter((t) => t.memberIds.length < min)
    .sort((a, b) => b.memberIds.length - a.memberIds.length || a.name.localeCompare(b.name));

  const closed: { anchor: string; size: number }[] = [];
  for (const t of big) {
    result[t.name] = t.name;
    closed.push({ anchor: t.name, size: t.memberIds.length });
  }

  let pool: TeamInfo[] = [];
  let poolSize = 0;
  for (const t of small) {
    pool.push(t);
    poolSize += t.memberIds.length;
    if (poolSize >= min) {
      const anchor = pool[0].name;
      for (const p of pool) result[p.name] = anchor;
      closed.push({ anchor, size: poolSize });
      pool = [];
      poolSize = 0;
    }
  }

  if (pool.length > 0) {
    if (closed.length > 0) {
      // Leftover small teams join the smallest group that already exists.
      const target = closed.reduce((m, g) => (g.size < m.size ? g : m));
      for (const p of pool) result[p.name] = target.anchor;
    } else {
      const anchor = pool[0].name;
      for (const p of pool) result[p.name] = anchor; // everyone together; will be flagged if still too small
    }
  }
  return result;
}

/** Follows anchor links to the root, tolerating accidental loops. */
function rootOf(name: string, assignments: Assignments): string {
  const seen = new Set<string>();
  let cur = name;
  while (assignments[cur] && assignments[cur] !== cur && !seen.has(cur)) {
    seen.add(cur);
    cur = assignments[cur];
  }
  return cur;
}

export function buildGroups(teams: TeamInfo[], assignments: Assignments): Group[] {
  const byAnchor = new Map<string, TeamInfo[]>();
  for (const t of teams) {
    const root = rootOf(t.name, assignments);
    const anchor = teams.some((x) => x.name === root) ? root : t.name;
    byAnchor.set(anchor, [...(byAnchor.get(anchor) ?? []), t]);
  }
  return [...byAnchor.entries()]
    .map(([anchor, members]) => {
      const sorted = members.slice().sort((a, b) => (a.name === anchor ? -1 : b.name === anchor ? 1 : a.name.localeCompare(b.name)));
      return {
        id: anchor,
        label: sorted.map((t) => t.name).join(" + "),
        teams: sorted.map((t) => t.name),
        memberIds: sorted.flatMap((t) => t.memberIds),
      };
    })
    .sort((a, b) => a.label.localeCompare(b.label));
}

/** Moves `team` (and any team anchored to it) into the group anchored by `anchor`. */
export function moveTeam(assignments: Assignments, team: string, anchor: string): Assignments {
  const next: Assignments = { ...assignments };
  for (const [t, a] of Object.entries(assignments)) {
    if (a === team) next[t] = anchor;
  }
  next[team] = anchor;
  return next;
}

export function groupsTooSmall(groups: Group[], min = MIN_GROUP_SIZE): Group[] {
  return groups.filter((g) => g.memberIds.length < min);
}
