import { useState } from "react";
import { copyText } from "../lib/browser.ts";

export function CopyButton({ text, label = "Copy", small = false, primary = false }: { text: string | (() => string); label?: string; small?: boolean; primary?: boolean }) {
  const [state, setState] = useState<"idle" | "done" | "failed">("idle");
  const onClick = async () => {
    const ok = await copyText(typeof text === "function" ? text() : text);
    setState(ok ? "done" : "failed");
    setTimeout(() => setState("idle"), 2000);
  };
  return (
    <button type="button" className={`btn ${small ? "btn--small" : ""} ${primary ? "btn--primary" : ""}`} onClick={onClick}>
      {state === "done" ? "Copied" : state === "failed" ? "Select and copy it by hand" : label}
    </button>
  );
}
