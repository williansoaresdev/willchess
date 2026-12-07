// Shared helpers for the move list: evaluation formatting + table rendering.
import { esc } from './ui.js';

/** Convert an engine score (from the point of view of `pov`, 'white'|'black') to White's point of view. */
export function toWhite(score, pov) {
  const k = pov === 'white' ? 1 : -1;
  return { type: score.type, value: score.value * k };
}

/** Evaluation for a finished game position (checkmate or draw). */
export function finalEval(chess) {
  if (chess.isCheckmate()) return { type: 'final', mate: true, white: chess.turn() === 'b' };
  return { type: 'final', mate: false };
}

/** "+2.5", "-1.75", "0", "+#3", "-#2", "+#" (mate delivered). Always from White's point of view. */
export function fmtEv(ev) {
  if (!ev) return '';
  if (ev.type === 'final') return ev.mate ? (ev.white ? '+#' : '-#') : '0';
  if (ev.type === 'mate') return (ev.value > 0 ? '+' : '-') + '#' + Math.abs(ev.value);
  const v = Number((ev.value / 100).toFixed(2));
  return v > 0 ? '+' + v : String(v);
}

function evClass(ev) {
  if (!ev) return '';
  const v = ev.type === 'final' ? (ev.mate ? (ev.white ? 1 : -1) : 0) : ev.value;
  return v > 15 ? 'pos' : v < -15 ? 'neg' : 'zero';
}

/**
 * Rows of the move table: "<n>. <san> <eval>  <san> <eval>".
 * `current` = ply (1-based) to highlight, `clickable` adds data-ply to the move cells.
 */
export function movesRows(sans, evals, { current = 0, clickable = false } = {}) {
  const cell = (i) => {
    if (i >= sans.length) return '<td></td>';
    const ev = evals[i];
    return `<td class="mv ${clickable ? 'click' : ''} ${current === i + 1 ? 'cur' : ''}" ${clickable ? `data-ply="${i + 1}"` : ''}>${esc(sans[i])}${
      ev ? ` <span class="ev ${evClass(ev)}">${esc(fmtEv(ev))}</span>` : ''
    }</td>`;
  };
  let rows = '';
  for (let i = 0; i < sans.length; i += 2) rows += `<tr><td class="n">${i / 2 + 1}</td>${cell(i)}${cell(i + 1)}</tr>`;
  return rows;
}
