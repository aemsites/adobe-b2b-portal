/**
 * First row: heading and opportunity summary.
 * Remaining rows: label | rich-text detail; evidence and hypotheses stay authored separately.
 */
export default function init(el) {
  const [summary, ...rows] = [...el.children];
  if (!summary?.firstElementChild) return;

  const intro = document.createElement('div');
  intro.className = 'ao-summary';
  intro.append(...summary.firstElementChild.childNodes);

  const details = document.createElement('dl');
  details.className = 'ao-details';
  rows.forEach((row) => {
    const [label, value] = row.children;
    if (!label?.textContent.trim() || !value?.textContent.trim()) return;
    const item = document.createElement('div');
    const term = document.createElement('dt');
    term.textContent = label.textContent.trim();
    const description = document.createElement('dd');
    description.append(...value.childNodes);
    item.append(term, description);
    details.append(item);
  });

  el.replaceChildren(intro);
  if (details.children.length) el.append(details);
}
