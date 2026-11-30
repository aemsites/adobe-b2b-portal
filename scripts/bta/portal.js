/*
 * Small helpers shared by the portal blocks (header, accounts, objections, and later skyline):
 * money formatting, deal stages and commitments, the objection of the day, authorable labels,
 * and a DOM builder. Every string becomes a text node; nothing here parses HTML.
 */

import { KEYS, load, save } from './state.js';
import { highlightParts } from './rename.js';

/** $4.2M */
export function money(n) {
  return `$${(Number(n) || 0).toFixed(1)}M`;
}

/** Two-letter initials for the user chip: "Alex Taylor" becomes "AT". */
export function initials(name) {
  return String(name || '').trim().split(/\s+/).map((w) => w.charAt(0))
    .join('')
    .slice(0, 2)
    .toUpperCase();
}

/**
 * Index of today's objection: changes at local midnight and cycles through the deck,
 * exactly as the prototype does.
 */
export function objectionOfDay(date, count) {
  if (!count) return 0;
  const local = date.getTime() - date.getTimezoneOffset() * 6e4;
  return Math.floor(local / 864e5) % count;
}

/**
 * Records today's visit under sko-visit and returns the streak of consecutive days, as the
 * prototype does on every load.
 */
export function recordVisit(now = new Date()) {
  const key = (d) => d.toLocaleDateString('en-CA');
  const v = load(KEYS.visit, { last: '', streak: 0 }) || { last: '', streak: 0 };
  const today = key(now);
  if (v.last !== today) {
    const yesterday = key(new Date(now.getTime() - 864e5));
    v.streak = v.last === yesterday ? (Number(v.streak) || 0) + 1 : 1;
    v.last = today;
    save(KEYS.visit, v);
  }
  return Number(v.streak) || 1;
}

/** Adds an easter egg id to sko-eggs once; returns the list. */
export function addEgg(id) {
  const eggs = load(KEYS.eggs, []);
  const list = Array.isArray(eggs) ? eggs : [];
  if (!list.includes(id)) {
    list.push(id);
    save(KEYS.eggs, list);
  }
  return list;
}

/* commitments: { accountId: [0|1, 0|1, 0|1, 0|1] } under sko-commit */

export function loadCommits() {
  const c = load(KEYS.commit, {});
  return c && typeof c === 'object' && !Array.isArray(c) ? c : {};
}

export function saveCommits(commits) {
  save(KEYS.commit, commits);
}

export function ticksOf(commits, id) {
  const t = commits && commits[id];
  return Array.isArray(t) ? [0, 1, 2, 3].map((i) => (t[i] ? 1 : 0)) : [0, 0, 0, 0];
}

/** Deal stage index, 0 to 4: one step per commitment. */
export function tierOf(commits, id) {
  return ticksOf(commits, id).filter(Boolean).length;
}

/** The stage row for an account, clamped to the stages that exist. */
export function stageOf(stages, tier) {
  if (!stages || !stages.length) return { name: '', vehicle: '', probability: 0 };
  return stages[Math.min(Math.max(tier, 0), stages.length - 1)];
}

export function weighted(account, stages, tier) {
  return account.total * stageOf(stages, tier).probability;
}

/**
 * Reads authorable labels from a block config (readBlockConfig output). Defaults are keyed by
 * the row name an author types, for example { 'Total label': 'Combined opportunity' }.
 */
export function labels(config, defaults) {
  const out = {};
  Object.keys(defaults).forEach((k) => {
    const key = k.toLowerCase().replace(/[^0-9a-z]/g, '-').replace(/-+/g, '-').replace(/^-|-$/g, '');
    const v = config[key];
    out[k] = typeof v === 'string' && v.trim() ? v.trim() : defaults[k];
  });
  return out;
}

/**
 * Creates an element. attrs: class, text-free attributes and dataset via data-*. Children may be
 * strings (text nodes), nodes, arrays, or null/false (skipped).
 */
export function h(tag, attrs, ...children) {
  const el = document.createElement(tag);
  Object.entries(attrs || {}).forEach(([k, v]) => {
    if (v === null || v === undefined || v === false) return;
    if (k === 'class') el.className = v;
    else el.setAttribute(k, v === true ? '' : String(v));
  });
  const add = (c) => {
    if (c === null || c === undefined || c === false) return;
    if (Array.isArray(c)) c.forEach(add);
    else el.append(c instanceof Node ? c : document.createTextNode(String(c)));
  };
  children.forEach(add);
  // One text node per run, as the browser would parse it: separate nodes are shaped separately,
  // which shifts glyphs by fractions of a pixel.
  el.normalize();
  return el;
}

/** Text with {{phrases}} as <span class="inj"> elements, built as nodes. */
export function highlightNodes(s) {
  return highlightParts(s).map((p) => (p.inj ? h('span', { class: 'inj' }, p.text) : p.text));
}

/**
 * Fills a label template such as "{value} across {products}." Placeholder values may be strings
 * or nodes; unknown placeholders are left as typed.
 */
export function fill(template, values) {
  return String(template).split(/(\{\w+\})/).filter((s) => s !== '').map((s) => {
    const m = /^\{(\w+)\}$/.exec(s);
    return m && m[1] in values ? values[m[1]] : s;
  });
}
