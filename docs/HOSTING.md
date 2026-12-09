# Hosting and sharing

The site runs as a **Cloudflare Worker**. It serves the built website (`dist/`) and stores the published pairings in Cloudflare KV, so the organizer can publish with one click instead of uploading a file.

> Browsers only allow the cryptography this site uses on `https://` pages and on `localhost`. A plain `http://192.168.x.x` address will not work.

## 1. Test on your own machine

```bash
npm install
npm run dev
```

Open `http://localhost:5173/`. Use the Organizer button in the header (default password in the hand-over note; change it on first sign-in).

The Worker is not running on localhost, so Publish now is not available there. After the draw, open **Not on the live site? Download the file instead**, download `pairings.json` and put it in the project's `public/` folder. Then open `http://localhost:5173/#/reveal`.

To test without waiting for the reveal date, set the reveal time in Set up to a moment in the past. `samples/sample-private-keys.csv` has the private keys for the 24 sample people.

## 2. Deploy to Cloudflare

One-time setup, in the project folder:

1. `npx wrangler login` (opens a browser to sign in to Cloudflare).
2. `npm run deploy` (builds, then deploys; the KV storage `PAIRINGS` is created automatically).
3. `npx wrangler secret put PUBLISH_PASSWORD` and enter the same value as the organizer sign-in password.

The site address is `https://secret-santa.<your-account-subdomain>.workers.dev`. The account subdomain can be changed in the Cloudflare dashboard under Workers & Pages (it applies to every Worker on the account). A custom domain can be attached to the Worker in `wrangler.jsonc`.

## 3. Updating the app

Run `npm run deploy` in the project folder, then press Ctrl+F5 on the live address. Published pairings and the `PUBLISH_PASSWORD` secret are kept.

If the organizer password is changed in the app, run `npx wrangler secret put PUBLISH_PASSWORD` again with the new value.

Dragging `dist` into the Cloudflare dashboard only uploads static files and skips the server code, so Publish would not work. Always use `npm run deploy`.

## 4. Publishing the pairings

In **Draw and share**, press **Publish now**. Prajwal's sign-in password is sent to the Worker, which checks it against `PUBLISH_PASSWORD` and stores the file. Nothing goes in the codebase. Press it again after any delete or replace.

The file holds only locked boxes. To check it, open `your-site-address/api/pairings`: you should see a long line of text, or `{"error":"Not published yet."}` before the first publish.

## 5. Clearing test data

* **Published pairings:** `npx wrangler kv key delete pairings --binding PAIRINGS --remote`
* **Organizer data in a browser:** open the browser's dev tools, go to Application, then Local storage, select the site address and clear it. A private window starts clean.
* Delete any downloaded backups or pairings files from your computer.

## 6. Sharing

After publishing, copy the announcement from **Draw and share** and post it once in Teams. It contains the reveal link: `your-site-address/#/reveal`.

The Microsoft Form link people see on the site is `FORM_URL` in `src/lib/config.ts`.
