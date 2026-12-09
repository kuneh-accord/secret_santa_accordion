// Cloudflare Worker that serves the site (dist/) and stores the published pairings.
// It lives outside dist/ so it is never served as a public file. Deploy with: npm run deploy
//
// GET  /api/pairings  -> the published pairings file (locked boxes only), or 404
// PUT  /api/pairings  -> save it; needs the header "x-publish-password" to equal the PUBLISH_PASSWORD secret
//
// It needs: KV binding PAIRINGS (see wrangler.jsonc) and the secret PUBLISH_PASSWORD.
const KEY = "pairings";
const FORMAT_ID = "accordion-secret-santa/v3"; // must equal FORMAT_ID in src/lib/config.ts (a test checks this)
const MAX_BYTES = 2 * 1024 * 1024;
const JSON_HEADERS = { "content-type": "application/json", "cache-control": "no-store" };

function reply(status, body) {
  return new Response(JSON.stringify(body), { status, headers: JSON_HEADERS });
}

async function sameText(a, b) {
  const enc = new TextEncoder();
  const [x, y] = await Promise.all([
    crypto.subtle.digest("SHA-256", enc.encode(a)),
    crypto.subtle.digest("SHA-256", enc.encode(b)),
  ]);
  const xa = new Uint8Array(x);
  const ya = new Uint8Array(y);
  let diff = 0;
  for (let i = 0; i < xa.length; i++) diff |= xa[i] ^ ya[i];
  return diff === 0;
}

async function handle(request, env) {
  if (!env.PAIRINGS) return reply(500, { error: "The PAIRINGS storage is not connected in Cloudflare yet." });

  if (request.method === "GET") {
    const value = await env.PAIRINGS.get(KEY);
    return value === null
      ? reply(404, { error: "Not published yet." })
      : new Response(value, { status: 200, headers: JSON_HEADERS });
  }

  if (request.method === "PUT") {
    if (!env.PUBLISH_PASSWORD) return reply(500, { error: "PUBLISH_PASSWORD is not set in Cloudflare yet." });
    const given = request.headers.get("x-publish-password") || "";
    if (!(await sameText(given, env.PUBLISH_PASSWORD))) return reply(401, { error: "The publish password is not correct." });
    const text = await request.text();
    if (text.length > MAX_BYTES) return reply(413, { error: "That file is too large." });
    let json;
    try {
      json = JSON.parse(text);
    } catch {
      return reply(400, { error: "That is not a valid pairings file." });
    }
    if (!json || json.format !== FORMAT_ID || typeof json.salt !== "string" || !json.entries || !json.event) {
      return reply(400, { error: "That is not a valid pairings file." });
    }
    await env.PAIRINGS.put(KEY, text);
    return reply(200, { ok: true });
  }

  return reply(405, { error: "Method not allowed." });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === "/api/pairings") {
      try {
        return await handle(request, env);
      } catch {
        return reply(500, { error: "Something went wrong on the server." });
      }
    }
    return env.ASSETS.fetch(request);
  },
};

