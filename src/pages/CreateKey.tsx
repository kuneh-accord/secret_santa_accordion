import { useState } from "react";
import { CopyButton } from "../components/CopyButton.tsx";
import { Notice } from "../components/Notice.tsx";
import { Santa } from "../components/Santa.tsx";
import { Snow } from "../components/Snow.tsx";
import { FORM_URL, MIN_PASSKEY_LENGTH, PASSKEY_PROMPT } from "../lib/config.ts";
import { cryptoProblem } from "../lib/browser.ts";
import { deriveKeyPair, formatPublicKey, formatSecretKey, isValidEmail, normalizePasskey } from "../lib/keys.ts";

export function CreateKey() {
  const [email, setEmail] = useState("");
  const [passkey, setPasskey] = useState("");
  const [again, setAgain] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [made, setMade] = useState<{ code: string; secret: string } | null>(null);

  const submit = async () => {
    setError(null);
    const insecure = cryptoProblem();
    if (insecure) return setError(insecure);
    if (!isValidEmail(email)) return setError("Enter your work email.");
    if (normalizePasskey(passkey).length < MIN_PASSKEY_LENGTH) return setError(`Use at least ${MIN_PASSKEY_LENGTH} characters.`);
    if (passkey !== again) return setError("The two do not match. Capitals and punctuation do not matter, but the words do.");
    setBusy(true);
    try {
      const pair = await deriveKeyPair(email, passkey);
      setMade({ code: formatPublicKey(pair.publicKey), secret: formatSecretKey(pair.secretKey) });
    } finally {
      setBusy(false);
    }
  };

  if (made) {
    return (
      <div className="split">
        <div className="stack stack--loose" style={{ justifyContent: "center" }}>
          <div className="stack">
            <p className="eyebrow">Done</p>
            <h1>Your two codes.</h1>
            <p className="lede">Paste the key code into the form. Keep the private key: you enter it on reveal day.</p>
          </div>
          <div className="stack stack--tight">
            <strong>1. Key code (goes in the form)</strong>
            <div className="codebox">{made.code}</div>
            <div className="row">
              <CopyButton text={made.code} label="Copy key code" primary />
              {FORM_URL && (
                <a className="btn" href={FORM_URL} target="_blank" rel="noreferrer">
                  Open the form
                </a>
              )}
            </div>
          </div>
          <div className="stack stack--tight">
            <strong>2. Private key (keep it to yourself)</strong>
            <div className="codebox">{made.secret}</div>
            <div className="row">
              <CopyButton text={made.secret} label="Copy private key" />
              <button type="button" className="btn btn--quiet" onClick={() => { setMade(null); setPasskey(""); setAgain(""); }}>Start again</button>
            </div>
            <p className="small muted">Save it somewhere safe, for example in a note to yourself. Lost it? Come back here and answer the question the same way to get it again.</p>
          </div>
        </div>
        <div className="panel-dark panel-dark--centered">
          <Snow />
          <Santa size={260} />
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
          <h1>Create my key.</h1>
          <p className="lede">Your answer makes your keys, and only you can open your match. If you lose your private key, answer the same way again to get it back.</p>
        </div>
        <div className="field">
          <label htmlFor="email">Work email</label>
          <input id="email" type="email" autoComplete="email" inputMode="email" value={email} onChange={(e) => setEmail(e.target.value)} />
        </div>
        <div className="field">
          <label htmlFor="pw">{PASSKEY_PROMPT}</label>
          <input id="pw" type="password" autoComplete="new-password" value={passkey} onChange={(e) => setPasskey(e.target.value)} />
          <span className="hint">Write a proper sentence you can write again if you lose your key, at least {MIN_PASSKEY_LENGTH} letters, numbers or spaces. Capitals, punctuation and extra spaces do not matter, but spelling does.</span>
        </div>
        <div className="field">
          <label htmlFor="pw2">Write it again</label>
          <input id="pw2" type="password" autoComplete="new-password" value={again} onChange={(e) => setAgain(e.target.value)} />
        </div>
        {error && <Notice kind="block">{error}</Notice>}
        <div>
          <button type="submit" className="btn btn--primary" disabled={busy}>
            {busy ? "Creating…" : "Create my keys"}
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
