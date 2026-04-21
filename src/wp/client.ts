import type { Config } from "../config.js";

export interface WpFetchOptions extends RequestInit {
  query?: Record<string, string | number | undefined>;
}

/**
 * Authenticated fetch against the WordPress REST API using an Application Password.
 * Strips spaces from the password (WP shows them grouped, but they aren't part of the secret).
 */
export async function wpFetch<T>(
  cfg: Config,
  pathname: string,
  opts: WpFetchOptions = {},
): Promise<T> {
  const url = new URL(`/wp-json${pathname}`, cfg.WP_BASE_URL);
  if (opts.query) {
    for (const [k, v] of Object.entries(opts.query)) {
      if (v !== undefined) url.searchParams.set(k, String(v));
    }
  }

  const password = cfg.WP_APP_PASSWORD.replace(/\s+/g, "");
  const authToken = Buffer.from(`${cfg.WP_USER}:${password}`).toString("base64");

  const headers = new Headers(opts.headers);
  headers.set("Authorization", `Basic ${authToken}`);
  if (opts.body && !headers.has("Content-Type") && !(opts.body instanceof FormData)) {
    headers.set("Content-Type", "application/json");
  }

  const res = await fetch(url, { ...opts, headers });
  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(`WP ${res.status} ${res.statusText} on ${pathname}: ${text.slice(0, 500)}`);
  }
  return (await res.json()) as T;
}
