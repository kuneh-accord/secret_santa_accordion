# Accordion Secret Santa

A small, fully static website that runs Secret Santa **inside each team**. No server, no database, no login.
Built for Accordion India. Pairings stay hidden from everyone, including the organizer, as long as the website is used normally.

## What it does

1. People fill in a **Microsoft Form** (name, work email, team, up to 3 gift ideas).
2. The **organizer** uploads the Forms Excel export. The site removes duplicates and people who said no, and gives everyone a short **code**. Each person first made their own **key code** on the site (one question) and pasted it in the form.
3. Teams with fewer than 4 people are **merged** (the organizer confirms every merge).
4. One click **draws** a single gift loop inside each group. From here on the organizer screens show **codes only**, never names or who got whom.
5. The organizer presses **Publish now** (locked boxes only, nothing to upload by hand) and posts **one link**.
6. On reveal day each person enters their **work email and private key** and sees their match and their **team wishlist** (the 10 most popular ideas, no names).
7. After the draw the organizer can **delete** someone (the gap closes) or **replace** them (a new person takes the exact place with their own key code), by code.

## Run it

You need Node.js 20 or newer.

```bash
npm install
npm run dev        # http://localhost:5173
npm test           # unit tests
npm run build      # production files in dist/
```

Open `http://localhost:5173/` for the participant site. The small gear in the header opens the organizer area, which asks for a password.

Try it with the sample data: `samples/forms-export-sample.xlsx` is a fake Forms export for 24 people, and
Each person makes their own key on the Create my key page. See `docs/UAT-CHECKLIST.md`.

Brand fonts: copy the four Messina Sans files into `public/fonts/` (names in `public/fonts/README.txt`). Without them the site uses a clean system font.

## Pages (all under one address, using `#` routes)

| Address | Who | What |
|---|---|---|
| `/#/` | everyone | Start page |
| `/#/reveal` | participants | Open your match (the one link the organizer posts) |
| `/#/organizer` | organizer | The password-protected console (gear icon in the header) |

## How the privacy works (plain version)

* Each person makes their **own key pair** in their browser from their email and one answer. The organizer only ever gets the public **key code**, which can lock a match but cannot open it. The private key is shown once to its owner and never stored or sent anywhere.
* The organizer's screens never show who got whom, and show **codes instead of names** after the draw. The organizer cannot open anyone's match. But the organizer's browser still holds the gift loop, so someone who digs through browser data could find the pairings.
* `pairings.json` holds only locked boxes plus scrambled email labels. Opening a box needs the private key, which only comes from the person's own private key, which cannot be worked out from the public key code.
* The reveal date is checked in the browser. The backup file contains the gift loop, so keep it private.

This is built for a friendly office event, not for bank-level security. See `docs/SECURITY-NOTES.md`.

## Project map

```
src/lib/        all the logic, no UI: keys, seal, pairing, teams, ideas, importer, organizer, publish
src/pages/      Landing, Reveal
src/organizer/  the six organizer steps
src/styles.css  brand styles (Accordion palette, no shadows or rounded corners)
tests/          unit + end-to-end logic tests
samples/        fake Forms export and test credentials
docs/           form setup, hosting, UAT checklist, security notes
public/         fonts, _headers, and (after a draw) pairings.json
```

Tunable settings (team minimum, wishlist size, questions, key strength) are in `src/lib/config.ts`.
Idea synonyms (chai = tea, etc.) are in `src/lib/ideas.ts`.

## Not included on purpose

Logins, a server, in-app chat, budgets, exclusion rules ("never pair these two"), and adding a brand-new person after the draw (replace covers someone leaving).

## Licence

Derived from the open-source `secretsanta` project. The MIT licence and its notice are in `LICENSE` and must stay with the code.
