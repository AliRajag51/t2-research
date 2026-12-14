/* Guards for URLs that arrive from WordPress or from query strings.
   Ported unchanged in behaviour from the reference storefront (pure module:
   no server-only, next/* or path-alias imports, so it is testable under node). */

function parsePair(value: string, baseUrl: string) {
  try {
    return { url: new URL(value), base: new URL(baseUrl) };
  } catch {
    return null;
  }
}

/* A host that cannot be on the public internet: the loopback name or a bare
   single-label name such as a Docker service. Plain HTTP is tolerated only
   there, so the production rule stays HTTPS-only. */
export function internalHost(hostname: string) {
  return hostname === "localhost" || !hostname.includes(".");
}

/**
 * A URL on the configured store that is safe to navigate a browser to:
 * same host, HTTPS (or plain HTTP to an internal host), no embedded credentials.
 */
export function wordPressStoreUrl(value: string | undefined | null, baseUrl: string | undefined) {
  if (!value || !baseUrl) return undefined;
  const parsed = parsePair(value, baseUrl);
  if (!parsed) return undefined;
  const { url, base } = parsed;
  const secure =
    url.protocol === "https:" ||
    (url.protocol === "http:" && base.protocol === "http:" && internalHost(url.hostname));
  return secure && url.host === base.host && !url.username && !url.password ? url.href : undefined;
}

/** An attachment URL inside the store's uploads directory, or an empty string. */
export function wordPressUploadUrl(value: string | undefined | null, baseUrl: string | undefined) {
  if (!value || !baseUrl) return "";
  const parsed = parsePair(value, baseUrl);
  if (!parsed) return "";
  const { url, base } = parsed;
  return url.host === base.host && url.pathname.startsWith("/wp-content/uploads/") ? url.href : "";
}

/**
 * A relative path on this storefront, or the fallback. Rejects protocol-relative
 * `//host`, backslash variants and absolute URLs (open-redirect protection).
 */
export function safeStorefrontPath(value: string | string[] | null | undefined, fallback: string) {
  const path = Array.isArray(value) ? value[0] : value;
  return path && /^\/(?!\/)[\w\-/?=&.%]*$/.test(path) ? path : fallback;
}
