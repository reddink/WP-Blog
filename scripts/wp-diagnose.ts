/**
 * Diagnose a WP REST 401:
 *   1. Is the REST API even reachable?
 *   2. Does it advertise Application Passwords as an auth method?
 *   3. Does the server forward the Authorization header at all?
 *      (Apache/LiteSpeed often strip it without an .htaccess rule.)
 *   4. What does the 401 response look like in detail?
 *
 * Run with: npx tsx scripts/wp-diagnose.ts
 */
import "dotenv/config";

const base = process.env["WP_BASE_URL"]!;
const user = process.env["WP_USER"]!;
const pwd = (process.env["WP_APP_PASSWORD"] ?? "").replace(/\s+/g, "");
const auth = "Basic " + Buffer.from(`${user}:${pwd}`).toString("base64");

function header(label: string) {
  console.log("\n" + "═".repeat(60));
  console.log(label);
  console.log("═".repeat(60));
}

async function probe(label: string, url: string, init: RequestInit = {}) {
  console.log(`\n→ ${label}`);
  console.log(`  ${init.method ?? "GET"} ${url}`);
  if (init.headers) {
    const h = new Headers(init.headers);
    h.forEach((v, k) => {
      const display = k.toLowerCase() === "authorization" ? v.replace(/(Basic\s+).+/, "$1<redacted>") : v;
      console.log(`  ${k}: ${display}`);
    });
  }
  const res = await fetch(url, init);
  console.log(`← ${res.status} ${res.statusText}`);
  const interesting = ["www-authenticate", "x-powered-by", "server", "x-wp-allow-auth"];
  for (const k of interesting) {
    const v = res.headers.get(k);
    if (v) console.log(`  ${k}: ${v}`);
  }
  const text = await res.text();
  return { res, text };
}

// 1. Is REST reachable at all? (anonymous)
header("1. REST root reachable + auth methods advertised");
const root = await probe("REST root", new URL("/wp-json/", base).toString());
try {
  const j = JSON.parse(root.text) as { authentication?: Record<string, unknown>; namespaces?: string[] };
  console.log(`  authentication keys: ${Object.keys(j.authentication ?? {}).join(", ") || "(none)"}`);
  console.log(`  namespaces: ${(j.namespaces ?? []).slice(0, 5).join(", ")}...`);
} catch {
  console.log(`  (response not JSON, first 200 chars): ${root.text.slice(0, 200)}`);
}

// 2. Anonymous /users/me — confirms route exists; should 401 with rest_not_logged_in
header("2. Anonymous /users/me (control)");
await probe("anon", new URL("/wp-json/wp/v2/users/me", base).toString());

// 3. Authed /users/me
header("3. Authed /users/me with Application Password");
const authed = await probe("authed", new URL("/wp-json/wp/v2/users/me?context=edit", base).toString(), {
  headers: { Authorization: auth, Accept: "application/json" },
});
console.log(`  body (first 400 chars): ${authed.text.slice(0, 400)}`);

// 4. Header-forwarding probe: send a deliberately bogus Basic auth.
//    If Authorization is being stripped by the server, both bogus and real produce identical 401s
//    with `rest_not_logged_in`. If forwarded, bogus should return `incorrect_password`
//    or `invalid_username`.
header("4. Bogus auth probe — does the Authorization header reach WP?");
const bogus = "Basic " + Buffer.from(`${user}:totally-wrong-password-xyz`).toString("base64");
const probe2 = await probe("bogus", new URL("/wp-json/wp/v2/users/me?context=edit", base).toString(), {
  headers: { Authorization: bogus, Accept: "application/json" },
});
console.log(`  body (first 400 chars): ${probe2.text.slice(0, 400)}`);

console.log("\n" + "─".repeat(60));
console.log("Interpretation:");
console.log("  • If step 4 returns `incorrect_password` → header IS forwarded;");
console.log("    the real password in step 3 is wrong or app passwords are disabled for this user.");
console.log("  • If step 4 returns `rest_not_logged_in` (same as anonymous) → server is");
console.log("    STRIPPING the Authorization header. Add to .htaccess:");
console.log("      SetEnvIf Authorization \"(.*)\" HTTP_AUTHORIZATION=$1");
console.log("    or for nginx, ensure the fastcgi_param HTTP_AUTHORIZATION is passed.");
