import type { GameMount } from '../types';

const TIME_LIMIT = 120;
const LIVES = 3;
const VIEW_R = 3.2; // fog-of-war radius in cells
const N = 1,
  E = 2,
  S = 4,
  W = 8;
const DIRS = [
  { bit: N, dx: 0, dy: -1, opp: S },
  { bit: E, dx: 1, dy: 0, opp: W },
  { bit: S, dx: 0, dy: 1, opp: N },
  { bit: W, dx: -1, dy: 0, opp: E },
];
type Dir = 'up' | 'right' | 'down' | 'left';
const DIR_IDX: Record<Dir, number> = { up: 0, right: 1, down: 2, left: 3 };

interface Pos {
  x: number;
  y: number;
}
interface Guard extends Pos {
  px: number;
  py: number;
  last: number;
}

export const mountTreasureHunt: GameMount = (el, cb) => {
  const canvas = document.createElement('canvas');
  canvas.style.cssText = 'width:100%;height:100%;display:block';
  el.appendChild(canvas);
  const ctx = canvas.getContext('2d')!;

  const portrait = el.clientHeight > el.clientWidth * 1.1;
  const COLS = portrait ? 9 : 15;
  const ROWS = portrait ? 13 : 9;

  // ----- maze -----
  const walls: number[][] = Array.from({ length: ROWS }, () => Array(COLS).fill(N | E | S | W));
  const inb = (x: number, y: number) => x >= 0 && y >= 0 && x < COLS && y < ROWS;
  const open = (x: number, y: number, d: number) => {
    const nx = x + DIRS[d]!.dx,
      ny = y + DIRS[d]!.dy;
    walls[y]![x] = walls[y]![x]! & ~DIRS[d]!.bit;
    walls[ny]![nx] = walls[ny]![nx]! & ~DIRS[d]!.opp;
  };
  {
    const seen = Array.from({ length: ROWS }, () => Array(COLS).fill(false));
    const stack: Pos[] = [{ x: 0, y: 0 }];
    seen[0]![0] = true;
    while (stack.length) {
      const c = stack[stack.length - 1]!;
      const opts = [0, 1, 2, 3].filter(
        (d) =>
          inb(c.x + DIRS[d]!.dx, c.y + DIRS[d]!.dy) && !seen[c.y + DIRS[d]!.dy]![c.x + DIRS[d]!.dx],
      );
      if (!opts.length) {
        stack.pop();
        continue;
      }
      const d = opts[Math.floor(Math.random() * opts.length)]!;
      open(c.x, c.y, d);
      seen[c.y + DIRS[d]!.dy]![c.x + DIRS[d]!.dx] = true;
      stack.push({ x: c.x + DIRS[d]!.dx, y: c.y + DIRS[d]!.dy });
    }
    // knock out some walls to create loops
    for (let i = 0; i < (COLS * ROWS) / 8; i++) {
      const x = Math.floor(Math.random() * COLS),
        y = Math.floor(Math.random() * ROWS);
      const d = Math.floor(Math.random() * 4);
      if (inb(x + DIRS[d]!.dx, y + DIRS[d]!.dy)) open(x, y, d);
    }
  }
  const canMove = (x: number, y: number, d: number) =>
    !(walls[y]![x]! & DIRS[d]!.bit) && inb(x + DIRS[d]!.dx, y + DIRS[d]!.dy);

  // BFS distances from start for placement
  const dist: number[][] = Array.from({ length: ROWS }, () => Array(COLS).fill(-1));
  {
    const q: Pos[] = [{ x: 0, y: 0 }];
    dist[0]![0] = 0;
    for (let i = 0; i < q.length; i++) {
      const c = q[i]!;
      for (let d = 0; d < 4; d++) {
        if (!canMove(c.x, c.y, d)) continue;
        const nx = c.x + DIRS[d]!.dx,
          ny = c.y + DIRS[d]!.dy;
        if (dist[ny]![nx]! < 0) {
          dist[ny]![nx] = dist[c.y]![c.x]! + 1;
          q.push({ x: nx, y: ny });
        }
      }
    }
  }
  const cells: Pos[] = [];
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) if (x || y) cells.push({ x, y });
  cells.sort((a, b) => dist[b.y]![b.x]! - dist[a.y]![a.x]!);
  const taken = new Set<string>(['0,0']);
  const k = (p: Pos) => `${p.x},${p.y}`;
  const take = (p: Pos) => {
    taken.add(k(p));
    return { x: p.x, y: p.y };
  };
  const far = cells.slice(0, Math.max(8, cells.length >> 3));
  const chest = take(far[0]!);
  const keyPos = take(
    cells.filter((c) => !taken.has(k(c)) && dist[c.y]![c.x]! > dist[chest.y]![chest.x]! * 0.45)[
      Math.floor(Math.random() * 10)
    ]! ?? cells[5]!,
  );
  const shuffled = cells.slice().sort(() => Math.random() - 0.5);
  const gems: Pos[] = [];
  for (const c of shuffled) {
    if (gems.length >= 8) break;
    if (!taken.has(k(c))) gems.push(take(c));
  }
  const guards: Guard[] = [];
  for (const c of shuffled) {
    if (guards.length >= 3) break;
    if (dist[c.y]![c.x]! < 6 || taken.has(k(c))) continue;
    guards.push({ x: c.x, y: c.y, px: c.x, py: c.y, last: -1 });
    taken.add(k(c));
  }

  // ----- state -----
  const player = { x: 0, y: 0, px: 0, py: 0 };
  const visited = Array.from({ length: ROWS }, () => Array(COLS).fill(false));
  let hasKey = false;
  let gemCount = 0;
  let lives = LIVES;
  let timeLeft = TIME_LIMIT;
  let invuln = 0;
  let moveT = 1;
  let guardT = 0;
  let paused = false;
  let ended = false;
  let msg = '';
  let msgT = 0;
  let t = 0;
  let raf = 0;
  let last = performance.now();
  const held: Dir[] = [];
  let queued: Dir | null = null;
  const sparkles: { x: number; y: number; life: number }[] = [];

  const scoreNow = () =>
    gemCount * 50 +
    (hasKey ? 100 : 0) +
    (ended && lives > 0 && timeLeft > 0 ? 500 + Math.floor(timeLeft) * 5 : 0);
  const report = () => {
    cb.onScore(scoreNow());
    cb.onInfo(
      `${'♥'.repeat(lives)}${'♡'.repeat(LIVES - lives)} · ⏱ ${Math.ceil(timeLeft)}s · 💎 ${gemCount}/${gems.length + gemCount} · ${hasKey ? '🗝️ key' : 'find the key'}`,
    );
  };
  const say = (s: string) => {
    msg = s;
    msgT = 2;
  };
  const finish = (won: boolean) => {
    if (ended) return;
    ended = true;
    const score = scoreNow();
    setTimeout(
      () => cb.onEnd({ won, score, coins: Math.floor(score / 10) + (won ? 200 : 0) }),
      700,
    );
  };

  const hitCheck = () => {
    if (invuln > 0 || ended) return;
    if (guards.some((g) => g.x === player.x && g.y === player.y)) {
      lives--;
      invuln = 2;
      say('Ouch! A skeleton got you');
      player.x = player.px = 0;
      player.y = player.py = 0;
      moveT = 1;
      if (lives <= 0) finish(false);
    }
  };

  const arrive = () => {
    visited[player.y]![player.x] = true;
    const gi = gems.findIndex((g) => g.x === player.x && g.y === player.y);
    if (gi >= 0) {
      gems.splice(gi, 1);
      gemCount++;
      sparkles.push({ x: player.x, y: player.y, life: 0.6 });
    }
    if (!hasKey && keyPos.x === player.x && keyPos.y === player.y) {
      hasKey = true;
      say('Got the key! Find the chest');
    }
    if (chest.x === player.x && chest.y === player.y) {
      if (hasKey) {
        say('Treasure found!');
        finish(true);
      } else say('Locked! Find the key first');
    }
    hitCheck();
    report();
  };
  visited[0]![0] = true;
  report();

  const tryStep = (d: Dir) => {
    const i = DIR_IDX[d];
    if (!canMove(player.x, player.y, i)) return false;
    player.px = player.x;
    player.py = player.y;
    player.x += DIRS[i]!.dx;
    player.y += DIRS[i]!.dy;
    moveT = 0;
    arrive();
    return true;
  };

  const stepGuards = () => {
    for (const g of guards) {
      g.px = g.x;
      g.py = g.y;
      const opts = [0, 1, 2, 3].filter((d) => canMove(g.x, g.y, d));
      let choices = opts.filter((d) => d !== (g.last + 2) % 4);
      if (!choices.length) choices = opts;
      const near = Math.hypot(g.x - player.x, g.y - player.y) < 4.5;
      let d: number;
      if (near && Math.random() < 0.55) {
        d = choices.reduce((best, c) => {
          const dd =
            Math.abs(g.x + DIRS[c]!.dx - player.x) + Math.abs(g.y + DIRS[c]!.dy - player.y);
          const bd =
            Math.abs(g.x + DIRS[best]!.dx - player.x) + Math.abs(g.y + DIRS[best]!.dy - player.y);
          return dd < bd ? c : best;
        }, choices[0]!);
      } else d = choices[Math.floor(Math.random() * choices.length)]!;
      g.x += DIRS[d]!.dx;
      g.y += DIRS[d]!.dy;
      g.last = d;
    }
    guardT = 0;
    hitCheck();
  };

  // ----- input -----
  const keyMap: Record<string, Dir> = {
    ArrowUp: 'up',
    w: 'up',
    W: 'up',
    ArrowDown: 'down',
    s: 'down',
    S: 'down',
    ArrowLeft: 'left',
    a: 'left',
    A: 'left',
    ArrowRight: 'right',
    d: 'right',
    D: 'right',
  };
  const press = (d: Dir) => {
    if (!held.includes(d)) held.push(d);
  };
  const release = (d: Dir) => {
    const i = held.indexOf(d);
    if (i >= 0) held.splice(i, 1);
  };
  const kd = (e: KeyboardEvent) => {
    const d = keyMap[e.key]!;
    if (d) {
      press(d);
      e.preventDefault();
    }
  };
  const ku = (e: KeyboardEvent) => {
    const d = keyMap[e.key]!;
    if (d) release(d);
  };
  window.addEventListener('keydown', kd);
  window.addEventListener('keyup', ku);
  let touch: { x: number; y: number } | null = null;
  const pd = (e: PointerEvent) => {
    touch = { x: e.clientX, y: e.clientY };
  };
  const pu = (e: PointerEvent) => {
    if (!touch) return;
    const dx = e.clientX - touch.x,
      dy = e.clientY - touch.y;
    touch = null;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < 24) return;
    queued = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : dy > 0 ? 'down' : 'up';
  };
  canvas.addEventListener('pointerdown', pd);
  canvas.addEventListener('pointerup', pu);

  // ----- render -----
  let W_ = 1,
    H_ = 1,
    cell = 40,
    ox = 0,
    oy = 0,
    dpr = 1;
  const resize = () => {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    W_ = el.clientWidth || 1;
    H_ = el.clientHeight || 1;
    canvas.width = W_ * dpr;
    canvas.height = H_ * dpr;
    cell = Math.floor(Math.min(W_ / COLS, H_ / ROWS));
    ox = Math.floor((W_ - cell * COLS) / 2);
    oy = Math.floor((H_ - cell * ROWS) / 2);
  };
  const ro = new ResizeObserver(resize);
  ro.observe(el);
  resize();

  const emoji = (ch: string, x: number, y: number, size = 0.7, alpha = 1) => {
    ctx.globalAlpha = alpha;
    ctx.font = `${Math.floor(cell * size)}px "Segoe UI Emoji","Apple Color Emoji",sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(ch, ox + (x + 0.5) * cell, oy + (y + 0.5) * cell + cell * 0.04);
    ctx.globalAlpha = 1;
  };
  const lerp = (a: number, b: number, f: number) => a + (b - a) * f;

  const draw = () => {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W_, H_);
    const f = Math.min(1, moveT);
    const pxr = lerp(player.px, player.x, f),
      pyr = lerp(player.py, player.y, f);
    const gf = Math.min(1, guardT / 0.38);
    const vis = (x: number, y: number) => Math.hypot(x - pxr, y - pyr) <= VIEW_R;

    for (let y = 0; y < ROWS; y++) {
      for (let x = 0; x < COLS; x++) {
        const v = vis(x, y);
        const seen = visited[y]![x];
        ctx.fillStyle = v ? ((x + y) % 2 ? '#e8cf96' : '#efd9a4') : seen ? '#8a7650' : '#2a2140';
        ctx.fillRect(ox + x * cell, oy + y * cell, cell, cell);
      }
    }
    // walls
    ctx.lineCap = 'round';
    ctx.lineWidth = Math.max(3, cell * 0.12);
    for (let y = 0; y < ROWS; y++) {
      for (let x = 0; x < COLS; x++) {
        const v = vis(x, y);
        if (!v && !visited[y]![x]) continue;
        ctx.strokeStyle = v ? '#5a3a1e' : '#3b2a1a';
        const x0 = ox + x * cell,
          y0 = oy + y * cell;
        ctx.beginPath();
        if (walls[y]![x]! & N) {
          ctx.moveTo(x0, y0);
          ctx.lineTo(x0 + cell, y0);
        }
        if (walls[y]![x]! & W) {
          ctx.moveTo(x0, y0);
          ctx.lineTo(x0, y0 + cell);
        }
        if (walls[y]![x]! & S) {
          ctx.moveTo(x0, y0 + cell);
          ctx.lineTo(x0 + cell, y0 + cell);
        }
        if (walls[y]![x]! & E) {
          ctx.moveTo(x0 + cell, y0);
          ctx.lineTo(x0 + cell, y0 + cell);
        }
        ctx.stroke();
      }
    }
    // items
    gems.forEach((g) => {
      if (vis(g.x, g.y)) emoji('💎', g.x, g.y + Math.sin(t * 4 + g.x) * 0.04, 0.55);
    });
    if (!hasKey && (vis(keyPos.x, keyPos.y) || visited[keyPos.y]![keyPos.x]))
      emoji('🗝️', keyPos.x, keyPos.y + Math.sin(t * 4) * 0.05, 0.65);
    if (vis(chest.x, chest.y) || visited[chest.y]![chest.x])
      emoji(hasKey ? '🏆' : '🧰', chest.x, chest.y, 0.75);
    guards.forEach((g) => {
      if (vis(lerp(g.px, g.x, gf), lerp(g.py, g.y, gf)))
        emoji('💀', lerp(g.px, g.x, gf), lerp(g.py, g.y, gf), 0.7);
    });
    // player
    if (invuln <= 0 || Math.floor(t * 12) % 2 === 0) emoji('🧑‍🚀', pxr, pyr, 0.72);
    sparkles.forEach((s) => emoji('✨', s.x, s.y - (0.6 - s.life), 0.8, s.life / 0.6));
    // vignette
    const grd = ctx.createRadialGradient(
      ox + (pxr + 0.5) * cell,
      oy + (pyr + 0.5) * cell,
      cell * VIEW_R * 0.7,
      ox + (pxr + 0.5) * cell,
      oy + (pyr + 0.5) * cell,
      cell * (VIEW_R + 1.5),
    );
    grd.addColorStop(0, 'rgba(20,10,50,0)');
    grd.addColorStop(1, 'rgba(20,10,50,.55)');
    ctx.fillStyle = grd;
    ctx.fillRect(ox, oy, cell * COLS, cell * ROWS);

    if (msgT > 0 && msg) {
      ctx.globalAlpha = Math.min(1, msgT);
      ctx.fillStyle = 'rgba(10,5,40,.8)';
      const w = Math.min(W_ - 20, 320);
      ctx.fillRect(W_ / 2 - w / 2, oy + 8, w, 34);
      ctx.fillStyle = '#ffd166';
      ctx.font = 'bold 16px "Segoe UI",sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(msg, W_ / 2, oy + 25);
      ctx.globalAlpha = 1;
    }
  };

  const step = (dt: number) => {
    t += dt;
    msgT = Math.max(0, msgT - dt);
    invuln = Math.max(0, invuln - dt);
    sparkles.forEach((s) => (s.life -= dt));
    for (let i = sparkles.length - 1; i >= 0; i--)
      if (sparkles[i]!.life <= 0) sparkles.splice(i, 1);
    if (ended) return;
    moveT += dt / 0.14;
    guardT += dt;
    timeLeft -= dt;
    if (timeLeft <= 0) {
      timeLeft = 0;
      report();
      finish(false);
      return;
    }
    if (moveT >= 1) {
      const d = queued ?? held[held.length - 1]!;
      if (d && tryStep(d)) queued = null;
      else if (queued && !d) queued = null;
      else queued = null;
    }
    if (guardT >= 0.38) stepGuards();
    report();
  };

  const frame = (now: number) => {
    raf = requestAnimationFrame(frame);
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (!paused) step(dt);
    draw();
  };
  raf = requestAnimationFrame(frame);
  say('Find the 🗝️, then reach the 🧰');

  return {
    destroy: () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      window.removeEventListener('keydown', kd);
      window.removeEventListener('keyup', ku);
      canvas.remove();
    },
    pause: () => {
      paused = true;
    },
    resume: () => {
      paused = false;
      last = performance.now();
    },
    control: (a, down = true) => {
      if (a === 'up' || a === 'down' || a === 'left' || a === 'right') (down ? press : release)(a);
    },
  };
};
