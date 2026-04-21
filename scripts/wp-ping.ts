/**
 * One-off connectivity check: verify WP_USER + WP_APP_PASSWORD can authenticate
 * against the WordPress REST API and read back the user's profile.
 *
 * Run with: npx tsx scripts/wp-ping.ts
 */
import "dotenv/config";
import { z } from "zod";

const Env = z.object({
  WP_BASE_URL: z.string().url(),
  WP_USER: z.string().min(1),
  WP_APP_PASSWORD: z.string().min(1),
});

const env = Env.parse(process.env);
const password = env.WP_APP_PASSWORD.replace(/\s+/g, "");
const auth = "Basic " + Buffer.from(`${env.WP_USER}:${password}`).toString("base64");

const url = new URL("/wp-json/wp/v2/users/me?context=edit", env.WP_BASE_URL);

console.log(`→ GET ${url}`);
console.log(`  user: ${env.WP_USER}`);
console.log(`  pwd : ${password.length} chars (whitespace stripped)`);

const res = await fetch(url, { headers: { Authorization: auth, Accept: "application/json" } });

console.log(`← ${res.status} ${res.statusText}`);
const body = await res.text();

if (!res.ok) {
  console.error("✗ auth failed");
  console.error(body.slice(0, 1000));
  process.exit(1);
}

const me = JSON.parse(body) as {
  id: number;
  name: string;
  slug: string;
  email?: string;
  roles?: string[];
  capabilities?: Record<string, boolean>;
};

console.log("✓ authenticated");
console.log(`  id        : ${me.id}`);
console.log(`  name      : ${me.name}`);
console.log(`  slug      : ${me.slug}`);
if (me.email) console.log(`  email     : ${me.email}`);
if (me.roles) console.log(`  roles     : ${me.roles.join(", ")}`);
const canPublish = me.capabilities?.["publish_posts"] === true;
const canEdit = me.capabilities?.["edit_posts"] === true;
const canUpload = me.capabilities?.["upload_files"] === true;
console.log(`  edit_posts   : ${canEdit ? "yes" : "NO — required"}`);
console.log(`  publish_posts: ${canPublish ? "yes" : "no (drafts only — fine for our workflow)"}`);
console.log(`  upload_files : ${canUpload ? "yes" : "NO — required for featured images"}`);
