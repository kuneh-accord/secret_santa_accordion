# Security notes (honest version)

This is designed for a friendly office event. It keeps the event anonymous in normal use. It is not bank-grade.

## How it works

Each person makes their own key in their own browser (the **Create my key** page). Their work email and a passkey, which is their answer to "List down what you like about Prajwal" (at least 12 characters, capitals and punctuation ignored) go through a slow function (PBKDF2, 600,000 rounds) to make a key pair (TweetNaCl box). The **public half** is the key code (`SSP-...`) they paste into the form. The **private half** (`SSK-...`) is shown once to its owner, who keeps it and enters it on reveal day. It is never stored or sent anywhere. If it is lost, the person answers the question the same way and gets it again.

The organizer locks each match to that person's key code. Every box uses a one-time lock key that is thrown away, so even the organizer cannot reopen a box. Each person also gets a short code such as `SS-K7QM` that organizer screens show instead of names after the draw.

## What is protected

* **The organizer cannot open anyone's match.** They only hold public key codes.
* **After the draw, organizer screens show codes only.** No names, no emails, nothing that says who got whom.
* **The published file holds only locked boxes.** No names, emails or pairings in readable form. Boxes are padded so their length does not hint at a name.
* **Typos in a key code are caught** by a built-in check.
* **The organizer area needs a password** (changeable). Publishing is checked on the server with the same password.

## What is NOT protected

1. **A weak answer can be guessed.** The organizer sees every public key code, so someone could try answers offline until one produces a matching code. The slow function makes each guess expensive, but a short or common answer is still risky. The page asks for at least 12 characters, and a sentence is better than a word.
2. **Nothing can be recovered.** Lost the private key and cannot repeat the answer? The person makes a new key code and the organizer uses Replace with the same name and email.
3. **The organizer's browser still holds the gift loop** (needed for delete and replace). It is never displayed, but a technical person could read the browser data or the **backup file**. Keep the backup private.
4. **The reveal date is checked in the browser.** A technical person with a key can bypass it.
5. **The published file reveals who is in the draw** to someone who guesses an email (the lookup labels are salted, but a guessed email can be tested).
6. **Anyone who gets a person's private key** (for example by shoulder surfing) can open that person's match.

## If you ever need more

Microsoft sign-in plus a small server would enforce "only this person opens this match" and the reveal date for real.
