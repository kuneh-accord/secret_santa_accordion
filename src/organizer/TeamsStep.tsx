import { Notice } from "../components/Notice.tsx";
import { MIN_GROUP_SIZE } from "../lib/config.ts";
import { activeTeams, currentGroups, reconcileAssignments, withAssignments } from "../lib/organizer.ts";
import { moveTeam, suggestAssignments } from "../lib/teams.ts";
import type { StepProps } from "./types.ts";

export function TeamsStep({ state, run, go }: StepProps) {
  const teams = activeTeams(state);
  const { assignments } = reconcileAssignments(teams, state.assignments);
  const groups = currentGroups(state);
  const tooSmall = groups.filter((g) => g.memberIds.length < MIN_GROUP_SIZE);
  const locked = !!state.draw;

  if (teams.length === 0) {
    return (
      <div className="stack">
        <h2>Teams</h2>
        <Notice>Import the responses first.</Notice>
        <div><button type="button" className="btn" onClick={() => go("import")}>Go to import</button></div>
      </div>
    );
  }

  const change = (team: string, selected: string) => {
    const anchor = selected === team ? team : assignments[selected] ?? selected;
    run((s) => withAssignments(s, moveTeam(assignments, team, anchor), false));
  };

  return (
    <div className="stack stack--loose">
      <div className="stack">
        <h2>Teams</h2>
        <p>
          Everyone is matched inside their group. A group needs at least {MIN_GROUP_SIZE} people, so smaller teams are combined. Check the suggestion and confirm it. Nothing is drawn until you do.
        </p>
      </div>

      {locked && <Notice kind="warn">The draw has happened, so the groups are fixed.</Notice>}

      <div className="stack">
        <h3>Groups ({groups.length})</h3>
        <div className="table-wrap">
          <table>
            <thead><tr><th>Group</th><th className="num">People</th><th>Status</th></tr></thead>
            <tbody>
              {groups.map((g) => (
                <tr key={g.id}>
                  <td>
                    {g.label}
                    {g.teams.length > 1 && <span className="muted small"> (combined)</span>}
                  </td>
                  <td className="num">{g.memberIds.length}</td>
                  <td>{g.memberIds.length >= MIN_GROUP_SIZE ? <span className="tag tag--ok">Ready</span> : <span className="tag tag--bad">Needs {MIN_GROUP_SIZE - g.memberIds.length} more</span>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {tooSmall.length > 0 && (
        <Notice kind="block" title="Not enough people yet.">
          {tooSmall.map((g) => g.label).join(", ")} {tooSmall.length === 1 ? "has" : "have"} fewer than {MIN_GROUP_SIZE} people. Combine {tooSmall.length === 1 ? "it" : "them"} with another team below, or import more responses.
        </Notice>
      )}

      <div className="stack">
        <h3>Change who is drawn together</h3>
        <div className="table-wrap">
          <table>
            <thead><tr><th>Team</th><th className="num">People</th><th>Drawn together with</th></tr></thead>
            <tbody>
              {teams.map((t) => (
                <tr key={t.name}>
                  <td>{t.name}</td>
                  <td className="num">{t.memberIds.length}</td>
                  <td>
                    <select aria-label={`Group for ${t.name}`} disabled={locked} value={assignments[t.name] ?? t.name} onChange={(e) => change(t.name, e.target.value)}>
                      {teams.map((o) => (
                        <option key={o.name} value={o.name}>
                          {o.name === t.name ? "Its own group" : o.name}
                        </option>
                      ))}
                    </select>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div>
          <button type="button" className="btn btn--quiet btn--small" disabled={locked} onClick={() => run((s) => withAssignments(s, suggestAssignments(teams), false))}>
            Reset to the suggestion
          </button>
        </div>
      </div>

      <div className="row">
        {state.teamsConfirmed ? (
          <>
            <span className="tag tag--ok">Teams confirmed</span>
            <button type="button" className="btn btn--primary" onClick={() => go("draw")}>Next: draw and share</button>
          </>
        ) : (
          <button
            type="button"
            className="btn btn--primary"
            disabled={tooSmall.length > 0 || locked}
            onClick={() => run((s) => ({ ...withAssignments(s, assignments, true) }))}
          >
            Confirm these groups
          </button>
        )}
      </div>
    </div>
  );
}
