/**
 * Link cards: a responsive grid of clickable cards.
 *
 * Authored content model, one row per card:
 *   Cell 1 (optional): short tag, e.g. "Sales play" or "Tool"
 *   Cell 2: title (<h3>/<strong>, or the link text), description <p>, link
 *
 * The first link in the card becomes the card's target; the whole card is
 * clickable, but only the title is a real link so screen readers hear it once.
 */
export default function init(el) {
  const list = document.createElement('ul');
  list.className = 'lc-grid';

  [...el.querySelectorAll(':scope > div')].forEach((row) => {
    const cells = [...row.children];
    const body = cells[cells.length - 1];
    const tag = cells.length > 1 ? cells[0].textContent.trim() : '';
    const link = body?.querySelector('a');
    if (!link) return;

    const heading = body.querySelector('h2, h3, h4, h5, h6, strong');
    const titleText = (heading || link).textContent.trim();
    const desc = [...body.querySelectorAll('p')]
      .find((p) => !p.contains(link) && !p.contains(heading) && p.textContent.trim());

    const card = document.createElement('li');
    card.className = 'lc-card';
    if (tag) {
      const tagEl = document.createElement('span');
      tagEl.className = 'lc-tag';
      tagEl.textContent = tag;
      card.append(tagEl);
    }

    const title = document.createElement('h3');
    title.className = 'lc-title';
    const a = document.createElement('a');
    a.href = link.href;
    a.textContent = titleText;
    if (link.target) a.target = link.target;
    if (new URL(a.href, window.location.href).origin !== window.location.origin) {
      a.target = '_blank';
      a.rel = 'noopener';
    }
    title.append(a);
    card.append(title);

    if (desc) {
      const p = document.createElement('p');
      p.className = 'lc-desc';
      p.textContent = desc.textContent.trim();
      card.append(p);
    }

    // The title is the real link; the authored link text shows as a visual CTA
    const ctaText = heading ? link.textContent.trim() : '';
    const cta = document.createElement('span');
    cta.className = 'lc-cta';
    cta.setAttribute('aria-hidden', 'true');
    cta.textContent = ctaText || 'Open';
    card.append(cta);

    list.append(card);
  });

  el.textContent = '';
  el.append(list);
}
