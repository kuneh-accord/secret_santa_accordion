# Microsoft Form setup

## Questions

| # | Question | Type | Notes |
|---|---|---|---|
| 1 | Are you taking part in Secret Santa? | Choice | `Yes, I'm in` / `No, not this time`. Add branching: **No** goes to the end of the form. |
| 2 | Your name | Text | The name your gifter will see. |
| 3 | Your work email | Text | Must match what people type on reveal day. |
| 4 | Your team | Dropdown | List every team once. A dropdown prevents spelling variants. |
| 5 | Your key code | Text | Required. The site's **Create my key** page opens the form with this filled in (pre-filled link in `src/lib/config.ts`; the question text must match what the link was made from). It starts with `SSP-`. |
| 6 to 8 | Gift idea 1, 2, 3 | Text | Optional, free text. |

`docs/forms-quick-import.docx` has these questions for Forms' **Quick import**. Replace the placeholder teams with your real ones.

The key code is made by each person in their own browser from their email and a passkey. The passkey is their answer to "List down what you like about Prajwal (your ratings depend on this)". It is only the public half, so it can lock a match but cannot open one. The page also shows the person a private key (`SSK-...`) to keep. The organizer never sees the private key, and the key code cannot be turned back into it.

## Settings

* Only people in your organization can respond.
* Record name.
* One response per person.

## Exporting

In Forms: **Responses > Open in Excel**, save the file, upload it on the Import step.
You can import again whenever more responses arrive. People already imported keep their short code.

## What the importer does

* Ignores people who said no.
* Keeps the **latest** answer if someone submitted twice.
* Leaves out rows with a missing or invalid email, name or team, and tells you why.
* Treats team names that differ only by capital letters as one team.
* Keeps the first 3 gift ideas per person.
* Leaves out rows with no key code, a mistyped one, or one that is the same as someone else's.
* Makes a short code (for example `SS-K7QM`) for each person. Organizer screens show only this after the draw.
