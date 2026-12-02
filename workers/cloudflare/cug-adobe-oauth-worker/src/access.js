/**
 * Who may see what.
 *
 *   - Only identities at an allowed login domain (`ALLOWED_LOGIN_DOMAINS`,
 *     default `adobe.com`) are let in at all.
 *   - Admins come from the `/admins` row of the `closed-user-groups` sheet, plus
 *     the `ADMIN_EMAILS` var as a bootstrap. Admins can open and share every
 *     account.
 *   - An account (`/accounts/<slug>/`) is open to the emails and domains in its
 *     sheet row (see cug-group.js), to admins, and — for a few minutes after a
 *     share — to recipients recorded in KV while the sheet propagates.
 */

import {
  isAllowedLoginEmail, matchesAnyCugGroup, normalizeCugGroup, parseCugEntries,
} from './cug-group.js';
import { cugSheetAdmins } from './cugsheet.js';

// A share is written to the sheet at once, but other isolates only re-read it
// after their cache TTL (5 min) plus the edge cache (5 min). Record the grant in
// KV for that window so the recipient is not bounced with a 403 meanwhile.
export const RECENT_GRANT_TTL = 15 * 60;

const grantKey = (root, email) => `grant:${root}:${normalizeCugGroup(email)}`;

export async function isAdmin(email, env) {
  if (!isAllowedLoginEmail(email, env)) return false;
  if (matchesAnyCugGroup(parseCugEntries(env.ADMIN_EMAILS), email)) return true;
  return matchesAnyCugGroup(await cugSheetAdmins(env), email);
}

export async function recordRecentGrant(root, email, env) {
  if (!env.SESSIONS || !root) return;
  await env.SESSIONS.put(grantKey(root, email), '1', { expirationTtl: RECENT_GRANT_TTL });
}

export async function clearRecentGrant(root, email, env) {
  if (!env.SESSIONS || !root) return;
  await env.SESSIONS.delete(grantKey(root, email));
}

export async function hasRecentGrant(root, email, env) {
  if (!env.SESSIONS || !root || !email) return false;
  return (await env.SESSIONS.get(grantKey(root, email))) !== null;
}

/**
 * Can `email` open the account whose sheet row lists `groups`? `root` is the
 * account root (for the post-share KV fast path).
 */
export async function canAccessAccount(email, groups, root, env) {
  if (!isAllowedLoginEmail(email, env)) return false;
  if (matchesAnyCugGroup(groups, email)) return true;
  if (await isAdmin(email, env)) return true;
  return hasRecentGrant(root, email, env);
}
