import { useState } from "react";
import { Notice } from "../components/Notice.tsx";
import { MIN_CHAIN_SIZE } from "../lib/config.ts";
import { removePerson, replacePerson } from "../lib/organizer.ts";
import type { StepProps } from "./types.ts";

/** After the draw this screen shows codes only: no names, no emails, nothing that hints at who got whom. */
export function ManageStep({ state, run, go }: StepProps) {
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [filter, setFilter] = useState("");
  const [replacing, setReplacing] = useState<string | null>(null); // email of the person being replaced
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [keyCode, setKeyCode] = useState("");
  const draw = state.draw;

  if (!draw) {
    return (
      <div className="stack">
        <h2>After the draw</h2>
        <Notice>This opens once the draw has happened. Before that, remove people on the Import step.</Notice>
        <div><button type="button" className="btn" onClick={() => go("draw")}>Go to draw</button></div>
      </div>
    );
  }

  const codeOf = (id: string) => state.participants[id]?.code ?? "?";

  const doRemove = (id: string) => {
    if (!window.confirm(`Delete ${codeOf(id)}? Their giver will give to their receiver instead. Nobody else changes.`)) return;
    setError(null);
    setSuccess(null);
    const code = codeOf(id);
    const r = run((s) => removePerson(s, id));
    if (!r.ok) setError(r.error);
    else setSuccess(`${code} was deleted. Publish again so the change takes effect.`);
  };

  const doReplace = () => {
    if (!replacing) return;
    setError(null);
    setSuccess(null);
    const old = codeOf(replacing);
    let code = "";
    const r = run((s) => {
      const out = replacePerson(s, replacing, { name, email, publicKey: keyCode });
      code = out.code;
      return out.state;
    });
    if (!r.ok) return setError(r.error);
    setSuccess(`The new person now holds ${old}'s place as ${code}. Publish again so the change takes effect.`);
    setReplacing(null);
    setName("");
    setEmail("");
    setKeyCode("");
  };

  const q = filter.trim().toUpperCase();
  const rows = draw.groups.flatMap((g) => g.order.map((id) => ({ id, group: g.label, code: codeOf(id) }))).filter((r) => !q || r.code.toUpperCase().includes(q) || r.group.toUpperCase().includes(q));

  return (
    <div className="stack stack--loose">
      <div className="stack">
        <h2>After the draw</h2>
        <p>Someone left, or lost their key for good? Delete them or replace them. People are shown by code only.</p>
      </div>

      {error && <Notice kind="block" title="Could not do that.">{error}</Notice>}
      {success && <Notice kind="warn">{success} <button type="button" className="linklike" onClick={() => go("draw")}>Go to publish</button></Notice>}
      <div className="grid-2">
        <div className="card stack">
          <h3>Delete</h3>
          <p className="small">The person is removed and the gap closes. Their giver now gives to their receiver. A group needs at least {MIN_CHAIN_SIZE} people left.</p>
        </div>
        <div className="card stack">
          <h3>Replace</h3>
          <p className="small">A new person takes the exact place with the key code they made. Use this too when someone cannot get their key back: they make a new key code and you replace them with the same name and email.</p>
        </div>
      </div>

      {replacing && (
        <section className="card card--accent stack" aria-labelledby="rep">
          <h3 id="rep">Replace {codeOf(replacing)}</h3>
          <div className="grid-2">
            <div className="field">
              <label htmlFor="rep-name">New person's name</label>
              <input id="rep-name" type="text" value={name} onChange={(e) => setName(e.target.value)} />
            </div>
            <div className="field">
              <label htmlFor="rep-email">New person's work email</label>
              <input id="rep-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
            </div>
          </div>
          <div className="field">
            <label htmlFor="rep-key">New key code</label>
            <input id="rep-key" type="text" className="mono" placeholder="SSP-…" value={keyCode} onChange={(e) => setKeyCode(e.target.value)} />
            <span className="hint">They make it on the Create my key page and send it to you.</span>
          </div>
          <div className="row">
            <button type="button" className="btn btn--primary" disabled={!name.trim() || !email.trim() || !keyCode.trim()} onClick={doReplace}>Replace</button>
            <button type="button" className="btn btn--quiet" onClick={() => setReplacing(null)}>Cancel</button>
          </div>
        </section>
      )}

      <section className="stack" aria-labelledby="people">
        <div className="row row--between">
          <h3 id="people">People in the draw</h3>
          <input type="text" aria-label="Filter by code or group" placeholder="Filter by code or group" value={filter} onChange={(e) => setFilter(e.target.value)} style={{ maxWidth: 260 }} />
        </div>
        <div className="table-wrap">
          <table>
            <thead><tr><th>Code</th><th>Group</th><th><span className="sr-only">Actions</span></th></tr></thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id}>
                  <td className="mono">{r.code}</td>
                  <td>{r.group}</td>
                  <td className="num">
                    <div className="row" style={{ justifyContent: "flex-end", flexWrap: "nowrap" }}>
                      <button type="button" className="btn btn--small" onClick={() => { setReplacing(r.id); setError(null); setSuccess(null); }}>Replace</button>
                      <button type="button" className="btn btn--small btn--quiet" onClick={() => doRemove(r.id)}>Delete</button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
