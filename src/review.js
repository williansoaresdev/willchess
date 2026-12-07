// Post-game review: step through the moves with buttons, arrow keys, the mouse wheel or by clicking a move.
import { Chess } from 'chess.js';
import { Chessground } from 'chessground';
import { t } from './i18n.js';
import { play } from './sound.js';
import { h, esc } from './ui.js';
import { movesRows, fmtEv } from './moves.js';

export function createReview(root, { game, onBack }) {
  const moves = game.history || [];
  const evals = game.evals || [];
  const sans = moves.map((m) => m.san);

  // positions after each ply
  const c = new Chess();
  const fens = [c.fen()];
  const flags = [''];
  const checks = [false];
  for (const m of moves) {
    const r = c.move({ from: m.from, to: m.to, promotion: m.promotion });
    fens.push(c.fen());
    flags.push(r.flags);
    checks.push(c.inCheck() ? (c.turn() === 'w' ? 'white' : 'black') : false);
  }
  const turnOf = (fen) => (fen.split(' ')[1] === 'w' ? 'white' : 'black');

  let idx = moves.length; // start at the final position
  let destroyed = false;

  root.innerHTML = '';
  const el = h(`
    <div class="game review">
      <div class="game-top">
        <button class="btn small ghost" data-back>← ${esc(t('back'))}</button>
        <div class="game-info"><b>${esc(t('reviewTitle'))}</b></div>
        <div class="top-right"></div>
      </div>
      <div class="game-body">
        <div class="board-box"><div class="cg-host"></div></div>
        <aside class="panel">
          <div class="status turn" data-eval></div>
          <div class="nav">
            <button class="btn ghost" data-nav="first" aria-label="first">⏮</button>
            <button class="btn ghost" data-nav="prev" aria-label="previous">◀</button>
            <button class="btn ghost" data-nav="next" aria-label="next">▶</button>
            <button class="btn ghost" data-nav="last" aria-label="last">⏭</button>
          </div>
          <p class="hint nav-hint">${esc(t('reviewHint'))}</p>
          <section class="moves-box">
            <h4>${esc(t('movesTitle'))}</h4>
            <div class="moves-scroll" data-moves>
              <table class="moves"><thead><tr><th></th><th>${esc(t('white'))}</th><th>${esc(t('black'))}</th></tr></thead><tbody></tbody></table>
            </div>
          </section>
        </aside>
      </div>
    </div>`);
  root.appendChild(el);
  const $ = (s) => el.querySelector(s);
  const movesScroll = $('[data-moves]');
  const body = movesScroll.querySelector('tbody');
  const evalEl = $('[data-eval]');

  const cg = Chessground($('.cg-host'), {
    fen: fens[idx],
    orientation: game.userColor,
    viewOnly: true,
    coordinates: true,
    animation: { enabled: true, duration: 220 },
    highlight: { lastMove: true, check: true },
    drawable: { enabled: false, visible: true },
  });

  const remeasure = () => {
    if (!destroyed) cg.redrawAll();
  };
  const screenEl = root.closest('.screen') || root;
  screenEl.addEventListener('animationend', remeasure);
  const t1 = setTimeout(remeasure, 600);
  const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(remeasure) : null;
  ro?.observe($('.board-box'));
  window.addEventListener('resize', remeasure);

  function render(sound) {
    const m = idx > 0 ? moves[idx - 1] : null;
    cg.set({ fen: fens[idx], turnColor: turnOf(fens[idx]), check: checks[idx], lastMove: m ? [m.from, m.to] : undefined });
    body.innerHTML = movesRows(sans, evals, { current: idx, clickable: true });
    const cur = body.querySelector('.cur');
    if (cur) cur.scrollIntoView({ block: 'nearest' });
    else movesScroll.scrollTop = 0;
    const ev = idx > 0 ? evals[idx - 1] : null;
    const label = idx === 0 ? t('startingPos') : `${Math.ceil(idx / 2)}${idx % 2 ? '.' : '…'} ${sans[idx - 1]}`;
    evalEl.innerHTML = `${esc(label)}${ev ? ` · <b>${esc(fmtEv(ev))}</b>` : ''}`;
    el.querySelectorAll('[data-nav=first],[data-nav=prev]').forEach((b) => (b.disabled = idx === 0));
    el.querySelectorAll('[data-nav=next],[data-nav=last]').forEach((b) => (b.disabled = idx === moves.length));
    if (sound && m) play(flags[idx].includes('c') || flags[idx].includes('e') ? 'capture' : 'move');
  }
  function goTo(i, sound = true) {
    const n = Math.max(0, Math.min(moves.length, i));
    if (n === idx) return;
    // only play a sound for a single step (jumps stay quiet)
    const step = Math.abs(n - idx) === 1;
    idx = n;
    render(sound && step);
  }

  el.querySelectorAll('[data-nav]').forEach((b) => {
    b.onclick = () => {
      const k = b.dataset.nav;
      goTo(k === 'first' ? 0 : k === 'last' ? moves.length : idx + (k === 'next' ? 1 : -1));
    };
  });
  body.onclick = (e) => {
    const td = e.target.closest('[data-ply]');
    if (td) goTo(Number(td.dataset.ply));
  };
  const onKey = (e) => {
    if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') goTo(idx - 1);
    else if (e.key === 'ArrowRight' || e.key === 'ArrowDown') goTo(idx + 1);
    else if (e.key === 'Home') goTo(0);
    else if (e.key === 'End') goTo(moves.length);
    else return;
    e.preventDefault();
  };
  window.addEventListener('keydown', onKey);
  let wheelAt = 0;
  $('.board-box').addEventListener(
    'wheel',
    (e) => {
      e.preventDefault();
      const now = performance.now();
      if (now - wheelAt < 90) return;
      wheelAt = now;
      goTo(idx + (e.deltaY > 0 ? 1 : -1));
    },
    { passive: false },
  );
  // horizontal swipe on touch screens
  let sx = null;
  const box = $('.board-box');
  box.addEventListener('touchstart', (e) => (sx = e.touches[0].clientX), { passive: true });
  box.addEventListener('touchend', (e) => {
    if (sx === null) return;
    const dx = e.changedTouches[0].clientX - sx;
    sx = null;
    if (Math.abs(dx) > 40) goTo(idx + (dx < 0 ? 1 : -1));
  });
  $('[data-back]').onclick = onBack;

  render(false);

  return {
    destroy() {
      destroyed = true;
      clearTimeout(t1);
      ro?.disconnect();
      window.removeEventListener('resize', remeasure);
      window.removeEventListener('keydown', onKey);
      try {
        cg.destroy();
      } catch {}
    },
  };
}
