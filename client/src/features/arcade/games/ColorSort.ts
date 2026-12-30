import type { GameMount } from '../types';

const CAP = 4;
const LEVEL_COLORS = [4, 5, 6]; // colours per level; session = 3 levels
const PALETTE = [
  '#ff4d6d',
  '#4cc9f0',
  '#80ed99',
  '#ffd166',
  '#c77dff',
  '#ff9f1c',
  '#2ec4b6',
  '#f72585',
  '#e5e5e5',
];

type Tubes = number[][];

const top = (t: number[]) => t[t.length - 1]!;

/** How many units would move from a to b (0 = illegal). */
function pourCount(a: number[], b: number[]): number {
  if (!a.length || a === b || b.length >= CAP) return 0;
  if (b.length && top(b) !== top(a)) return 0;
  let run = 0;
  for (let i = a.length - 1; i >= 0 && a[i]! === top(a); i--) run++;
  return Math.min(run, CAP - b.length);
}

function solvable(start: Tubes, limit = 40000): boolean {
  const seen = new Set<string>();
  const key = (s: Tubes) =>
    s
      .map((t) => t.join(''))
      .sort()
      .join('|');
  const done = (s: Tubes) =>
    s.every((t) => t.length === 0 || (t.length === CAP && t.every((c) => c === t[0]!)));
  const stack: Tubes[] = [start];
  let nodes = 0;
  while (stack.length && nodes++ < limit) {
    const s = stack.pop()!;
    if (done(s)) return true;
    const k = key(s);
    if (seen.has(k)) continue;
    seen.add(k);
    for (let i = 0; i < s.length; i++) {
      // skip pointless moves out of an already-sorted tube
      if (s[i]!.length === CAP && s[i]!.every((c) => c === s[i]![0]!)) continue;
      for (let j = 0; j < s.length; j++) {
        const n = pourCount(s[i]!, s[j]!);
        if (!n) continue;
        if (s[j]!.length === 0 && s[i]!.every((c) => c === s[i]![0]!)) continue; // moving a uniform tube to empty: no progress
        const next = s.map((t) => t.slice());
        for (let m = 0; m < n; m++) next[j]!.push(next[i]!.pop()!);
        stack.push(next);
      }
    }
  }
  return false;
}

function generate(colors: number): Tubes {
  for (let attempt = 0; attempt < 200; attempt++) {
    const units: number[] = [];
    for (let c = 0; c < colors; c++) for (let k = 0; k < CAP; k++) units.push(c);
    for (let i = units.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [units[i], units[j]] = [units[j]!, units[i]!];
    }
    const tubes: Tubes = [];
    for (let c = 0; c < colors; c++) tubes.push(units.slice(c * CAP, c * CAP + CAP));
    tubes.push([], []);
    const alreadySorted = tubes.some((t) => t.length === CAP && t.every((u) => u === t[0]!));
    if (!alreadySorted && solvable(tubes)) return tubes;
  }
  // fallback: trivially solvable layout
  const t: Tubes = [];
  for (let c = 0; c < colors; c++) t.push([c, c, c, (c + 1) % colors]);
  t.push([], []);
  return t;
}

const CSS = `
.cs-root{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:18px;padding:12px;user-select:none;font-family:'Segoe UI',sans-serif;color:#fff;
  --seg:clamp(26px,min(7vh,9vw),46px);--tw:calc(var(--seg)*1.3)}
.cs-head{font-weight:800;font-size:1.1rem;color:#ffd166;text-align:center}
.cs-board{display:flex;flex-wrap:wrap;justify-content:center;align-content:center;gap:calc(var(--seg)*.45) calc(var(--seg)*.3);max-width:720px}
.cs-tube{width:var(--tw);height:calc(var(--seg)*4 + 14px);border:3px solid rgba(255,255,255,.65);border-top-color:rgba(255,255,255,.25);border-radius:6px 6px calc(var(--tw)/2) calc(var(--tw)/2);
  background:rgba(255,255,255,.08);display:flex;flex-direction:column-reverse;padding:4px 3px;gap:2px;cursor:pointer;transition:transform .15s,box-shadow .15s;position:relative}
.cs-tube.sel{transform:translateY(calc(var(--seg)*-.45));box-shadow:0 0 18px #fff8}
.cs-tube.done{border-color:#ffd166;box-shadow:0 0 14px #ffd16688}
.cs-tube.bad{animation:cs-shake .25s}
.cs-seg{height:var(--seg);border-radius:6px;box-shadow:inset 0 -4px 0 rgba(0,0,0,.18),inset 0 3px 0 rgba(255,255,255,.35);animation:cs-pop .18s}
.cs-seg:last-child{border-radius:6px}
.cs-tube .cs-seg:first-child{border-radius:6px 6px calc(var(--tw)/2 - 4px) calc(var(--tw)/2 - 4px)}
.cs-btns{display:flex;gap:10px}
.cs-btns button{font:inherit;font-weight:800;color:#fff;border:0;border-radius:12px;padding:9px 18px;background:linear-gradient(#8b5cf6,#5b21b6);cursor:pointer;box-shadow:0 3px 0 rgba(0,0,0,.3)}
.cs-btns button:disabled{opacity:.4;cursor:default}
@keyframes cs-pop{from{transform:scaleY(.4);opacity:.4}to{transform:none;opacity:1}}
@keyframes cs-shake{25%{transform:translateX(-5px)}75%{transform:translateX(5px)}}
`;

export const mountColorSort: GameMount = (el, cb) => {
  const style = document.createElement('style');
  style.textContent = CSS;
  const root = document.createElement('div');
  root.className = 'cs-root';
  el.append(style, root);

  let level = 0;
  let tubes: Tubes = [];
  let initial: Tubes = [];
  let history: Tubes[] = [];
  let selected = -1;
  let moves = 0;
  let total = 0;
  let paused = false;
  let ended = false;
  let destroyed = false;

  const clone = (s: Tubes) => s.map((t) => t.slice());
  const isDone = () =>
    tubes.every((t) => t.length === 0 || (t.length === CAP && t.every((c) => c === t[0]!)));

  const info = () => cb.onInfo(`Level ${level + 1}/${LEVEL_COLORS.length} · ${moves} moves`);

  function startLevel() {
    initial = generate(LEVEL_COLORS[level]!);
    tubes = clone(initial);
    history = [];
    selected = -1;
    moves = 0;
    info();
    render();
  }

  function render(badIdx = -1) {
    root.innerHTML = '';
    const head = document.createElement('div');
    head.className = 'cs-head';
    head.textContent = `Level ${level + 1} — fill each tube with one colour`;
    const board = document.createElement('div');
    board.className = 'cs-board';
    tubes.forEach((t, i) => {
      const d = document.createElement('div');
      d.className =
        'cs-tube' +
        (i === selected ? ' sel' : '') +
        (t.length === CAP && t.every((c) => c === t[0]!) ? ' done' : '') +
        (i === badIdx ? ' bad' : '');
      t.forEach((c) => {
        const s = document.createElement('div');
        s.className = 'cs-seg';
        s.style.background = PALETTE[c]!;
        d.appendChild(s);
      });
      d.addEventListener('pointerdown', () => onTube(i));
      board.appendChild(d);
    });
    const btns = document.createElement('div');
    btns.className = 'cs-btns';
    const undo = document.createElement('button');
    undo.textContent = '↩ Undo';
    undo.disabled = history.length === 0;
    undo.onclick = () => {
      if (paused || ended) return;
      tubes = history.pop()!;
      moves = Math.max(0, moves - 1);
      selected = -1;
      info();
      render();
    };
    const restart = document.createElement('button');
    restart.textContent = '↻ Restart';
    restart.onclick = () => {
      if (paused || ended) return;
      tubes = clone(initial);
      history = [];
      selected = -1;
      moves = 0;
      info();
      render();
    };
    btns.append(undo, restart);
    root.append(head, board, btns);
  }

  function onTube(i: number) {
    if (paused || ended || destroyed) return;
    if (selected === -1) {
      if (tubes[i]!.length) {
        selected = i;
        render();
      }
      return;
    }
    if (selected === i) {
      selected = -1;
      render();
      return;
    }
    const n = pourCount(tubes[selected]!, tubes[i]!);
    if (!n) {
      // illegal: reselect if the clicked tube has liquid, otherwise shake
      if (tubes[i]!.length) {
        selected = i;
        render();
      } else {
        render(i);
      }
      return;
    }
    history.push(clone(tubes));
    for (let k = 0; k < n; k++) tubes[i]!.push(tubes[selected]!.pop()!);
    selected = -1;
    moves++;
    info();
    render();
    if (isDone()) levelComplete();
  }

  function levelComplete() {
    const gain = Math.max(100, 500 - moves * 8) + level * 50;
    total += gain;
    cb.onScore(total);
    if (level + 1 >= LEVEL_COLORS.length) {
      ended = true;
      setTimeout(
        () =>
          !destroyed && cb.onEnd({ won: true, score: total, coins: Math.floor(total / 10) + 150 }),
        700,
      );
    } else {
      level++;
      setTimeout(() => !destroyed && startLevel(), 700);
    }
  }

  startLevel();

  return {
    destroy: () => {
      destroyed = true;
      root.remove();
      style.remove();
    },
    pause: () => {
      paused = true;
    },
    resume: () => {
      paused = false;
    },
  };
};
