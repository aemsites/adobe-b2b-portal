let instance = 0;

/**
 * Each row contains an introduction (heading and description) and expandable content.
 * Authored nodes stay intact so inline editing continues to work.
 */
export default function init(el) {
  instance += 1;
  const paths = [...el.children].map((row, index) => {
    const [intro, content] = row.children;
    const heading = intro?.querySelector('h2, h3, h4');
    if (!heading || !content) {
      console.warn('Readiness paths require a heading and a second content cell.', row);
      return null;
    }

    row.classList.add('readiness-path');
    intro.classList.add('readiness-path-intro');
    content.classList.add('readiness-path-content');
    content.id = `readiness-${instance}-${index + 1}`;
    content.hidden = true;

    const button = document.createElement('button');
    button.type = 'button';
    button.setAttribute('aria-expanded', 'false');
    button.setAttribute('aria-controls', content.id);
    button.append(...heading.childNodes);
    const icon = document.createElement('span');
    icon.className = 'readiness-path-icon';
    icon.setAttribute('aria-hidden', 'true');
    button.append(icon);
    heading.append(button);

    const toggle = (open) => {
      button.setAttribute('aria-expanded', String(open));
      content.hidden = !open;
    };
    button.addEventListener('click', () => toggle(content.hidden));
    return { row, toggle };
  }).filter(Boolean);

  const revealHash = () => {
    const target = document.getElementById(window.location.hash.slice(1));
    const path = paths.find(({ row }) => target && row.contains(target));
    if (path) path.toggle(true);
  };
  window.addEventListener('hashchange', revealHash);
  document.addEventListener('click', (event) => {
    if (event.defaultPrevented || event.button !== 0
      || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    const link = event.target?.closest?.('a[href^="#"]');
    if (link?.hash === window.location.hash) revealHash();
  });
  revealHash();
}
