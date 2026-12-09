# UAT checklist

Use the sample files. Use `npm run dev` and open `http://localhost:5173`. Use the Organizer button to reach the organizer area.
Each tester makes their own key on the **Create my key** page and pastes the code into the sample's "Your key code" column (the sample file already has fake codes, so for the reveal test replace a few with real ones).

## A. Participant site and organizer sign-in
- [ ] `http://localhost:5173/` shows the participant start page. The header has **Create my key**, **Fill the form**, **Reveal my match** and an **Organizer** button.
- [ ] The Organizer button opens **Organizer sign-in**. A wrong password is refused. The default password works. **Change password** works, and **Sign out** locks again.

## B. Organizer: set up and import
- [ ] `/#/organizer` > Set up: enter an event name, a reveal time **in the past** (for testing) and an exchange date.
- [ ] Import `samples/forms-export-sample.xlsx`. The columns are matched automatically.
- [ ] Facts show: 24 will take part, 1 said no, 1 submitted twice, 1 left out.
- [ ] "Things to look at" explains the invalid email (Lakshmi Pai).
- [ ] Import. Roster shows 24 people, each with a code. **Remove** one person, confirm, they disappear. Restore them with **Allow again** under "removed", then re-import.
- [ ] Also try `samples/forms-export-sample.csv`. Same result.

## C. Teams
- [ ] Design (3) and QA (2) are combined. Support (1) joins a group. All groups show **Ready** (4 or more).
- [ ] Change a team's "Drawn together with" selection. The groups table updates and confirmation resets.
- [ ] Make one group smaller than 4. **Confirm** is disabled and a message explains why.
- [ ] **Reset to the suggestion**, then **Confirm these groups**.

## E. Draw and publish
- [ ] **Run the draw**. The page lists groups and "one loop", and does **not** show who got whom.
- [ ] Press **Publish now**. Open `/api/pairings`: a long line of text. Download a backup.
- [ ] After the draw, no organizer screen shows names or emails.
- [ ] The published text has no readable names or emails.

## F. Reveal
- [ ] `/#/reveal`: sign in as a tester with their email and private key. The gift unwraps, the match is from **Platform**, and the wishlist has at most 15 ideas with no names.
- [ ] Use one person's email with another person's private key. Refused with a clear message.
- [ ] Use an email that is not in the draw. Refused with a clear message.
- [ ] Mistype the private key. The message says it does not look right.
- [ ] `/#/key`: make a key code. Mistype one character of the pasted code in the form file and import. That row is left out with a clear reason.
- [ ] Open a few people's reveals and confirm every match is in their own group, and nobody gets themselves.
- [ ] Set the reveal time in the future, publish again. The reveal page shows a countdown instead.

## G. After the draw
- [ ] **After the draw** lists people by code and group only. **Delete** someone by code. Publish again. They can no longer open anything. Everyone else still can, and only their giver has a new match.
- [ ] **Replace** someone: press Replace on a code, enter a name, work email and the new person's key code. Publish again. The new person opens the old place, and the old key opens nothing.
- [ ] Try an email already in the draw. A clear error appears.
- [ ] **Download backup**, clear the browser data, **Restore from backup**. Everything is back.

## H. Look and feel
- [ ] Check on a phone-sized window. Nothing overflows.
- [ ] Tab through the pages with the keyboard. Focus is always visible.
- [ ] Fonts: with the Messina files in `public/fonts/`, the site uses them.
