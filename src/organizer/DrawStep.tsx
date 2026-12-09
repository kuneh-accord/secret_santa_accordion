import { CopyButton } from "../components/CopyButton.tsx";
import { Notice } from "../components/Notice.tsx";
import { downloadFile, siteBase, stamp } from "../lib/browser.ts";
import { encodeBackup } from "../lib/backup.ts";
import { PAIRINGS_API, PAIRINGS_FILE } from "../lib/config.ts";
import { formatDateTime, formatDay } from "../lib/dates.ts";
import { drawProblems, markBackedUp, markPublished, needsBackup, needsPublish, resetDraw, runDraw } from "../lib/organizer.ts";
import { buildPairingsFile, publishProblems } from "../lib/publish.ts";
import { useState } from "react";
import { sessionPassword } from "../lib/gate.ts";
import type { StepProps } from "./types.ts";

export function DrawStep({ state, run, go }: StepProps) {
  const [error, setError] = useState<string | null>(null);
  const [pubBusy, setPubBusy] = useState(false);
  const [pubMsg, setPubMsg] = useState<string | null>(null);
  const draw = state.draw;
  const revealLink = `${siteBase()}#/reveal`;
  const revealIso = state.event.revealAt ? new Date(state.event.revealAt).toISOString() : "";

  const announcementLines = [
    `🎁 ${state.event.name || "Secret Santa"}: matches are ready!`,
    "",
  ];
  if (revealIso) announcementLines.push(`Your match opens on ${formatDateTime(revealIso)}.`, "");
  announcementLines.push(
    `Open ${revealLink}`,
    "Enter your work email and the private key you saved.",
  );
  if (state.event.exchangeOn) announcementLines.push("", `We exchange gifts on ${formatDay(state.event.exchangeOn)}.`);
  const announcement = announcementLines.join("\n");

  const doDraw = () => {
    setError(null);
    const r = run(runDraw);
    if (!r.ok) setError(r.error);
  };

  const download = () => {
    setError(null);
    try {
      const file = buildPairingsFile(state);
      downloadFile(PAIRINGS_FILE, JSON.stringify(file));
      run(markPublished);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not build the file.");
    }
  };

  const publishOnline = async () => {
    setError(null);
    setPubMsg(null);
    setPubBusy(true);
    try {
      const file = buildPairingsFile(state);
      const res = await fetch(new URL(PAIRINGS_API, document.baseURI).toString(), {
        method: "PUT",
        headers: { "content-type": "application/json", "x-publish-password": sessionPassword() },
        body: JSON.stringify(file),
      });
      if (res.ok) {
        run(markPublished);
        setPubMsg("Published. Everyone can now use the reveal page.");
      } else if (res.status === 404 || res.status === 405) {
        setError("Online publishing is not available at this address. Use the download option below instead.");
      } else {
        const body = await res.json().catch(() => null);
        setError(res.status === 401 ? "The server did not accept your organizer password. The PUBLISH_PASSWORD secret in Cloudflare must be the same as the password you signed in with." : body?.error ?? "Could not publish. Try again.");
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not publish.");
    } finally {
      setPubBusy(false);
    }
  };

  const backup = () => {
    downloadFile(`secret-santa-backup-${stamp()}.json`, encodeBackup(state));
    run(markBackedUp);
  };

  if (!draw) {
    const problems = drawProblems(state);
    return (
      <div className="stack stack--loose">
        <div className="stack">
          <h2>Draw and share</h2>
          <p>One click pairs everyone inside their group, as a single loop where each person gives to the next. This site will not show you who got whom.</p>
        </div>
        {problems.length > 0 ? (
          <Notice kind="block" title="Before you can draw:">
            <ul>{problems.map((p) => <li key={p}>{p}</li>)}</ul>
          </Notice>
        ) : (
          <Notice title="Ready.">{Object.keys(state.participants).length} people in {state.assignments ? "confirmed" : ""} groups.</Notice>
        )}
        {!state.event.revealAt && <Notice kind="warn">You have not set the reveal date yet. You can still draw, but you need it before publishing.</Notice>}
        {error && <Notice kind="block">{error}</Notice>}
        <div className="row">
          <button type="button" className="btn btn--primary" disabled={problems.length > 0} onClick={doDraw}>Run the draw</button>
          <button type="button" className="btn btn--quiet" onClick={() => go("teams")}>Back to teams</button>
        </div>
      </div>
    );
  }

  const blockers = publishProblems(state);
  return (
    <div className="stack stack--loose">
      <div className="stack">
        <h2>Draw and share</h2>
        <p>The draw is done. Publish the file, back it up, then share the link.</p>
      </div>

      <div className="table-wrap">
        <table>
          <thead><tr><th>Group</th><th className="num">People</th><th>Result</th></tr></thead>
          <tbody>
            {draw.groups.map((g) => (
              <tr key={g.id}>
                <td>{g.label}</td>
                <td className="num">{g.order.length}</td>
                <td><span className="tag tag--ok">One loop, nobody left out</span></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {error && <Notice kind="block">{error}</Notice>}

      <section className="card stack" aria-labelledby="pub">
        <h3 id="pub">1. Publish {PAIRINGS_FILE}</h3>
        <p>
          This one small file holds everyone's locked match. It contains no readable names, emails or pairings. {needsPublish(state) ? "It has changes that are not published yet." : "It is up to date."}
        </p>
        {blockers.length > 0 && <Notice kind="warn"><ul>{blockers.map((b) => <li key={b}>{b}</li>)}</ul></Notice>}
        {pubMsg && <Notice>{pubMsg}</Notice>}
        <div className="row">
          <button type="button" className="btn btn--primary" disabled={blockers.length > 0 || pubBusy} onClick={() => void publishOnline()}>
            {pubBusy ? "Publishing…" : "Publish now"}
          </button>
          <span className="small muted">Press it again after every delete or replace.</span>
        </div>
        <details>
          <summary>Not on the live site? Download the file instead</summary>
          <div className="stack stack--tight" style={{ marginTop: 8 }}>
            <div className="row">
              <button type="button" className="btn" disabled={blockers.length > 0} onClick={download}>Download {PAIRINGS_FILE}</button>
            </div>
            <span className="small muted">For testing on your own computer, put the file in the project's <code>public</code> folder. On another host, put it next to <code>index.html</code>.</span>
          </div>
        </details>
      </section>

      <section className="card stack" aria-labelledby="bk">
        <h3 id="bk">2. Back up the draw</h3>
        <p>{needsBackup(state) ? "No backup of the latest changes yet." : "Your backup is up to date."} You need the backup to delete or replace people if this browser is ever cleared. Keep it private.</p>
        <div className="row"><button type="button" className="btn" onClick={backup}>Download backup</button></div>
      </section>

      <section className="card stack" aria-labelledby="sh">
        <h3 id="sh">3. Share the link</h3>
        <div className="codebox">{revealLink}</div>
        <textarea readOnly rows={8} value={announcement} aria-label="Announcement message" />
        <div className="row">
          <CopyButton text={announcement} label="Copy announcement" primary />
          <CopyButton text={revealLink} label="Copy link only" />
          <a className="btn" href="#/reveal" target="_blank" rel="noreferrer">Open the reveal page</a>
        </div>
        <p className="small muted">Post it once in Teams. To test, set the reveal time in Set up to a moment in the past, publish, and reveal with a key you made yourself.</p>
      </section>

      <section className="stack" aria-labelledby="dg">
        <h3 id="dg">Need to change something?</h3>
        <p>Use <button type="button" className="linklike" onClick={() => go("manage")}>After the draw</button> to delete or replace a person. Nobody else's match changes more than it has to.</p>
        <div>
          <button
            type="button"
            className="btn btn--quiet btn--small"
            onClick={() => {
              if (window.confirm("Start over? This deletes the current draw. Anyone who already opened their match would see a different one. Download a backup first.")) run(resetDraw);
            }}
          >
            Start over with a new draw
          </button>
        </div>
      </section>
    </div>
  );
}
