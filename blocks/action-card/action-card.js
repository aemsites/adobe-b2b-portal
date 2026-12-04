/**
 * Action card: a whole-card link with an icon tile, title, description and an action label.
 *
 * Authored content model, one row per card:
 *   [icon name] | Title (heading, bold or first paragraph)
 *               | Description paragraph(s)
 *               | [Action label](url)
 * The optional icon cell names a line icon (default "chart-column").
 */
import lineIcon from '../../scripts/utils/line-icons.js';

function isExternal(href) {
  return new URL(href, window.location.href).origin !== window.location.origin;
}

function buildCard(row) {
  const cells = [...row.children];
  const content = cells.at(-1);
  const iconName = cells.length > 1 ? cells[0].textContent.trim() : '';
  const link = content?.querySelector('a[href]');
  if (!link) return null;

  const titleEl = content.querySelector('h1, h2, h3, h4, h5, h6, strong')
    || content.querySelector('p');
  const title = titleEl?.textContent.trim() || link.textContent.trim();
  const actionLabel = link.textContent.trim();
  const description = [...content.querySelectorAll('p')]
    .filter((p) => !p.contains(link) && !p.contains(titleEl) && p !== titleEl)
    .map((p) => p.textContent.trim())
    .filter(Boolean)
    .join(' ');

  const card = document.createElement('a');
  card.className = 'ac-card';
  card.href = link.href;
  if (isExternal(link.href)) {
    card.target = '_blank';
    card.rel = 'noopener';
  }

  const tile = document.createElement('span');
  tile.className = 'ac-icon';
  tile.append(lineIcon(iconName || 'chart-column'));

  const copy = document.createElement('span');
  copy.className = 'ac-copy';
  const strong = document.createElement('strong');
  strong.textContent = title;
  copy.append(strong);
  if (description) {
    const small = document.createElement('small');
    small.textContent = description;
    copy.append(small);
  }

  const action = document.createElement('span');
  action.className = 'ac-action';
  const label = document.createElement('span');
  label.className = 'ac-action-label';
  label.textContent = actionLabel === title ? '' : actionLabel;
  action.append(label, lineIcon(isExternal(link.href) ? 'arrow-up-right' : 'chevron-right'));

  card.append(tile, copy, action);
  return card;
}

export default function init(el) {
  const cards = [...el.querySelectorAll(':scope > div')].map(buildCard).filter(Boolean);
  el.replaceChildren(...cards);
}
