/**
 * FluffyJaws: a prompt field plus suggested prompts. Sending opens FluffyJaws in a new tab
 * with the prompt pre-filled (`?prompt=`); FluffyJaws can't be framed (Adobe sign-in).
 *
 * Authored content model, one row per item:
 *   Link        | FluffyJaws URL (default https://fluffyjaws.adobe.com/fp/brand-experiences)
 *   Placeholder | text shown in the empty prompt field (optional)
 *   Button      | send button label (optional)
 *   Label       | field label (optional)
 *   <label>     | <prompt>   — any other row is a suggestion; [brackets] mark text to replace
 *
 * Variant `compact` (portal hero): one-line field with the button inside, no hint, and
 * suggestions without [brackets] open FluffyJaws straight away.
 */
import lineIcon from '../../scripts/utils/line-icons.js';

const DEFAULT_URL = 'https://fluffyjaws.adobe.com/fp/brand-experiences';
const CONFIG_KEYS = ['link', 'placeholder', 'button', 'label'];

export function promptUrl(base, prompt) {
  const url = new URL(base);
  // encodeURIComponent keeps spaces as %20 (not "+"), matching FluffyJaws' own share links
  return `${url.origin}${url.pathname}?prompt=${encodeURIComponent(prompt.trim())}`;
}

function selectPlaceholder(field) {
  const start = field.value.indexOf('[');
  const end = field.value.indexOf(']', start);
  if (start >= 0 && end > start) field.setSelectionRange(start, end + 1);
  else field.setSelectionRange(field.value.length, field.value.length);
}

export default function init(el) {
  const config = {};
  const suggestions = [];
  [...el.querySelectorAll(':scope > div')].forEach((row) => {
    const [keyCell, valueCell] = row.children;
    if (!valueCell) return;
    const key = keyCell.textContent.trim();
    const lower = key.toLowerCase();
    if (CONFIG_KEYS.includes(lower)) {
      config[lower] = valueCell.querySelector('a')?.href || valueCell.textContent.trim();
    } else if (key && valueCell.textContent.trim()) {
      suggestions.push({ label: key, prompt: valueCell.textContent.trim() });
    }
  });
  const base = config.link || DEFAULT_URL;
  const compact = el.classList.contains('compact');
  const open = (prompt) => window.open(promptUrl(base, prompt), '_blank', 'noopener');

  const form = document.createElement('form');
  form.className = 'fj-form';
  const label = document.createElement('label');
  label.className = 'fj-label';
  label.htmlFor = 'fj-prompt';
  if (compact) {
    const tile = document.createElement('span');
    tile.className = 'fj-tile';
    tile.append(lineIcon('sparkles', 14));
    const text = document.createElement('span');
    text.textContent = config.label || 'Ask FluffyJaws';
    label.append(tile, text);
  } else {
    label.textContent = config.label || 'Your prompt';
  }
  const field = document.createElement(compact ? 'input' : 'textarea');
  field.id = 'fj-prompt';
  field.className = 'fj-field';
  if (compact) {
    field.type = 'text';
    field.autocomplete = 'off';
  } else {
    field.rows = 3;
  }
  field.required = true;
  field.placeholder = config.placeholder || (compact ? 'What are you looking to do?' : 'Ask FluffyJaws about an account, a meeting or a sales play…');
  const send = document.createElement('button');
  send.type = 'submit';
  send.className = 'fj-send';
  if (compact) {
    send.append(config.button || 'Ask', lineIcon('arrow-up', 14));
  } else {
    send.textContent = config.button || 'Open in FluffyJaws';
  }
  const composer = document.createElement('div');
  composer.className = 'fj-composer';
  composer.append(field);
  if (compact) {
    composer.append(send);
    form.append(label, composer);
  } else {
    const hint = document.createElement('p');
    hint.className = 'fj-hint';
    hint.textContent = 'Opens FluffyJaws in a new tab with your prompt filled in. Replace anything in [brackets] first.';
    form.append(label, composer, send, hint);
  }

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    if (!field.value.trim()) return;
    open(field.value);
  });
  field.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) {
      e.preventDefault();
      form.requestSubmit();
    }
  });

  const children = [form];
  if (suggestions.length) {
    const list = document.createElement('ul');
    list.className = 'fj-suggestions';
    suggestions.forEach(({ label: text, prompt }) => {
      const li = document.createElement('li');
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'fj-suggestion';
      btn.textContent = text;
      btn.title = prompt;
      btn.addEventListener('click', () => {
        if (compact && !/\[[^\]]+\]/.test(prompt)) {
          open(prompt);
          return;
        }
        field.value = prompt;
        field.focus();
        selectPlaceholder(field);
      });
      li.append(btn);
      list.append(li);
    });
    if (!compact) {
      const heading = document.createElement('p');
      heading.className = 'fj-suggest-title';
      heading.textContent = 'Try one of these';
      children.push(heading);
    }
    children.push(list);
  }

  el.id = el.id || 'fluffyjaws';
  el.replaceChildren(...children);
}
