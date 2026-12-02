/**
 * Closed-user-group entry matching.
 *
 * A `cug-groups` cell lists entries separated by commas. Each entry is either:
 *   - an email address (contains `@`) — matches that exact identity, or
 *   - an email domain (e.g. `adobe.com`) — matches anyone whose email is at that
 *     domain.
 * An identity is granted if ANY entry matches (OR logic), so a row can mix both:
 * `adobe.com, jane@nike.com` lets in every Adobe user plus Jane.
 */

export function normalizeCugGroup(value) {
  return typeof value === 'string' ? value.trim().toLowerCase() : '';
}

export function emailDomain(email) {
  return normalizeCugGroup(email).split('@')[1] || '';
}

/** Split a `cug-groups` cell into normalised, de-duplicated entries. */
export function parseCugEntries(cell) {
  return [...new Set(String(cell || '')
    .split(/[\n,]+/)
    .map(normalizeCugGroup)
    .filter(Boolean))];
}

/** Does `entry` grant access to `email`? */
export function matchesCugGroup(entry, email) {
  const allowed = normalizeCugGroup(entry);
  const identity = normalizeCugGroup(email);
  if (!allowed || !identity.includes('@')) return false;
  if (allowed.includes('@')) return allowed === identity;
  return emailDomain(identity) === allowed;
}

/** Does any of `entries` grant access to `email`? */
export function matchesAnyCugGroup(entries, email) {
  return Array.isArray(entries) && entries.some((entry) => matchesCugGroup(entry, email));
}

/** Domains allowed to log in at all (default: adobe.com only). */
export function loginDomains(env) {
  return new Set(parseCugEntries(env?.ALLOWED_LOGIN_DOMAINS || 'adobe.com'));
}

export function isAllowedLoginEmail(email, env) {
  const domain = emailDomain(email);
  return !!domain && loginDomains(env).has(domain);
}

/**
 * Account root for any path under `/accounts/`: `/accounts/<slug>/`, or
 * `/accounts/<letter>/<slug>/` when filed under a letter folder (`a`…`z`,
 * `0-9`). Returns '' for paths outside an account.
 */
export function accountRootFor(path) {
  const clean = String(path || '').split(/[?#]/)[0];
  const segments = clean.split('/').filter(Boolean);
  if (segments[0] !== 'accounts' || segments.length < 2) return '';
  const [, first, second] = segments;
  if (/^([a-z]|0-9)$/i.test(first)) {
    return second ? `/accounts/${first}/${second}/`.toLowerCase() : '';
  }
  return `/accounts/${first}/`.toLowerCase();
}
