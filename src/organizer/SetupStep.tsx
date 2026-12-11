import { CopyButton } from "../components/CopyButton.tsx";
import { Notice } from "../components/Notice.tsx";
import { BOARD_SIZE } from "../lib/config.ts";
import { siteBase } from "../lib/browser.ts";
import { formatDateTime, formatDay } from "../lib/dates.ts";
import type { StepProps } from "./types.ts";

export function SetupStep({ state, run, go }: StepProps) {
  const set = (patch: Partial<typeof state.event>) => run((s) => ({ ...s, event: { ...s.event, ...patch } }));
  const siteLink = siteBase();
  const revealAtIso = state.event.revealAt ? new Date(state.event.revealAt).toISOString() : "";

  const inviteLines = [
    `🎄 ${state.event.name || "Secret Santa"} is on!`,
    "",
    "You will be matched with someone from your own team. To join:",
    `1. Open ${siteLink}#/key and create your key. Save your private key: you need it on reveal day.`,
    "2. Press Open the form on that page. It opens with your key code filled in. Add up to 3 gift ideas and submit.",
    "",
    `Reveal day: open ${siteLink}#/reveal and enter your work email and private key.`,
  ];
  const inviteMessage = inviteLines.join("\n");

  return (
    <div className="stack stack--loose">
      <div className="stack">
        <h2>Set up</h2>
        <p>Name the event and set your dates. You can change them until you publish.</p>
      </div>

      <div className="card stack">
        <div className="field">
          <label htmlFor="event-name">Event name</label>
          <input id="event-name" type="text" value={state.event.name} onChange={(e) => set({ name: e.target.value })} />
        </div>
        <div className="grid-2">
          <div className="field">
            <label htmlFor="reveal-at">Reveal opens on</label>
            <input id="reveal-at" type="datetime-local" value={state.event.revealAt} onChange={(e) => set({ revealAt: e.target.value })} />
            <span className="hint">Before this time, people see a countdown instead of their match.</span>
          </div>
          <div className="field">
            <label htmlFor="exchange-on">Gift exchange date</label>
            <input id="exchange-on" type="date" value={state.event.exchangeOn} onChange={(e) => set({ exchangeOn: e.target.value })} />
            <span className="hint">Shown to everyone with their match.</span>
          </div>
        </div>
        {state.draw && <Notice kind="warn">The draw already exists. After changing a date, publish pairings.json again.</Notice>}
      </div>

      <div className="stack">
        <h3>Float the Microsoft Form</h3>
        <p>Create the form (see docs/FORM-SETUP.md), then send people the invitation below with the form link added. People make their own key code before they fill it in.</p>
        <div className="codeblock">
          <textarea readOnly rows={9} value={inviteMessage} aria-label="Invitation message" />
          <div className="row">
            <CopyButton text={inviteMessage} label="Copy invitation message" primary />
          </div>
        </div>
        <p className="small muted">
          Each team's wishlist shows {BOARD_SIZE} ideas, chosen automatically and fairly: first preferences first, then second, then third, picking at random when there are more than fit.
        </p>
      </div>

      <div>
        <button type="button" className="btn btn--primary" onClick={() => go("import")}>
          Next: import the responses
        </button>
      </div>
    </div>
  );
}
