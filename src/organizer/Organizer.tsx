import { useState } from "react";
import { Notice } from "../components/Notice.tsx";
import { decodeBackup } from "../lib/backup.ts";
import { needsBackup, needsPublish } from "../lib/organizer.ts";
import { ChangePassword, Gate } from "./Gate.tsx";
import { isUnlocked, lock } from "../lib/gate.ts";
import { DrawStep } from "./DrawStep.tsx";
import { ImportStep } from "./ImportStep.tsx";
import { ManageStep } from "./ManageStep.tsx";
import { SetupStep } from "./SetupStep.tsx";
import { TeamsStep } from "./TeamsStep.tsx";
import type { StepId } from "./types.ts";
import { useOrganizer } from "./useOrganizer.ts";
import { downloadFile, stamp } from "../lib/browser.ts";
import { encodeBackup } from "../lib/backup.ts";
import { markBackedUp } from "../lib/organizer.ts";

const STEPS: { id: StepId; label: string }[] = [
  { id: "setup", label: "Set up" },
  { id: "import", label: "Import" },
  { id: "teams", label: "Teams" },
  { id: "draw", label: "Draw and share" },
  { id: "manage", label: "After the draw" },
];

export function Organizer() {
  const [unlocked, setUnlocked] = useState(isUnlocked);
  if (!unlocked) return <Gate onUnlock={() => setUnlocked(true)} />;
  return <OrganizerConsole onLock={() => { lock(); setUnlocked(false); }} />;
}

function OrganizerConsole({ onLock }: { onLock: () => void }) {
  const { state, run, restore, clearAll } = useOrganizer();
  const [step, setStep] = useState<StepId>(() => (state.draw ? "draw" : Object.keys(state.participants).length > 0 ? "teams" : "setup"));
  const [message, setMessage] = useState<string | null>(null);

  const done: Record<StepId, boolean> = {
    setup: !!state.event.name && !!state.event.revealAt,
    import: Object.keys(state.participants).length > 0,
    teams: state.teamsConfirmed || !!state.draw,
    draw: !!state.draw && !needsPublish(state),
    manage: false,
  };

  const backup = () => {
    downloadFile(`secret-santa-backup-${stamp()}.json`, encodeBackup(state));
    run(markBackedUp);
  };

  const onRestore = async (file: File | undefined) => {
    if (!file) return;
    const text = await file.text();
    try {
      decodeBackup(text);
    } catch (e) {
      setMessage(e instanceof Error ? e.message : "Could not read that file.");
      return;
    }
    if (state.draw && !window.confirm("This replaces everything currently on this page with the backup. Continue?")) return;
    const result = restore(text);
    setMessage(result.ok ? "Backup restored." : result.error);
  };

  const props = { state, run, go: setStep };

  return (
    <div className="stack stack--loose">
      <div className="stack">
        <h1 style={{ fontSize: "clamp(2rem, 4vw, 2.8rem)" }}>Run the draw</h1>
        <p className="lede">Run the draw in five steps. Everything is saved in this browser. You never see who got whom.</p>
      </div>

      {state.draw && needsBackup(state) && (
        <Notice kind="warn" title="Download a backup.">
          The draw lives in this browser only. Without a backup you cannot delete or replace anyone if this browser is cleared.{" "}
          <button type="button" className="linklike" onClick={backup}>
            Download backup now
          </button>
        </Notice>
      )}
      {state.draw && needsPublish(state) && (
        <Notice kind="warn" title="You have changes that are not published.">
          Download the updated pairings.json from <button type="button" className="linklike" onClick={() => setStep("draw")}>Draw and share</button> and put it on the website.
        </Notice>
      )}
      {message && (
        <Notice title="">
          {message}{" "}
          <button type="button" className="linklike" onClick={() => setMessage(null)}>
            Dismiss
          </button>
        </Notice>
      )}

      <div className="org">
        <nav aria-label="Steps" className="stack">
          <ol className="steps">
            {STEPS.map((s, i) => (
              <li key={s.id} className={done[s.id] ? "done" : ""}>
                <button type="button" aria-current={step === s.id ? "step" : undefined} onClick={() => setStep(s.id)}>
                  <span className="n">{i + 1}</span>
                  <span>{s.label}</span>
                </button>
              </li>
            ))}
          </ol>
          <div className="stack stack--tight small" style={{ marginTop: 8 }}>
            <button type="button" className="btn btn--small" onClick={backup}>
              Download backup
            </button>
            <label className="btn btn--small" style={{ cursor: "pointer" }}>
              Restore from backup
              <input type="file" accept=".json,application/json" className="sr-only" onChange={(e) => void onRestore(e.target.files?.[0])} />
            </label>
            <button
              type="button"
              className="linklike"
              onClick={() => {
                if (window.confirm("Clear everything from this browser? Download a backup first if you may need it.")) clearAll();
              }}
            >
              Clear everything
            </button>
            <hr style={{ border: 0, borderTop: "1px solid var(--line)", width: "100%" }} />
            <ChangePassword />
            <button type="button" className="linklike" onClick={onLock}>
              Sign out
            </button>
          </div>
        </nav>

        <section aria-live="polite">
          {step === "setup" && <SetupStep {...props} />}
          {step === "import" && <ImportStep {...props} />}
          {step === "teams" && <TeamsStep {...props} />}
          {step === "draw" && <DrawStep {...props} />}
          {step === "manage" && <ManageStep {...props} />}
        </section>
      </div>
    </div>
  );
}
