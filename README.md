# Accordion Secret Santa

A small website that runs Secret Santa **inside each team** for Accordion India.
Nobody, including the organizer, can see who is gifting to whom. Each person opens only their own match, using a private key that only they hold.

The site is a static React app. One tiny Cloudflare Worker stores the published pairings so the organizer can publish with one click. There is no database and no sign-in service.

## How it works

1. **Everyone makes a key.** On the **Create my key** page a person enters their work email and answers one question. In their own browser this produces two codes: a **key code** (public) and a **private key** (kept by them).
2. **Everyone fills the Microsoft Form** with name, work email, team, their key code and up to 3 gift ideas.
3. **The organizer imports the Forms Excel export.** The site drops duplicates and people who said no, and gives each person a short code such as `SS-K7QM`.
4. **Small teams are merged** (fewer than 4 people). The organizer confirms every merge.
5. **One click draws** a single gift loop inside each group. From here on the organizer sees **codes only**, never names or who got whom.
6. **One click publishes.** Each match is locked to that person's key code. The organizer posts one link.
7. **On reveal day** each person enters their work email and private key, and sees their match plus their team's wishlist (15 ideas chosen automatically and fairly, no names).
8. **After the draw** the organizer can **delete** someone (the gap closes) or **replace** them (a new person takes the exact place with their own key code), by code only.

The organizer never gets anyone's private key, never reviews gift ideas, and cannot open anyone's match.

## Pages

| Address | Who | What |
|---|---|---|
| `/#/` | everyone | Start page |
| `/#/key` | participants | Create my key |
| `/#/reveal` | participants | Reveal my match (the one link the organizer posts) |
| `/#/organizer` | organizer | Password-protected console (the Organizer button in the header) |

Organizer steps: Set up, Import, Teams, Draw and share, After the draw.

## Run it on your computer

You need Node.js 20 or newer.

```bash
npm install
npm run dev        # http://localhost:5173
npm test           # unit and end-to-end logic tests
npm run typecheck  # TypeScript check
npm run build      # production files in dist/
```

Publishing needs the Cloudflare Worker, so on localhost use **Download pairings.json** (under "Not on the live site?") and put the file in `public/`. To skip the reveal date while testing, set the reveal time in Set up to a moment in the past.

### Try it with the sample data

* `samples/forms-export-sample.xlsx` (or `.csv`): a fake Forms export for 24 people, with real key codes.
* `samples/sample-private-keys.csv`: each sample person's private key, so you can try the reveal. Fake data only.

See `docs/UAT-CHECKLIST.md` for a full test run.

## Deploy

The live site runs on Cloudflare Workers. One command builds and deploys:

```bash
npx wrangler login         # once
npm run deploy
npx wrangler secret put PUBLISH_PASSWORD   # once: same value as the organizer password
```

Full steps, including how to update the app, are in `docs/HOSTING.md`. The Microsoft Form link is `FORM_URL` in `src/lib/config.ts`.

## How the privacy works

* Each person's **key pair is made in their own browser** from their work email and one answer. The organizer only gets the public key code, which can lock a match but cannot open one. The private key is shown once to its owner and is never stored or sent anywhere. A lost key can be made again by answering the same way.
* Every match is locked with a one-time key that is thrown away, so even the organizer cannot reopen a box.
* The published file holds only locked boxes and scrambled email labels. No readable names, emails or pairings.
* After the draw the organizer screens show **codes instead of names**. The organizer browser still holds the gift loop (needed for delete and replace), so someone who digs through browser data or the backup file could find the pairings. Keep backups private.
* The answer is part of what makes the key. A short or common answer could be guessed by someone who sees the public key code, so people are asked to write a real sentence.
* The reveal date is checked in the browser. The organizer area is protected by a password, and publishing is checked on the server with the same password.

This is built for a friendly office event, not bank-level security. See `docs/SECURITY-NOTES.md`.

## Project map

```
src/lib/        logic, no UI: keys, seal, pairing, teams, ideas, importer, organizer, publish
src/pages/      Landing, CreateKey, Reveal
src/organizer/  the organizer steps and password gate
src/components/ shared UI (Shell, Santa, Gift, Snow)
worker/         Cloudflare Worker: serves the site and stores the published pairings
tests/          unit and end-to-end logic tests
samples/        fake Forms export and fake private keys
docs/           form setup, hosting, UAT checklist, security notes, Quick import form
public/         fonts and _headers
wrangler.jsonc  Cloudflare configuration
```

Settings you may want to change (team minimum, wishlist size, the question, form link, key strength) are in `src/lib/config.ts`. Idea synonyms (chai = tea, and so on) are in `src/lib/ideas.ts`.

Brand fonts: put the Messina Sans files in `public/fonts/` (names in `public/fonts/README.txt`). Without them the site uses a clean system font.

## Not included on purpose

Sign-in, a database, in-app chat, budgets, exclusion rules ("never pair these two"), and adding a brand-new person after the draw (Replace covers someone leaving).

## Licence

Derived from the open-source `secretsanta` project. The MIT licence and its notice are in `LICENSE` and must stay with the code.
