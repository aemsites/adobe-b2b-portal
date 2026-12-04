/**
 * Feature card: a poster with a play button above a kicker, title, text and link.
 *
 * Authored content model:
 *   Row (optional): poster image. Without it a branded gradient poster is drawn.
 *   Row: kicker <p>, heading, description <p>(s), link <p>. The poster's play button
 *        opens the same link.
 */
import lineIcon from '../../scripts/utils/line-icons.js';

function externalize(a) {
  if (new URL(a.href, window.location.href).origin !== window.location.origin) {
    a.target = '_blank';
    a.rel = 'noopener';
  }
}

export default function init(el) {
  const picture = el.querySelector('picture, img');
  const heading = el.querySelector('h1, h2, h3, h4, h5, h6');
  const content = heading?.parentElement || el.querySelector(':scope > div > div:last-child');
  if (!content) return;

  const body = document.createElement('div');
  body.className = 'fc-body';
  let link;
  let seenHeading = false;
  [...content.children].forEach((child) => {
    if (child === heading) seenHeading = true;
    if (child.matches('picture, img') || child.querySelector('picture, img')) return;
    const a = child.querySelector('a[href]');
    if (a && child.textContent.trim() === a.textContent.trim()) {
      link = link || a;
      a.className = 'fc-link';
      a.classList.remove('button');
      externalize(a);
      a.append(lineIcon(a.target ? 'arrow-up-right' : 'chevron-right'));
      body.append(a);
      return;
    }
    if (heading && !seenHeading) {
      child.classList.add('fc-kicker');
    }
    body.append(child);
  });

  const poster = document.createElement('div');
  poster.className = 'fc-poster';
  if (picture) {
    poster.classList.add('has-image');
    poster.append(picture.closest('picture') || picture);
  }
  if (link) {
    const play = document.createElement('a');
    play.className = 'fc-play';
    play.href = link.href;
    externalize(play);
    play.setAttribute('aria-label', `Play: ${heading?.textContent.trim() || link.textContent.trim()}`);
    play.append(lineIcon('play', 18));
    poster.append(play);
  }

  el.replaceChildren(poster, body);
}
