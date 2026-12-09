# Hosting and sharing

The site is plain static files, so any static host works. It is built to run from any address or folder.

> **Browsers only allow the cryptography this site uses on `https://` pages and on `localhost`.**
> A plain `http://192.168.x.x` address will not work. Use localhost on your own machine, or a host that gives you https (all the ones below do).

## 1. Test on your own machine (UAT)

```bash
npm install
npm run dev
```

Open `http://localhost:5173/` and click the gear for the organizer area (default password in the hand-over note; change it on first sign-in). After you draw, download `pairings.json` and put it in the project's `public/` folder. Open `http://localhost:5173/#/reveal` to try the reveal.
To test without waiting for the reveal date, set the reveal time in Set up to a moment in the past.

You can also test the reveal without publishing: on the reveal page choose **Testing this yourself?** and load the downloaded file.

## 2. Build

```bash
npm run build
```

This creates the `dist/` folder: the whole website.

## 3. Put it online (free options)

**Netlify (drag and drop)**
1. Sign in at netlify.com, open **Sites**, and drag the `dist` folder onto the page.
2. Netlify gives you an https address. You can rename it in Site settings.
3. To publish or update the draw: copy the new `pairings.json` into `dist/` and drag the `dist` folder onto **Deploys** again.

**Cloudflare Pages (direct upload)**
1. Workers & Pages > Create > Pages > Upload assets.
2. Upload the `dist` folder. To update, create a new deployment with the updated `dist` folder.

**GitHub Pages**
Possible, but the repository must be public on the free plan. Remove `public/pairings.json` from `.gitignore` if you want to commit it. Locked boxes are safe to publish, but your team list is not in the file, so a public repo is mostly a branding concern.

**Azure Static Web Apps (if Accordion IT gives you a subscription)**
The Free plan works (`swa deploy ./dist`). Restricting access to Accordion accounts needs the Standard plan. Do not host a company event on a personal student subscription without checking its terms.

`public/_headers` tells Netlify and Cloudflare never to cache `pairings.json`, so people always get the latest file.

## 4. Share it

1. Organizer > Set up: copy the invitation message, add the form link, post it in Teams.
2. Organizer > Draw and share: copy the **announcement message** (it has the reveal link and date). Post it once in Teams.

The same address serves everything: `/#/reveal` and `/#/organizer`.

## 5. After every delete or replace

Download the new `pairings.json` from **Draw and share** and publish it again (step 3). The organizer page reminds you with a yellow banner until you do.
Also download a fresh backup.

## Publishing the pairings from the organizer page (no file handling)

The site runs as a Cloudflare Worker (`worker/index.js`, configured in `wrangler.jsonc`). It serves `dist` and stores the locked pairings in Cloudflare KV. Prajwal presses **Publish now** in the organizer area. Nothing goes in the codebase.

One-time setup, in the project folder:

1. `npx wrangler login` (opens a browser to sign in to Cloudflare).
2. `npm run deploy` (builds, then deploys; the KV storage `PAIRINGS` is created automatically).
3. `npx wrangler secret put PUBLISH_PASSWORD` and type the organizer sign-in password (default `Keyboard@23018`).

## Updating the app on Cloudflare

Run `npm run deploy` in the project folder. Published pairings and the secret are kept. Then press Ctrl+F5 on the live address.

If the organizer password is changed in the app, run `npx wrangler secret put PUBLISH_PASSWORD` again with the new value.

Note: dragging `dist` into the dashboard only uploads static files and skips the server code, so Publish would not work. Use `npm run deploy`.