import type { GameMount } from '../types';

type Round = {
  title: string;
  emoji: string;
  desc: string;
  start: (
    box: HTMLElement,
    done: (score: number, label: string) => void,
  ) => { tick: (dt: number) => void };
};

const WIN_TOTAL = 300; // out of 500
const SCORE_MULT = 3; // final score = total * 3 (max 1500)

const h = (tag: string, cls = '', text = '') => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text) e.textContent = text;
  return e;
};
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

// ---------- 1. Tap Rush ----------
const tapRush: Round = {
  title: 'Tap Rush',
  emoji: '👆',
  desc: 'Tap the button as fast as you can for 8 seconds. 40 taps = perfect!',
  start(box, done) {
    let time = 8,
      taps = 0,
      fin = false;
    const info = h('div', 'pc-big');
    const btn = h('button', 'pc-tap', 'TAP!');
    const upd = () => (info.textContent = `${Math.max(0, time).toFixed(1)}s · ${taps} taps`);
    btn.onpointerdown = () => {
      if (!fin) {
        taps++;
        upd();
      }
    };
    box.append(info, btn);
    upd();
    return {
      tick(dt) {
        if (fin) return;
        time -= dt;
        upd();
        if (time <= 0) {
          fin = true;
          done(clamp(Math.round((taps / 40) * 100), 0, 100), `${taps} taps`);
        }
      },
    };
  },
};

// ---------- 2. Perfect Stop ----------
const perfectStop: Round = {
  title: 'Perfect Stop',
  emoji: '🎯',
  desc: 'Stop the marker inside the green zone. 3 tries, the zone gets smaller.',
  start(box, done) {
    const HALF = [0.08, 0.055, 0.04];
    const SPEED = [0.9, 1.3, 1.8];
    let attempt = 0,
      pos = 0,
      dir = 1,
      center = 0.5,
      wait = 0,
      fin = false;
    const scores: number[] = [];
    const info = h('div', 'pc-big');
    const bar = h('div', 'pc-bar');
    const zone = h('div', 'pc-zone');
    const mark = h('div', 'pc-mark');
    bar.append(zone, mark);
    const btn = h('button', 'pc-tap', 'STOP!');
    box.append(info, bar, btn);
    const setup = () => {
      center = 0.2 + Math.random() * 0.6;
      zone.style.left = `${(center - HALF[attempt]!) * 100}%`;
      zone.style.width = `${HALF[attempt]! * 200}%`;
      pos = 0;
      dir = 1;
      info.textContent = `Try ${attempt + 1} of 3`;
    };
    const stop = () => {
      if (fin || wait > 0) return;
      const err = Math.abs(pos - center);
      const pts =
        err <= HALF[attempt]! ? 100 : Math.max(0, Math.round(100 - (err - HALF[attempt]!) * 260));
      scores.push(pts);
      info.textContent = pts === 100 ? 'Perfect! 🎉' : `${pts} pts`;
      wait = 0.9;
    };
    bar.onpointerdown = stop;
    btn.onpointerdown = stop;
    setup();
    return {
      tick(dt) {
        if (fin) return;
        if (wait > 0) {
          wait -= dt;
          if (wait <= 0) {
            attempt++;
            if (attempt >= 3) {
              fin = true;
              done(Math.round(scores.reduce((a, b) => a + b, 0) / 3), scores.join(' / '));
            } else setup();
          }
          return;
        }
        pos += dir * SPEED[attempt]! * dt;
        if (pos > 1) {
          pos = 1;
          dir = -1;
        } else if (pos < 0) {
          pos = 0;
          dir = 1;
        }
        mark.style.left = `${pos * 100}%`;
      },
    };
  },
};

// ---------- 3. Pattern Memory ----------
const memory: Round = {
  title: 'Blob Memory',
  emoji: '🧠',
  desc: 'Watch the blobs light up, then repeat the pattern. Up to 5 levels.',
  start(box, done) {
    const COLORS = ['#ff4d6d', '#4cc9f0', '#80ed99', '#ffd166'];
    let seq: number[] = [],
      len = 1,
      phase: 'wait' | 'show' | 'input' = 'wait',
      t = 0,
      inputIdx = 0,
      solved = 0,
      fin = false,
      lit = -1;
    const info = h('div', 'pc-big');
    const grid = h('div', 'pc-pads');
    const pads = COLORS.map((c, i) => {
      const p = h('button', 'pc-pad');
      p.style.setProperty('--c', c);
      p.textContent = ['🔴', '🔵', '🟢', '🟡'][i]!;
      p.onpointerdown = () => press(i);
      grid.appendChild(p);
      return p;
    });
    box.append(info, grid);
    const light = (i: number) => {
      lit = i;
      pads.forEach((p, k) => p.classList.toggle('on', k === i));
    };
    const next = () => {
      len++;
      seq = Array.from({ length: len }, () => Math.floor(Math.random() * 4));
      phase = 'show';
      t = 0;
      inputIdx = 0;
      info.textContent = `Level ${solved + 1} of 5 — watch!`;
    };
    const finish = () => {
      fin = true;
      done(Math.round((solved / 5) * 100), `${solved}/5 levels`);
    };
    const press = (i: number) => {
      if (fin || phase !== 'input') return;
      light(i);
      setTimeout(() => light(-1), 150);
      if (seq[inputIdx]! !== i) {
        info.textContent = 'Oops!';
        phase = 'wait';
        t = -9;
        setTimeout(finish, 700);
        return;
      }
      inputIdx++;
      if (inputIdx >= seq.length) {
        solved++;
        if (solved >= 5) {
          phase = 'wait';
          t = -9;
          info.textContent = 'Perfect!';
          setTimeout(finish, 600);
          return;
        }
        phase = 'wait';
        t = 0;
        info.textContent = 'Nice!';
      }
    };
    len = 1;
    next();
    return {
      tick(dt) {
        if (fin) return;
        t += dt;
        if (phase === 'wait' && t > 0.8) next();
        else if (phase === 'show') {
          const STEP = 0.7;
          const idx = Math.floor(t / STEP);
          if (idx >= seq.length) {
            light(-1);
            phase = 'input';
            info.textContent = 'Your turn!';
          } else light(t % STEP < 0.45 ? seq[idx]! : -1);
        }
        void lit;
      },
    };
  },
};

// ---------- 4. Whack-a-Blob ----------
const whack: Round = {
  title: 'Whack-a-Blob',
  emoji: '👾',
  desc: 'Tap the blobs, avoid the bombs! 12 seconds.',
  start(box, done) {
    let time = 12,
      spawnT = 0.3,
      hits = 0,
      bombs = 0,
      fin = false;
    const info = h('div', 'pc-big');
    const grid = h('div', 'pc-holes');
    type Hole = { el: HTMLButtonElement; type: '' | 'blob' | 'bomb'; ttl: number };
    const holes: Hole[] = Array.from({ length: 9 }, () => {
      const el = h('button', 'pc-hole') as HTMLButtonElement;
      const hole: Hole = { el, type: '', ttl: 0 };
      el.onpointerdown = () => {
        if (fin || !hole.type) return;
        if (hole.type === 'blob') hits++;
        else bombs++;
        clear(hole);
        upd();
      };
      grid.appendChild(el);
      return hole;
    });
    const clear = (hole: Hole) => {
      hole.type = '';
      hole.el.textContent = '';
      hole.el.classList.remove('up');
    };
    const upd = () =>
      (info.textContent = `${Math.max(0, time).toFixed(1)}s · ✅ ${hits}  💥 ${bombs}`);
    box.append(info, grid);
    upd();
    return {
      tick(dt) {
        if (fin) return;
        time -= dt;
        spawnT -= dt;
        holes.forEach((hl) => {
          if (hl.type && (hl.ttl -= dt) <= 0) clear(hl);
        });
        if (spawnT <= 0) {
          const empty = holes.filter((x) => !x.type);
          if (empty.length) {
            const hl = empty[Math.floor(Math.random() * empty.length)]!;
            hl.type = Math.random() < 0.8 ? 'blob' : 'bomb';
            hl.ttl = hl.type === 'blob' ? 1.0 : 1.3;
            hl.el.textContent = hl.type === 'blob' ? '👾' : '💣';
            hl.el.classList.add('up');
          }
          spawnT = 0.35 + 0.3 * (time / 12);
        }
        upd();
        if (time <= 0) {
          fin = true;
          done(
            clamp(Math.round((hits * 100) / 14 - bombs * 15), 0, 100),
            `${hits} blobs, ${bombs} bombs`,
          );
        }
      },
    };
  },
};

// ---------- 5. Quick Draw ----------
const quickDraw: Round = {
  title: 'Quick Draw',
  emoji: '⚡',
  desc: "Wait for the screen to turn green, then tap instantly. 3 tries. Don't jump the gun!",
  start(box, done) {
    let attempt = 0,
      state: 'wait' | 'go' | 'result' = 'wait',
      t = 0,
      delay = 0,
      fin = false,
      resultT = 0;
    const scores: number[] = [];
    const info = h('div', 'pc-big');
    const pad = h('button', 'pc-react');
    box.append(info, pad);
    const arm = () => {
      state = 'wait';
      t = 0;
      delay = 1.2 + Math.random() * 2;
      pad.className = 'pc-react wait';
      pad.textContent = 'Wait for green…';
      info.textContent = `Try ${attempt + 1} of 3`;
    };
    const show = (pts: number, text: string) => {
      scores.push(pts);
      state = 'result';
      resultT = 1.1;
      pad.className = 'pc-react';
      pad.textContent = text;
    };
    pad.onpointerdown = () => {
      if (fin) return;
      if (state === 'wait') show(0, 'Too soon! 0 pts');
      else if (state === 'go') {
        const ms = Math.round(t * 1000);
        show(clamp(Math.round(100 - (ms - 200) / 4), 0, 100), `${ms} ms`);
      }
    };
    arm();
    return {
      tick(dt) {
        if (fin) return;
        t += dt;
        if (state === 'wait' && t >= delay) {
          state = 'go';
          t = 0;
          pad.className = 'pc-react go';
          pad.textContent = 'TAP NOW!';
        } else if (state === 'go' && t > 1.5) show(0, 'Too slow! 0 pts');
        else if (state === 'result') {
          resultT -= dt;
          if (resultT <= 0) {
            attempt++;
            if (attempt >= 3) {
              fin = true;
              done(Math.round(scores.reduce((a, b) => a + b, 0) / 3), scores.join(' / '));
            } else arm();
          }
        }
      },
    };
  },
};

const ROUNDS = [tapRush, perfectStop, memory, whack, quickDraw];

const CSS = `
.pc-root{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:16px;padding:16px;text-align:center;font-family:'Segoe UI',sans-serif;color:#fff;user-select:none;touch-action:manipulation;overflow:auto}
.pc-emoji{font-size:4.5rem}
.pc-h{font-size:1.7rem;font-weight:900;color:#ffd166;margin:0}
.pc-p{max-width:420px;margin:0;color:#d7d2ff}
.pc-big{font-size:1.4rem;font-weight:800;min-height:1.8rem}
.pc-btn,.pc-tap,.pc-react{font:inherit;font-weight:900;color:#fff;border:0;cursor:pointer}
.pc-btn{padding:12px 32px;border-radius:14px;background:linear-gradient(#4ade80,#16a34a);font-size:1.2rem;box-shadow:0 4px 0 rgba(0,0,0,.3)}
.pc-tap{width:min(260px,70vw);height:min(260px,70vw);max-height:42vh;max-width:42vh;border-radius:50%;font-size:2.2rem;background:radial-gradient(circle at 35% 30%,#ffd54a,#ff7a00);box-shadow:0 8px 0 #8a3f00,0 0 30px #ff9f1c88}
.pc-tap:active{transform:translateY(5px);box-shadow:0 3px 0 #8a3f00}
.pc-bar{position:relative;width:min(520px,88%);height:46px;background:rgba(255,255,255,.14);border:2px solid rgba(255,255,255,.4);border-radius:23px;overflow:hidden;cursor:pointer}
.pc-zone{position:absolute;top:0;bottom:0;background:#22c55e;opacity:.85}
.pc-mark{position:absolute;top:-2px;bottom:-2px;width:8px;margin-left:-4px;background:#fff;border-radius:4px;box-shadow:0 0 10px #fff}
.pc-pads{display:grid;grid-template-columns:1fr 1fr;gap:12px;width:min(320px,80%)}
.pc-pad{aspect-ratio:1;border:0;border-radius:22px;background:var(--c);opacity:.45;font-size:2.4rem;cursor:pointer;transition:transform .08s,opacity .08s}
.pc-pad.on{opacity:1;transform:scale(1.07);box-shadow:0 0 28px var(--c)}
.pc-holes{display:grid;grid-template-columns:repeat(3,1fr);gap:12px;width:min(330px,86%)}
.pc-hole{aspect-ratio:1;border:0;border-radius:50%;background:radial-gradient(#3a2a18,#1d1409);box-shadow:inset 0 6px 10px #000a;font-size:2.4rem;cursor:pointer;display:grid;place-items:center}
.pc-hole.up{background:radial-gradient(#5a4326,#2c1f10);animation:pc-up .12s}
.pc-react{width:min(480px,88%);height:min(240px,34vh);border-radius:22px;font-size:1.7rem;background:#3b3566}
.pc-react.wait{background:#b91c1c}
.pc-react.go{background:#16a34a;box-shadow:0 0 36px #4ade80}
.pc-result{font-size:1.2rem;font-weight:800;background:rgba(0,0,0,.35);border-radius:12px;padding:8px 18px}
.pc-sub{color:#b9b2ee;font-size:.95rem}
@keyframes pc-up{from{transform:scale(.6)}to{transform:none}}
`;

export const mountPartyChallenge: GameMount = (el, cb) => {
  const style = document.createElement('style');
  style.textContent = CSS;
  const root = h('div', 'pc-root');
  el.append(style, root);

  let idx = 0;
  let total = 0;
  let paused = false;
  let destroyed = false;
  let cur: { tick: (dt: number) => void } | null = null;
  let last = performance.now();

  const info = () => cb.onInfo(`Round ${Math.min(idx + 1, ROUNDS.length)}/${ROUNDS.length}`);

  const screen = (resultText: string | null) => {
    cur = null;
    root.innerHTML = '';
    if (resultText)
      root.append(
        h('div', 'pc-result', resultText),
        h('div', 'pc-sub', `Total: ${total} / ${ROUNDS.length * 100}`),
      );
    if (idx >= ROUNDS.length) {
      const b = h('button', 'pc-btn', 'See results ▶');
      b.onclick = () => {
        if (paused || destroyed) return;
        const won = total >= WIN_TOTAL;
        cb.onEnd({
          won,
          score: total * SCORE_MULT,
          coins: Math.floor((total * SCORE_MULT) / 10) + (won ? 150 : 0),
        });
      };
      root.append(b);
      return;
    }
    const r = ROUNDS[idx]!;
    const b = h('button', 'pc-btn', resultText ? 'Next round ▶' : 'Start ▶');
    b.onclick = () => {
      if (!paused && !destroyed) play();
    };
    root.append(
      h('div', 'pc-emoji', r.emoji),
      h('h2', 'pc-h', `Round ${idx + 1}: ${r.title}`),
      h('p', 'pc-p', r.desc),
      b,
    );
    info();
  };

  const play = () => {
    root.innerHTML = '';
    const r = ROUNDS[idx]!;
    root.append(h('div', 'pc-sub', `Round ${idx + 1}/${ROUNDS.length} · ${r.title}`));
    const box = h('div');
    box.style.cssText = 'display:flex;flex-direction:column;align-items:center;gap:16px;width:100%';
    root.append(box);
    last = performance.now();
    cur = r.start(box, (score, label) => {
      total += score;
      cb.onScore(total * SCORE_MULT);
      const title = r.title;
      idx++;
      setTimeout(() => !destroyed && screen(`${title}: ${score} pts (${label})`), 500);
      cur = null;
    });
  };

  const timer = setInterval(() => {
    const now = performance.now();
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    if (!paused && cur) cur.tick(dt);
  }, 33);

  screen(null);

  return {
    destroy: () => {
      destroyed = true;
      clearInterval(timer);
      root.remove();
      style.remove();
    },
    pause: () => {
      paused = true;
    },
    resume: () => {
      paused = false;
      last = performance.now();
    },
  };
};
