import { useState, type FormEvent } from "react";
import { Notice } from "../components/Notice.tsx";
import { cryptoProblem } from "../lib/browser.ts";
import { changePassword, unlock } from "../lib/gate.ts";

export function Gate({ onUnlock }: { onUnlock: () => void }) {
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const problem = cryptoProblem();

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const ok = await unlock(password);
    setBusy(false);
    if (ok) onUnlock();
    else setError("That password is not correct.");
  };

  return (
    <form className="card stack" style={{ maxWidth: 440 }} onSubmit={(e) => void submit(e)}>
      <h2>Organizer sign-in</h2>
      <p>This area is for the person running the draw. Participants can use the rest of the site without it.</p>
      {problem && <Notice kind="block">{problem}</Notice>}
      <div className="field">
        <label htmlFor="org-pass">Organizer password</label>
        <input id="org-pass" type="password" autoComplete="current-password" autoFocus value={password} onChange={(e) => setPassword(e.target.value)} />
      </div>
      {error && <Notice kind="block">{error}</Notice>}
      <div className="row">
        <button type="submit" className="btn btn--primary" disabled={busy || !password || !!problem}>
          {busy ? "Checking…" : "Sign in"}
        </button>
        <a className="btn" href="#/">
          Back to the participant site
        </a>
      </div>
    </form>
  );
}

export function ChangePassword() {
  const [open, setOpen] = useState(false);
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [again, setAgain] = useState("");
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (next !== again) return setMsg({ ok: false, text: "The two new passwords do not match." });
    setBusy(true);
    const r = await changePassword(current, next);
    setBusy(false);
    if (r.ok) {
      setMsg({ ok: true, text: "Password changed in this browser. To publish pairings, also set the same value as the PUBLISH_PASSWORD secret in Cloudflare." });
      setCurrent("");
      setNext("");
      setAgain("");
    } else setMsg({ ok: false, text: r.error });
  };

  if (!open)
    return (
      <button type="button" className="linklike" onClick={() => setOpen(true)}>
        Change password
      </button>
    );
  return (
    <form className="stack stack--tight" onSubmit={(e) => void submit(e)}>
      <div className="field">
        <label htmlFor="pw-cur">Current password</label>
        <input id="pw-cur" type="password" autoComplete="current-password" value={current} onChange={(e) => setCurrent(e.target.value)} />
      </div>
      <div className="field">
        <label htmlFor="pw-new">New password</label>
        <input id="pw-new" type="password" autoComplete="new-password" value={next} onChange={(e) => setNext(e.target.value)} />
      </div>
      <div className="field">
        <label htmlFor="pw-again">New password again</label>
        <input id="pw-again" type="password" autoComplete="new-password" value={again} onChange={(e) => setAgain(e.target.value)} />
      </div>
      {msg && <Notice kind={msg.ok ? "info" : "block"}>{msg.text}</Notice>}
      <div className="row">
        <button type="submit" className="btn btn--small btn--primary" disabled={busy || !current || !next}>
          Save
        </button>
        <button type="button" className="linklike" onClick={() => setOpen(false)}>
          Close
        </button>
      </div>
    </form>
  );
}
