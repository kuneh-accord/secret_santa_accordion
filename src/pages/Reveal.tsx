import { useEffect, useMemo, useState } from "react";
import { Gift } from "../components/Gift.tsx";
import { Santa } from "../components/Santa.tsx";
import { Notice } from "../components/Notice.tsx";
import { Snow } from "../components/Snow.tsx";
import { FORMAT_ID, PAIRINGS_API, PAIRINGS_FILE } from "../lib/config.ts";
import { cryptoProblem } from "../lib/browser.ts";
import { countdown, formatDateTime, formatDay } from "../lib/dates.ts";
import { b64decode } from "../lib/encoding.ts";
import { isValidEmail, parseSecretKey } from "../lib/keys.ts";
import type { PairingsFile } from "../lib/publish.ts";
import { emailLabel, open } from "../lib/seal.ts";
import type { RevealPayload } from "../lib/seal.ts";

type Load = { state: "loading" } | { state: "missing" } | { state: "ready"; file: PairingsFile };

function validFile(x: unknown): x is PairingsFile {
  const f = x as PairingsFile;
  return !!f && f.format === FORMAT_ID && typeof f.salt === "string" && !!f.entries && !!f.event;
}

export function Reveal() {
  const [load, setLoad] = useState<Load>({ state: "loading" });
  const [now, setNow] = useState(() => Date.now());
  const [email, setEmail] = useState("");
  const [secretText, setSecretText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [payload, setPayload] = useState<RevealPayload | null>(null);
  const [shown, setShown] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const get = (path: string) =>
      fetch(new URL(path, document.baseURI).toString(), { cache: "no-store" }).then((r) => (r.ok ? r.text() : Promise.reject(new Error("not found"))));
    // The live site stores the file behind /api/pairings. A plain pairings.json is the fallback (local testing, other hosts).
    get(PAIRINGS_API)
      .catch(() => get(PAIRINGS_FILE))
      .then((text) => {
        const json = JSON.parse(text);
        if (!cancelled) setLoad(validFile(json) ? { state: "ready", file: json } : { state: "missing" });
      })
      .catch(() => {
        if (!cancelled) setLoad({ state: "missing" });
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    if (!payload) return;
    const id = setTimeout(() => setShown(true), 60);
    return () => clearTimeout(id);
  }, [payload]);

  const file = load.state === "ready" ? load.file : null;
  const opensAt = useMemo(() => (file ? new Date(file.event.revealAt).getTime() : 0), [file]);
  const locked = !!file && now < opensAt;

  const submit = async () => {
    if (!file) return;
    setError(null);
    const insecure = cryptoProblem();
    if (insecure) return setError(insecure);
    if (!isValidEmail(email)) return setError("Enter the work email you used in the form.");
    const secret = parseSecretKey(secretText);
    if (!secret) return setError("That private key does not look right. It starts with SSK- and is about 60 characters. Copy it again in full.");
    setBusy(true);
    try {
      const box = file.entries[emailLabel(email, b64decode(file.salt))];
      if (!box) {
        setError("We could not find that email in the draw. Use the work email you gave in the form, or ask the organizer.");
        return;
      }
      const opened = open(box, secret);
      if (!opened) {
        setError("That private key does not open a match for this email. Check that the email is the one you used when you made your key.");
        return;
      }
      setShown(false);
      setPayload(opened);
    } finally {
      setBusy(false);
    }
  };

  const lockAgain = () => {
    setPayload(null);
    setShown(false);
    setSecretText("");
  };

  // ---------- states ----------
  if (load.state === "loading") return <p className="muted">Loading…</p>;

  if (load.state === "missing") {
    return (
      <div className="split">
        <div className="stack stack--loose" style={{ justifyContent: "center" }}>
          <div className="stack">
            <p className="eyebrow">Not yet</p>
            <h1>The draw is not published yet.</h1>
            <p className="lede">Check back after the reveal date is announced.</p>
          </div>
        </div>
        <div className="panel-dark panel-dark--centered">
          <Snow />
          <Santa size={260} />
        </div>
      </div>
    );
  }

  if (payload) {
    return (
      <div className="stack stack--loose">
        <div className="panel-dark" style={{ minHeight: 440, alignItems: "flex-start" }}>
          <Snow />
          <div className="split" style={{ width: "100%", alignItems: "center", position: "relative" }}>
            <div className="stack">
              <p>Hi {payload.giver}. You are gifting to</p>
              <div className={`reveal-content ${shown ? "reveal-content--in" : ""}`}>
                <div className="reveal-name">{payload.receiver}</div>
                <p style={{ marginTop: 12 }}>{payload.team}</p>
              </div>
            </div>
            <div style={{ justifySelf: "center" }}>
              <Gift open={shown} size={220} />
            </div>
          </div>
        </div>

        <div className="split">
          <section className="stack" aria-labelledby="wish-title">
            <h2 id="wish-title">Your team's wishlist</h2>
            <p>Ideas from your team, without names.</p>
            {payload.ideas.length > 0 ? (
              <ul className="wishlist">
                {payload.ideas.map((idea) => (
                  <li key={idea}>{idea}</li>
                ))}
              </ul>
            ) : (
              <Notice>Nobody on the team listed ideas, so anything goes.</Notice>
            )}
          </section>
          <section className="stack" aria-labelledby="when-title">
            <h2 id="when-title">The exchange</h2>
            <p>{payload.exchangeOn ? formatDay(payload.exchangeOn) : "The organizer will share the exchange date."}</p>
            <Notice title="Keep it secret.">Your match finds out at the exchange.</Notice>
            <div>
              <button type="button" className="btn" onClick={lockAgain}>
                Hide this and lock again
              </button>
            </div>
          </section>
        </div>
      </div>
    );
  }

  if (locked && file) {
    return (
      <div className="stack stack--loose">
        <div className="panel-dark panel-dark--centered" style={{ minHeight: 440 }}>
          <Snow />
          <div className="stack" style={{ alignItems: "center", position: "relative" }}>
            <Santa size={200} />
            <h2>Your match opens on {formatDateTime(file.event.revealAt)}.</h2>
            <p className="countdown" aria-live="off">
              {countdown(opensAt - now)}
            </p>
            <p>{file.event.name}</p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="split">
      <form
        className="stack"
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          void submit();
        }}
      >
        <div className="stack">
          <h1>Reveal my match.</h1>
          <p className="lede">Enter your work email and private key.</p>
        </div>
        <div className="field">
          <label htmlFor="email">Work email</label>
          <input id="email" type="email" autoComplete="email" inputMode="email" value={email} onChange={(e) => setEmail(e.target.value)} />
        </div>

        <div className="field">
          <label htmlFor="key">Private key</label>
          <textarea id="key" className="mono" rows={3} spellCheck={false} placeholder="SSK-…" value={secretText} onChange={(e) => setSecretText(e.target.value)} />
          <span className="hint">The one the Create my key page showed you. Lost it? Make it again there with the same email and answer.</span>
        </div>

        {error && (
          <Notice kind="block" title="Could not open your match.">
            {error}
          </Notice>
        )}
        <div>
          <button type="submit" className="btn btn--primary" disabled={busy}>
            {busy ? "Opening…" : "Reveal my match"}
          </button>
        </div>
      </form>
      <div className="panel-dark panel-dark--centered">
        <Snow />
        <Santa size={260} />
      </div>
    </div>
  );
}
