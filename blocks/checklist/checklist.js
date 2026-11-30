/**
 * Checklist: an onboarding / learning path with progress.
 *
 * Authored content model, one row per step:
 *   Cell 1: link to the step's page (link text is the step title),
 *           optional description <p>
 *
 * A step completes when its link is opened or its checkbox is ticked.
 * Progress is stored per browser (localStorage), keyed by page path.
 */

const storageKey = () => `fr-checklist:${window.location.pathname}`;

function readDone() {
  try {
    const list = JSON.parse(localStorage.getItem(storageKey()) || '[]');
    return new Set(Array.isArray(list) ? list : []);
  } catch {
    return new Set();
  }
}

function writeDone(done) {
  try {
    localStorage.setItem(storageKey(), JSON.stringify([...done]));
  } catch {
    // ignore: storage unavailable
  }
}

const stepId = (href) => {
  const url = new URL(href, window.location.href);
  return url.origin === window.location.origin ? url.pathname : url.href;
};

export default function init(el) {
  const done = readDone();
  const steps = [];

  const list = document.createElement('ol');
  list.className = 'cl-list';

  [...el.querySelectorAll(':scope > div')].forEach((row) => {
    const link = row.querySelector('a');
    if (!link) return;
    const id = stepId(link.href);
    const desc = [...row.querySelectorAll('p')]
      .find((p) => !p.contains(link) && p.textContent.trim());

    const item = document.createElement('li');
    item.className = 'cl-item';

    const box = document.createElement('input');
    box.type = 'checkbox';
    box.className = 'cl-box';
    box.checked = done.has(id);
    box.setAttribute('aria-label', `Mark "${link.textContent.trim()}" as done`);

    const body = document.createElement('div');
    body.className = 'cl-body';
    const a = document.createElement('a');
    a.className = 'cl-link';
    a.href = link.href;
    a.textContent = link.textContent.trim();
    body.append(a);
    if (desc) {
      const p = document.createElement('p');
      p.className = 'cl-desc';
      p.textContent = desc.textContent.trim();
      body.append(p);
    }

    item.append(box, body);
    list.append(item);
    steps.push({ id, item, box, a });
  });

  const progress = document.createElement('div');
  progress.className = 'cl-progress';
  const label = document.createElement('p');
  label.className = 'cl-progress-label';
  label.setAttribute('aria-live', 'polite');
  const bar = document.createElement('progress');
  bar.max = steps.length || 1;
  progress.append(label, bar);

  const update = () => {
    const count = steps.filter((s) => done.has(s.id)).length;
    steps.forEach((s) => {
      s.box.checked = done.has(s.id);
      s.item.classList.toggle('is-done', s.box.checked);
    });
    bar.value = count;
    label.textContent = count === steps.length
      ? `All ${steps.length} steps done \u2014 nice work!`
      : `${count} of ${steps.length} done`;
    el.classList.toggle('is-complete', count === steps.length);
  };

  steps.forEach((s) => {
    s.box.addEventListener('change', () => {
      if (s.box.checked) done.add(s.id); else done.delete(s.id);
      writeDone(done);
      update();
    });
    s.a.addEventListener('click', () => {
      done.add(s.id);
      writeDone(done);
      update();
    });
  });

  el.textContent = '';
  el.append(progress, list);
  update();
}
