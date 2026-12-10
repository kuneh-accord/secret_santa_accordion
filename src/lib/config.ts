// Everything an organizer might want to tune lives here.

export const APP_NAME = "Accordion Secret Santa";
export const FORMAT_ID = "accordion-secret-santa/v3";
export const PAIRINGS_FILE = "pairings.json";
export const PAIRINGS_API = "api/pairings";

/** A team (or merged group of teams) needs at least this many people to be drawn. */
export const MIN_GROUP_SIZE = 4;
/** Below this a gift chain cannot work (2 people would just swap gifts). */
export const MIN_CHAIN_SIZE = 3;
export const MAX_IDEAS_PER_PERSON = 3;
export const MAX_IDEA_LENGTH = 80;
/** How many gift ideas the team wishlist board shows. */
export const BOARD_SIZE = 15;

/** The prompt people answer to make their passkey. Their answer IS the passkey, so it must be long enough. */
export const PASSKEY_PROMPT = "List down what you like about Prajwal (your ratings depend on this)";
/** People choose one passkey. It is the only secret, so it must be long enough to resist guessing. */
export const MIN_PASSKEY_LENGTH = 12;
/** How slow it is to turn a passkey into a key. Higher is safer against guessing. */
export const KEY_KDF_ROUNDS = 600_000;

/** The Microsoft Form link. Paste it between the quotes, then run npm run deploy. Empty hides the "Fill the form" links. */
export const FORM_URL = "https://forms.cloud.microsoft/r/ZGwSv1gteD";

/** The form's pre-filled link. EMAILHERE and KEYCODEHERE are swapped for the person's own values. */
export const FORM_PREFILL_URL =
  "https://forms.cloud.microsoft/Pages/ResponsePage.aspx?id=y0me7bBZ_kWzUIOM49g4DYYiAC7dUyNHolHG94iboIpUNkMwU05KTFZGSVQ2WkhPS1lITUczRVZRVS4u&rd3e8ccb05e634de7a8366cc7191b6835=EMAILHERE&r5d5ddd3af0f946189001dd605f608585=KEYCODEHERE";

/** Only work emails ending like this can make a key. Empty allows any email. */
export const EMAIL_DOMAIN = "accordion.com";
