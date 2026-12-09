import { useMemo, useState } from "react";
import { Notice } from "../components/Notice.tsx";
import { buildParticipants, FIELD_LABELS, guessMapping, parseTimestamp, readTableFile } from "../lib/importer.ts";
import type { Field, Mapping, Table } from "../lib/importer.ts";
import { applyImport, removePerson, resetDraw, restorePerson } from "../lib/organizer.ts";
import type { StepProps } from "./types.ts";

const REQUIRED: Field[] = ["email", "name", "team", "key"];
const FIELD_ORDER: Field[] = ["participating", "name", "email", "team", "key", "idea1", "idea2", "idea3", "timestamp"];

export function ImportStep({ state, run, go }: StepProps) {
  const [table, setTable] = useState<Table | null>(null);
  const [fileName, setFileName] = useState("");
  const [mapping, setMapping] = useState<Mapping | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState("");

  const result = useMemo(() => (table && mapping ? buildParticipants(table, mapping, state.removed) : null), [table, mapping, state.removed]);
  const missing = mapping ? REQUIRED.filter((f) => mapping[f] < 0) : [];

  const onFile = async (file: File | undefined) => {
    if (!file) return;
    setError(null);
    try {
      const t = await readTableFile(file);
      setTable(t);
      setFileName(file.name);
      setMapping(guessMapping(t.headers, t.rows));
    } catch (e) {
      setTable(null);
      setMapping(null);
      setError(e instanceof Error ? e.message : "Could not read that file.");
    }
  };

  const commit = () => {
    if (!result) return;
    const r = run((s) => applyImport(s, result, fileName));
    if (!r.ok) setError(r.error);
    else {
      setTable(null);
      setMapping(null);
    }
  };

  const people = Object.values(state.participants).filter((p) => {
    const q = filter.trim().toLowerCase();
    return !q || [p.name, p.email, p.team].some((x) => x.toLowerCase().includes(q));
  });
  const errors = state.issues.filter((i) => i.level === "error");
  const others = state.issues.filter((i) => i.level !== "error");

  if (state.draw) {
    return (
      <div className="stack stack--loose">
        <h2>Import</h2>
        <Notice kind="warn" title="The draw has happened.">
          Importing again would change who is in it. To remove or replace someone, use <button type="button" className="linklike" onClick={() => go("manage")}>After the draw</button>.
        </Notice>
        <div>
          <button
            type="button"
            className="btn"
            onClick={() => {
              if (window.confirm("Start over? This deletes the current draw. Anyone who already opened their match would be affected. Download a backup first.")) run(resetDraw);
            }}
          >
            Start over with a new draw
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="stack stack--loose">
      <div className="stack">
        <h2>Import</h2>
        <p>Download the responses from Microsoft Forms ("Open in Excel") and upload the file here. Importing again replaces the list, so you can re-import as more responses arrive. Each person needs the key code they made on the Create my key page. Rows without a valid one are left out.</p>
      </div>

      <div className="dropzone stack stack--tight">
        <label className="label" htmlFor="file">Forms export (.xlsx or .csv)</label>
        <input id="file" type="file" accept=".xlsx,.xlsm,.csv,.txt" onChange={(e) => void onFile(e.target.files?.[0])} />
        <span className="small muted">Nothing is uploaded anywhere. The file is read in your browser.</span>
      </div>

      {error && <Notice kind="block" title="Could not import.">{error}</Notice>}

      {table && mapping && result && (
        <div className="card card--accent stack">
          <h3>Check the columns</h3>
          <p className="small">We matched the columns by their names. Correct anything that looks wrong.</p>
          <div className="mapping">
            {FIELD_ORDER.map((field) => {
              const idx = mapping[field];
              const rawSample = idx >= 0 ? (table.rows.find((r) => (r[idx] ?? "").trim())?.[idx] ?? "") : "";
              const when = field === "timestamp" ? parseTimestamp(rawSample) : null;
              const sample = field.startsWith("idea") ? "" : when ? new Date(when).toLocaleString("en-IN") : rawSample; // gift ideas are never shown to the organizer
              return (
                <div className="field" key={field}>
                  <label htmlFor={`map-${field}`}>
                    {FIELD_LABELS[field]}
                    {REQUIRED.includes(field) ? " *" : ""}
                  </label>
                  <select id={`map-${field}`} value={idx} onChange={(e) => setMapping({ ...mapping, [field]: Number(e.target.value) })}>
                    <option value={-1}>(not used)</option>
                    {table.headers.map((h, i) => (
                      <option key={i} value={i}>
                        {h || `Column ${i + 1}`}
                      </option>
                    ))}
                  </select>
                  <span className="sample" title={sample}>{sample ? `e.g. ${sample.slice(0, 60)}` : ""}</span>
                </div>
              );
            })}
          </div>

          <div className="facts">
            <div className="fact"><b>{result.stats.participating}</b>will take part</div>
            <div className="fact"><b>{result.stats.declined}</b>said no</div>
            <div className="fact"><b>{result.stats.duplicatesMerged}</b>submitted twice</div>
            <div className="fact"><b>{result.stats.excluded}</b>left out</div>
          </div>

          {missing.length > 0 && (
            <Notice kind="block" title="Map these columns first:">
              {missing.map((f) => FIELD_LABELS[f]).join(", ")}.
            </Notice>
          )}
          {result.issues.filter((i) => i.level !== "info").length > 0 && (
            <details className="notice" open>
              <summary>
                <strong>Things to look at ({result.issues.filter((i) => i.level !== "info").length})</strong>
              </summary>
              <ul>
                {result.issues.filter((i) => i.level !== "info").map((i, n) => (
                  <li key={n}>{i.row ? `Row ${i.row}: ` : ""}{i.message}</li>
                ))}
              </ul>
            </details>
          )}
          <div className="row">
            <button type="button" className="btn btn--primary" disabled={missing.length > 0 || result.participants.length === 0} onClick={commit}>
              Import {result.participants.length} {result.participants.length === 1 ? "person" : "people"}
            </button>
            <button type="button" className="btn btn--quiet" onClick={() => { setTable(null); setMapping(null); }}>
              Cancel
            </button>
          </div>
        </div>
      )}

      {Object.keys(state.participants).length > 0 && (
        <div className="stack">
          <div className="row row--between">
            <h3>
              {Object.keys(state.participants).length} people in the draw
              {state.lastImport ? <span className="muted small"> from {state.lastImport.fileName}</span> : null}
            </h3>
            <input type="text" aria-label="Filter people" placeholder="Filter by name, email or team" value={filter} onChange={(e) => setFilter(e.target.value)} style={{ maxWidth: 280 }} />
          </div>
          {errors.length > 0 && (
            <details className="notice notice--warn">
              <summary><strong>{errors.length} {errors.length === 1 ? "row was" : "rows were"} left out</strong></summary>
              <ul>{errors.map((i, n) => <li key={n}>{i.row ? `Row ${i.row}: ` : ""}{i.message}</li>)}</ul>
            </details>
          )}
          {others.length > 0 && (
            <details className="notice">
              <summary>{others.length} other notes</summary>
              <ul>{others.map((i, n) => <li key={n}>{i.row ? `Row ${i.row}: ` : ""}{i.message}</li>)}</ul>
            </details>
          )}
          <div className="table-wrap">
            <table>
              <thead>
                <tr><th>Code</th><th>Name</th><th>Email</th><th>Team</th><th className="num">Ideas</th><th><span className="sr-only">Actions</span></th></tr>
              </thead>
              <tbody>
                {people.map((p) => (
                  <tr key={p.email}>
                    <td className="mono">{p.code}</td>
                    <td>{p.name}</td>
                    <td>{p.email}</td>
                    <td>{p.team}</td>
                    <td className="num">{p.ideas.length}</td>
                    <td className="num">
                      <button type="button" className="btn btn--small btn--quiet" onClick={() => { if (window.confirm(`Remove ${p.name} from the draw?`)) run((s) => removePerson(s, p.email)); }}>
                        Remove
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {state.removed.length > 0 && (
        <details className="notice">
          <summary>{state.removed.length} removed {state.removed.length === 1 ? "person" : "people"} (skipped on import)</summary>
          <ul>
            {state.removed.map((e) => (
              <li key={e}>
                {e} <button type="button" className="linklike" onClick={() => run((s) => restorePerson(s, e))}>Allow again</button>
              </li>
            ))}
          </ul>
        </details>
      )}

      <div>
        <button type="button" className="btn btn--primary" disabled={Object.keys(state.participants).length === 0} onClick={() => go("teams")}>
          Next: check the teams
        </button>
      </div>
    </div>
  );
}
