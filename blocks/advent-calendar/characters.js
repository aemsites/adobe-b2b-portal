// Holiday characters for the advent calendar, drawn as small inline SVGs.
// Each character is head-and-shoulders in a 100 × 120 box so it can peek out of a door.

const svg = (body, label) => `<svg viewBox="0 0 100 120" aria-hidden="true" focusable="false" data-character="${label}">${body}</svg>`;
const eyes = (y, dx = 10, color = '#2b1a12') => `<g class="ac-eyes"><circle cx="${50 - dx}" cy="${y}" r="4" fill="${color}"/><circle cx="${50 + dx}" cy="${y}" r="4" fill="${color}"/><circle cx="${51.5 - dx}" cy="${y - 1.5}" r="1.3" fill="#fff"/><circle cx="${51.5 + dx}" cy="${y - 1.5}" r="1.3" fill="#fff"/></g>`;
const cheeks = (y, dx = 17) => `<circle cx="${50 - dx}" cy="${y}" r="5" fill="#ff7a8a" opacity=".55"/><circle cx="${50 + dx}" cy="${y}" r="5" fill="#ff7a8a" opacity=".55"/>`;

const ELF = svg(`
  <path d="M16 120q4-24 34-26 30 2 34 26z" fill="#1f8f3a"/>
  <path d="M28 98l7 9 7-9 8 9 8-9 7 9 7-9" fill="#e60000"/>
  <path d="M6 58l22-6v20z" fill="#f2b98f"/><path d="M94 58l-22-6v20z" fill="#f2b98f"/>
  <circle cx="50" cy="68" r="26" fill="#f6c9a3"/>
  <path d="M24 52Q28 8 68 8q16 0 24 12-12-4-18 4l6 28z" fill="#1f8f3a"/>
  <circle cx="91" cy="21" r="6" fill="#ffd36e"/>
  <rect x="20" y="46" width="60" height="11" rx="5.5" fill="#fff"/>
  ${eyes(68)}${cheeks(78)}
  <path d="M41 82q9 8 18 0" stroke="#7a2e1c" stroke-width="3" fill="none" stroke-linecap="round"/>`, 'elf');

const GINGERBREAD = svg(`
  <path d="M20 120q-2-28 14-32h32q16 4 14 32z" fill="#b5652e"/>
  <path d="M40 88l10 5 10-5v10l-10-5-10 5z" fill="#e60000"/>
  <circle cx="50" cy="104" r="4" fill="#fff"/><circle cx="50" cy="116" r="4" fill="#fff"/>
  <circle cx="50" cy="58" r="30" fill="#b5652e"/>
  <path d="M30 40q6-6 12 0t12 0 12 0 6 0" stroke="#fff" stroke-width="3" fill="none" stroke-linecap="round"/>
  ${eyes(58, 10, '#3a1a0a')}${cheeks(68, 19)}
  <path d="M38 70q12 12 24 0" stroke="#fff" stroke-width="3.5" fill="none" stroke-linecap="round"/>`, 'gingerbread');

const PENGUIN = svg(`
  <path d="M16 120q-2-40 34-42 36 2 34 42z" fill="#1d2330"/>
  <ellipse cx="50" cy="114" rx="22" ry="20" fill="#fff"/>
  <circle cx="50" cy="62" r="28" fill="#1d2330"/>
  <path d="M30 64q0-18 12-14 8 4 16 0 12-4 12 14 0 18-20 20-20-2-20-20z" fill="#fff"/>
  ${eyes(62, 8, '#1d2330')}${cheeks(70, 14)}
  <path d="M44 69h12l-6 8z" fill="#ff9a1f"/>
  <path d="M26 44Q40 10 74 22q12 6 14 22-8-10-16-8l2 8z" fill="#e60000"/>
  <rect x="22" y="40" width="56" height="10" rx="5" fill="#fff"/>
  <circle cx="88" cy="46" r="6" fill="#fff"/>`, 'penguin');

const SNOWMAN = svg(`
  <circle cx="50" cy="132" r="36" fill="#f4f7fb"/>
  <circle cx="50" cy="66" r="27" fill="#f4f7fb" stroke="#cfd8e6" stroke-width="2"/>
  ${eyes(60, 9, '#1d2330')}${cheeks(70, 16)}
  <path d="M50 66l22 4-22 3z" fill="#ff8a1f"/>
  <g fill="#1d2330"><circle cx="40" cy="78" r="1.8"/><circle cx="45" cy="81" r="1.8"/><circle cx="50" cy="82" r="1.8"/><circle cx="55" cy="81" r="1.8"/><circle cx="60" cy="78" r="1.8"/></g>
  <path d="M24 92q26 10 52 0v8q-26 10-52 0z" fill="#e60000"/>
  <path d="M60 98l8 20H58l-4-18z" fill="#c8102e"/>
  <rect x="36" y="14" width="28" height="26" rx="3" fill="#1d2330"/>
  <rect x="36" y="31" width="28" height="5" fill="#e60000"/>
  <rect x="28" y="38" width="44" height="6" rx="3" fill="#1d2330"/>
  <circle cx="61" cy="33.5" r="2.6" fill="#ffd36e"/>`, 'snowman');

const REINDEER = svg(`
  <path d="M34 42q-8-16-4-30M30 26q-10-2-14-10M30 18q6-4 6-12M66 42q8-16 4-30M70 26q10-2 14-10M70 18q-6-4-6-12" stroke="#d9b48a" stroke-width="4.5" fill="none" stroke-linecap="round"/>
  <ellipse cx="22" cy="54" rx="12" ry="6" fill="#7a4a2a" transform="rotate(-25 22 54)"/>
  <ellipse cx="78" cy="54" rx="12" ry="6" fill="#7a4a2a" transform="rotate(25 78 54)"/>
  <path d="M18 120q2-24 32-26 30 2 32 26z" fill="#8a5a3b"/>
  <ellipse cx="50" cy="64" rx="24" ry="27" fill="#8a5a3b"/>
  <ellipse cx="50" cy="80" rx="16" ry="12" fill="#c49a73"/>
  ${eyes(60, 10, '#1a0d08')}
  <circle class="ac-nose-glow" cx="50" cy="74" r="13" fill="#ff2a2a" opacity=".3"/>
  <circle cx="50" cy="74" r="7" fill="#ff2a2a"/><circle cx="47.5" cy="71.5" r="2" fill="#fff" opacity=".8"/>
  <path d="M44 86q6 4 12 0" stroke="#5a341e" stroke-width="2.5" fill="none" stroke-linecap="round"/>
  <path d="M26 101q24 10 48 0" stroke="#e60000" stroke-width="6" fill="none"/>
  <circle cx="50" cy="108" r="5" fill="#ffd36e"/>`, 'reindeer');

export const CHARACTERS = [ELF, GINGERBREAD, PENGUIN, SNOWMAN, REINDEER];

// Rudolph pulling Santa's sleigh, flying left to right.
export const SLEIGH = `<svg viewBox="0 0 270 90" aria-hidden="true" focusable="false">
  <path d="M226 46Q180 30 112 46" stroke="#ffd36e" stroke-width="1.5" fill="none"/>
  <path d="M44 40q-4-20 12-22 10 4 6 24z" fill="#7a4a2a"/>
  <rect x="50" y="14" width="14" height="12" rx="2" fill="#ffd36e"/><path d="M57 14v12M50 20h14" stroke="#e60000" stroke-width="2.5"/>
  <circle cx="78" cy="42" r="15" fill="#e60000"/>
  <circle cx="84" cy="22" r="9" fill="#f6c9a3"/>
  <path d="M75 24q9 16 18 0-3 6-9 7-6-1-9-7z" fill="#fff"/>
  <path d="M75 18q7-14 21-8l-3 8z" fill="#e60000"/>
  <rect x="74" y="15.5" width="20" height="5" rx="2.5" fill="#fff"/><circle cx="97" cy="10" r="3" fill="#fff"/>
  <path d="M34 40h84q4 20-18 24H50q-14-2-16-24z" fill="#c8102e"/>
  <path d="M38 45h76" stroke="#ffd36e" stroke-width="2"/>
  <path d="M56 64v8M96 64v8M40 72h72q14 0 12-10" stroke="#ffd36e" stroke-width="3" fill="none" stroke-linecap="round"/>
  <g class="ac-legs-back"><path d="M180 56l-16 6M184 58l-14 12" stroke="#6e4429" stroke-width="4" stroke-linecap="round"/></g>
  <path d="M171 46l-7-4 3 7z" fill="#e9d6c0"/>
  <ellipse cx="200" cy="50" rx="30" ry="13" fill="#8a5a3b"/>
  <g class="ac-legs-front"><path d="M222 56l16 8M218 58l14 12" stroke="#6e4429" stroke-width="4" stroke-linecap="round"/></g>
  <path d="M222 44l14-18 10 4-14 20z" fill="#8a5a3b"/>
  <path d="M214 40q4 12-2 24" stroke="#e60000" stroke-width="3" fill="none"/><circle cx="213" cy="52" r="3" fill="#ffd36e"/>
  <path d="M238 18q-4-12-12-14M233 10q-5 0-7 4M243 17q3-11 9-15M247 9q5 0 7 3" stroke="#d9b48a" stroke-width="2.4" fill="none" stroke-linecap="round"/>
  <ellipse cx="244" cy="26" rx="11" ry="7" fill="#8a5a3b"/>
  <path d="M236 21l-8-4 6 7z" fill="#6e4429"/>
  <ellipse cx="252" cy="29" rx="6" ry="4.5" fill="#9c6a48"/>
  <circle cx="244" cy="23.5" r="1.6" fill="#1a0d08"/>
  <circle class="ac-nose-glow" cx="258" cy="28" r="9" fill="#ff2a2a" opacity=".35"/>
  <circle cx="258" cy="28" r="4" fill="#ff2a2a"/>
</svg>`;
