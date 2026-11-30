const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1).toLowerCase();

/**
 * First name from an email like "jane.doe@adobe.com" → "Jane". A local part without a
 * separator ("buergi@adobe.com") is usually a last name or id, so it yields ''.
 */
export function firstNameFromEmail(email) {
  const parts = (email || '').split('@')[0].split(/[._-]+/);
  if (parts.length < 2 || !parts[0] || /\d/.test(parts[0])) return '';
  return cap(parts[0]);
}

/**
 * First name of the /auth/me user: `firstName` (IMS given_name), else the first word of
 * `name` unless it's just the email, else derived from a first.last email. '' if unknown.
 */
export default function firstNameOf(me) {
  if (!me) return '';
  const given = (me.firstName || '').trim();
  if (given) return given;
  const name = (me.name || '').trim();
  if (name && !name.includes('@')) return name.split(/\s+/)[0];
  return firstNameFromEmail(me.email);
}
