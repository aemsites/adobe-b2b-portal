/*
 * Renaming the sample accounts with the names typed in the intro, and the {{phrase}} highlight.
 *
 * Every authored or typed string is untrusted. highlight() is the only place HTML is built from
 * authored text: it escapes first, then wraps {{phrases}}, exactly as the prototype's inj() does.
 */

export function escapeHTML(s) {
  return String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
}

/** Escaped HTML with every {{phrase}} wrapped in <span class="inj">. */
export function highlight(s) {
  return escapeHTML(s).replace(/\{\{(.+?)\}\}/g, '<span class="inj">$1</span>');
}

/**
 * The same split as highlight(), as plain parts for building DOM nodes:
 * [{ text, inj: false }, { text, inj: true }, ...]. Escaping never adds or removes braces, so
 * splitting the raw string matches the prototype's escape-then-wrap result exactly.
 */
export function highlightParts(s) {
  const parts = [];
  const str = String(s);
  const re = /\{\{(.+?)\}\}/g;
  let last = 0;
  let m = re.exec(str);
  while (m) {
    if (m.index > last) parts.push({ text: str.slice(last, m.index), inj: false });
    parts.push({ text: m[1], inj: true });
    last = m.index + m[0].length;
    m = re.exec(str);
  }
  if (last < str.length) parts.push({ text: str.slice(last), inj: false });
  return parts;
}

/** Plain text with the {{ }} markers removed, for places that cannot show the highlight. */
export function stripHighlight(s) {
  return String(s).replace(/\{\{(.+?)\}\}/g, '$1');
}

function reEsc(s) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

const ACCOUNT_FIELDS = ['insight', 'talk', 'play', 'playWhy'];

/**
 * Returns a copy of data with skyline account i renamed to names[i] in its name, plan text,
 * next steps and story. Blank names keep the sample name. Inside the text the full sample name is
 * replaced first, then its first word, so "Harbourline Bank" and "Harbourline's" both follow.
 * Replacers are functions, so a "$" in a typed name is inserted literally.
 * The input is not modified.
 */
export default function renameAccounts(data, names) {
  const accounts = (data.accounts || []).map((a) => ({
    ...a,
    next: [...(a.next || [])],
  }));
  const stories = {};
  Object.keys(data.stories || {}).forEach((id) => { stories[id] = { ...data.stories[id] }; });
  (data.skyline || []).forEach((id, i) => {
    const n = String((names && names[i]) || '').trim();
    const a = accounts.find((x) => x.id === id);
    if (!n || !a) return;
    const old = a.name;
    const first = old.split(' ')[0];
    const rf = new RegExp(reEsc(old), 'g');
    const r1 = new RegExp(`\\b${reEsc(first)}\\b`, 'g');
    const fix = (s) => String(s).replace(rf, () => n).replace(r1, () => n);
    ACCOUNT_FIELDS.forEach((k) => { a[k] = fix(a[k]); });
    a.next = a.next.map(fix);
    const st = stories[id];
    if (st) Object.keys(st).forEach((k) => { st[k] = fix(st[k]); });
    a.name = n;
  });
  return { ...data, accounts, stories };
}
