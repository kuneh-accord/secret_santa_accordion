import { useCallback, useRef, useState } from "react";
import { decodeBackup } from "../lib/backup.ts";
import { emptyState } from "../lib/organizer.ts";
import type { OrganizerState } from "../lib/organizer.ts";

const KEY = "accordion-secret-santa/organizer/v1";

function load(): OrganizerState {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return emptyState();
    const parsed = JSON.parse(raw) as OrganizerState;
    return parsed.version === 1 ? { ...emptyState(), ...parsed } : emptyState();
  } catch {
    return emptyState();
  }
}

function persist(state: OrganizerState) {
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    /* storage full or blocked: the backup file is the safety net */
  }
}

export type RunResult = { ok: true } | { ok: false; error: string };
export type Run = (change: (s: OrganizerState) => OrganizerState) => RunResult;

export function useOrganizer() {
  const [state, setState] = useState<OrganizerState>(load);
  const ref = useRef(state);

  const run: Run = useCallback((change) => {
    try {
      const next = change(ref.current);
      ref.current = next;
      setState(next);
      persist(next);
      return { ok: true };
    } catch (e) {
      return { ok: false, error: e instanceof Error ? e.message : String(e) };
    }
  }, []);

  const restore = useCallback((text: string): RunResult => {
    try {
      const next = decodeBackup(text);
      ref.current = next;
      setState(next);
      persist(next);
      return { ok: true };
    } catch (e) {
      return { ok: false, error: e instanceof Error ? e.message : String(e) };
    }
  }, []);

  const clearAll = useCallback(() => {
    const next = emptyState();
    ref.current = next;
    setState(next);
    try {
      localStorage.removeItem(KEY);
    } catch {
      /* ignore */
    }
  }, []);

  return { state, run, restore, clearAll };
}
