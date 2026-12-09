import type { ReactNode } from "react";

export function Notice({ kind = "info", title, children }: { kind?: "info" | "warn" | "block"; title?: string; children?: ReactNode }) {
  return (
    <div className={`notice ${kind === "warn" ? "notice--warn" : kind === "block" ? "notice--block" : ""}`} role={kind === "info" ? "note" : "alert"}>
      {title && <strong>{title}</strong>}
      {title && children ? " " : null}
      {children}
    </div>
  );
}
