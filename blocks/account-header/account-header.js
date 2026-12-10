/**
 * First row: optional logo cell | account heading and description.
 * Remaining rows: field label | value (rich text or links).
 */
export default function init(el) {
  const [identity, ...rows] = [...el.children];
  if (!identity) return;

  const cells = [...identity.children];
  const content = cells.at(-1);
  if (!content) return;

  const heading = document.createElement('div');
  heading.className = 'ah-identity';
  const logo = cells.length > 1 ? cells[0].querySelector('picture, img') : null;
  if (logo) {
    const mark = document.createElement('div');
    mark.className = 'ah-logo';
    mark.append(logo);
    heading.append(mark);
  }

  const copy = document.createElement('div');
  copy.className = 'ah-copy';
  const eyebrow = document.createElement('p');
  eyebrow.className = 'ah-eyebrow';
  eyebrow.textContent = 'Internal account briefing';
  copy.append(eyebrow, ...content.childNodes);
  heading.append(copy);

  const details = document.createElement('dl');
  details.className = 'ah-details';
  rows.forEach((row) => {
    const [label, value] = row.children;
    if (!label?.textContent.trim() || !value?.textContent.trim()) return;
    const field = document.createElement('div');
    const term = document.createElement('dt');
    term.textContent = label.textContent.trim();
    const description = document.createElement('dd');
    description.append(...value.childNodes);
    field.append(term, description);
    details.append(field);
  });

  el.replaceChildren(heading);
  if (details.children.length) el.append(details);
}
