import type { ReactNode } from "react";
import { APP_NAME, FORM_URL } from "../lib/config.ts";

/**
 * Two clearly separate experiences:
 *  - "participant" (default): what every colleague sees. A clear Organizer button leads to organizer settings.
 *  - "organizer": a distinct, labelled admin area with its own banner and a way back to the participant site.
 */
export function Shell({ route, mode = "participant", children }: { route: string; mode?: "participant" | "organizer"; children: ReactNode }) {
  const organizer = mode === "organizer";
  const wide = organizer;
  const link = (to: string, label: string) => (
    <a href={`#${to}`} aria-current={route === to ? "page" : undefined}>
      {label}
    </a>
  );
  return (
    <>
      {organizer && (
        <div className="orgbar" role="region" aria-label="Organizer mode">
          <div className="shell shell--wide orgbar__inner">
            <strong>Organizer settings</strong>
            <a href="#/">← Back to the participant site</a>
          </div>
        </div>
      )}
      <header className="topbar">
        <div className={`shell ${wide ? "shell--wide" : ""} topbar__inner`}>
          <a className="brand" href={organizer ? "#/organizer" : "#/"}>
            <span className="brand__mark" aria-hidden="true">
              <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="#eefb87" strokeWidth="1">
                <rect x="2.5" y="7" width="11" height="7" />
                <rect x="1.5" y="4.5" width="13" height="2.5" />
                <path d="M8 4.5V14" />
              </svg>
            </span>
            <span>{APP_NAME}</span>
          </a>
          {!organizer && (
            <nav className="nav" aria-label="Main">
              {link("/key", "Create my key")}
              {FORM_URL && (
                <a href={FORM_URL} target="_blank" rel="noreferrer">
                  Fill the form
                </a>
              )}
              {link("/reveal", "Reveal my match")}
              <a className="nav__org" href="#/organizer">
                <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.2" aria-hidden="true">
                  <circle cx="8" cy="8" r="2.2" />
                  <path d="M8 1.5v2M8 12.5v2M1.5 8h2M12.5 8h2M3.4 3.4l1.4 1.4M11.2 11.2l1.4 1.4M12.6 3.4l-1.4 1.4M4.8 11.2l-1.4 1.4" />
                </svg>
                Organizer
              </a>
            </nav>
          )}
        </div>
      </header>
      <main className={`shell ${wide ? "shell--wide" : ""} page`}>{children}</main>
      <footer className="footer">
        <div className={`shell ${wide ? "shell--wide" : ""} footer__inner`}>
          {organizer && <span>Everything on this page is saved in this browser only.</span>}
        </div>
      </footer>
    </>
  );
}
