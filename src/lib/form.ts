import { FORM_PREFILL_URL } from "./config.ts";

/** The form link with this person's work email and key code already filled in. */
export function prefilledFormLink(email: string, keyCode: string, template: string = FORM_PREFILL_URL): string {
  return template
    .replace("EMAILHERE", encodeURIComponent(email.trim()))
    .replace("KEYCODEHERE", encodeURIComponent(keyCode));
}
