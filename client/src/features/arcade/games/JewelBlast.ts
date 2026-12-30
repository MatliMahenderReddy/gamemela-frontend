import Phaser from 'phaser';
import type { GameCallbacks, GameMount } from '../types';

const COLS = 7;
const ROWS = 7;
const TYPES = 6;
const MOVES = 20;
const TARGET = 1000;
const COLORS = [0xff4d6d, 0x4cc9f0, 0x80ed99, 0xffd166, 0xc77dff, 0xff9f1c];
const W = 480;
const H = 640;
const CELL = 62;
const BX = (W - COLS * CELL) / 2;
const BY = 170;

type Cell = { r: number; c: number };
const cx = (c: number) => BX + c * CELL + CELL / 2;
const cy = (r: number) => BY + r * CELL + CELL / 2;

class JewelScene extends Phaser.Scene {
  private grid: number[][] = [];
  private sprites: (Phaser.GameObjects.Image | null)[][] = [];
  private busy = false;
  private ended = false;
  private score = 0;
  private moves = MOVES;
  private selected: Cell | null = null;
  private dragStart: { x: number; y: number; cell: Cell } | null = null;
  private selBox!: Phaser.GameObjects.Graphics;
  private movesText!: Phaser.GameObjects.Text;
  private scoreText!: Phaser.GameObjects.Text;

  constructor(private cb: GameCallbacks) {
    super('jewel');
  }

  create() {
    this.makeTextures();

    const hud = this.add.graphics();
    hud.fillStyle(0x000000, 0.35);
    hud.fillRoundedRect(BX, 24, COLS * CELL, 110, 18);
    hud.fillRoundedRect(BX, BY - 12, COLS * CELL, ROWS * CELL + 24, 18);
    const label = { fontFamily: 'Segoe UI, sans-serif', fontSize: '16px', color: '#b9b2ee' };
    const big = {
      fontFamily: 'Segoe UI, sans-serif',
      fontSize: '38px',
      color: '#ffffff',
      fontStyle: 'bold',
    };
    this.add.text(BX + 70, 40, 'MOVES', label).setOrigin(0.5, 0);
    this.add.text(W / 2, 40, 'TARGET', label).setOrigin(0.5, 0);
    this.add.text(BX + COLS * CELL - 70, 40, 'SCORE', label).setOrigin(0.5, 0);
    this.movesText = this.add.text(BX + 70, 66, String(MOVES), big).setOrigin(0.5, 0);
    this.add.text(W / 2, 66, String(TARGET), { ...big, color: '#ffd166' }).setOrigin(0.5, 0);
    this.scoreText = this.add.text(BX + COLS * CELL - 70, 66, '0', big).setOrigin(0.5, 0);

    this.selBox = this.add.graphics().setDepth(5);
    this.buildBoard();

    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => this.onDown(p));
    this.input.on('pointermove', (p: Phaser.Input.Pointer) => this.onMove(p));
    this.input.on('pointerup', () => {
      this.dragStart = null;
    });
    this.cb.onInfo(`${MOVES} moves left`);
  }

  // ---------- setup ----------
  private makeTextures() {
    for (let t = 0; t < TYPES; t++) {
      const g = this.make.graphics({ x: 0, y: 0 }, false);
      const col = COLORS[t]!;
      const c = 32;
      const s = 25;
      g.fillStyle(col, 1);
      g.lineStyle(3, 0xffffff, 0.85);
      const poly = (pts: { x: number; y: number }[]) => {
        g.fillPoints(pts, true);
        g.strokePoints(pts, true);
      };
      switch (t) {
        case 0:
          g.fillCircle(c, c, s);
          g.strokeCircle(c, c, s);
          break;
        case 1:
          poly([
            { x: c, y: c - s - 2 },
            { x: c + s, y: c },
            { x: c, y: c + s + 2 },
            { x: c - s, y: c },
          ]);
          break;
        case 2:
          poly([
            { x: c, y: c - s },
            { x: c + s, y: c + s - 4 },
            { x: c - s, y: c + s - 4 },
          ]);
          break;
        case 3: {
          const pts = [];
          for (let i = 0; i < 10; i++) {
            const a = -Math.PI / 2 + (i * Math.PI) / 5;
            const rr = i % 2 === 0 ? s + 3 : s * 0.45;
            pts.push({ x: c + Math.cos(a) * rr, y: c + Math.sin(a) * rr });
          }
          poly(pts);
          break;
        }
        case 4: {
          const pts = [];
          for (let i = 0; i < 6; i++) {
            const a = (i * Math.PI) / 3;
            pts.push({ x: c + Math.cos(a) * s, y: c + Math.sin(a) * s });
          }
          poly(pts);
          break;
        }
        default:
          g.fillRoundedRect(c - s + 2, c - s + 2, (s - 2) * 2, (s - 2) * 2, 8);
          g.strokeRoundedRect(c - s + 2, c - s + 2, (s - 2) * 2, (s - 2) * 2, 8);
      }
      g.fillStyle(0xffffff, 0.4);
      g.fillCircle(c - 8, c - 9, 6);
      g.generateTexture(`gem${t}`, 64, 64);
      g.destroy();
    }
  }

  private rand() {
    return Phaser.Math.Between(0, TYPES - 1);
  }

  private buildBoard() {
    this.grid = [];
    for (let r = 0; r < ROWS; r++) {
      this.grid[r] = [];
      for (let c = 0; c < COLS; c++) {
        let t: number;
        do {
          t = this.rand();
        } while (
          (c >= 2 && this.grid[r]![c - 1]! === t && this.grid[r]![c - 2]! === t) ||
          (r >= 2 && this.grid[r - 1]![c]! === t && this.grid[r - 2]![c]! === t)
        );
        this.grid[r]![c] = t;
      }
    }
    this.sprites = this.grid.map((row, r) => row.map((t, c) => this.spawn(t, cx(c), cy(r))));
  }

  private spawn(t: number, x: number, y: number) {
    return this.add.image(x, y, `gem${t}`).setDisplaySize(CELL - 6, CELL - 6);
  }

  // ---------- input ----------
  private cellAt(x: number, y: number): Cell | null {
    const c = Math.floor((x - BX) / CELL);
    const r = Math.floor((y - BY) / CELL);
    return r >= 0 && r < ROWS && c >= 0 && c < COLS ? { r, c } : null;
  }

  private adjacent(a: Cell, b: Cell) {
    return Math.abs(a.r - b.r) + Math.abs(a.c - b.c) === 1;
  }

  private drawSelection() {
    this.selBox.clear();
    if (!this.selected) return;
    this.selBox.lineStyle(4, 0xffffff, 1);
    this.selBox.strokeRoundedRect(
      BX + this.selected.c * CELL + 2,
      BY + this.selected.r * CELL + 2,
      CELL - 4,
      CELL - 4,
      10,
    );
  }

  private onDown(p: Phaser.Input.Pointer) {
    if (this.busy || this.ended) return;
    const cell = this.cellAt(p.x, p.y);
    if (!cell) return;
    if (this.selected && this.adjacent(this.selected, cell)) {
      const a = this.selected;
      this.selected = null;
      this.drawSelection();
      void this.trySwap(a, cell);
      return;
    }
    this.selected = cell;
    this.dragStart = { x: p.x, y: p.y, cell };
    this.drawSelection();
  }

  private onMove(p: Phaser.Input.Pointer) {
    if (!this.dragStart || !p.isDown || this.busy || this.ended) return;
    const dx = p.x - this.dragStart.x;
    const dy = p.y - this.dragStart.y;
    if (Math.hypot(dx, dy) < CELL * 0.4) return;
    const from = this.dragStart.cell;
    const to: Cell =
      Math.abs(dx) > Math.abs(dy)
        ? { r: from.r, c: from.c + Math.sign(dx) }
        : { r: from.r + Math.sign(dy), c: from.c };
    this.dragStart = null;
    this.selected = null;
    this.drawSelection();
    if (to.r >= 0 && to.r < ROWS && to.c >= 0 && to.c < COLS) void this.trySwap(from, to);
  }

  // ---------- game logic ----------
  private tween(config: Phaser.Types.Tweens.TweenBuilderConfig) {
    return new Promise<void>((res) => this.tweens.add({ ...config, onComplete: () => res() }));
  }

  private swapCells(a: Cell, b: Cell) {
    const ga = this.grid[a.r]![a.c]!;
    this.grid[a.r]![a.c] = this.grid[b.r]![b.c]!;
    this.grid[b.r]![b.c] = ga;
    const sa = this.sprites[a.r]![a.c]!;
    this.sprites[a.r]![a.c] = this.sprites[b.r]![b.c]!;
    this.sprites[b.r]![b.c] = sa;
    const move = (cell: Cell) => {
      const s = this.sprites[cell.r]![cell.c]!;
      return s
        ? this.tween({
            targets: s,
            x: cx(cell.c),
            y: cy(cell.r),
            duration: 160,
            ease: 'Quad.easeInOut',
          })
        : Promise.resolve();
    };
    return Promise.all([move(a), move(b)]);
  }

  private findMatches(): Set<number> {
    const out = new Set<number>();
    const g = this.grid;
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS - 2; c++) {
        const t = g[r]![c]!;
        if (t >= 0 && t === g[r]![c + 1]! && t === g[r]![c + 2]!)
          [0, 1, 2].forEach((i) => out.add(r * COLS + c + i));
      }
    }
    for (let c = 0; c < COLS; c++) {
      for (let r = 0; r < ROWS - 2; r++) {
        const t = g[r]![c]!;
        if (t >= 0 && t === g[r + 1]![c]! && t === g[r + 2]![c]!)
          [0, 1, 2].forEach((i) => out.add((r + i) * COLS + c));
      }
    }
    return out;
  }

  private async trySwap(a: Cell, b: Cell) {
    this.busy = true;
    await this.swapCells(a, b);
    if (this.findMatches().size === 0) {
      await this.swapCells(a, b);
      this.busy = false;
      return;
    }
    this.moves--;
    this.movesText.setText(String(this.moves));
    this.cb.onInfo(`${this.moves} moves left`);
    await this.resolveBoard();

    if (this.score >= TARGET || this.moves <= 0) {
      this.ended = true;
      const won = this.score >= TARGET;
      await new Promise((r) => setTimeout(r, 500));
      this.cb.onEnd({
        won,
        score: this.score,
        coins: Math.floor(this.score / 10) + (won ? 200 : 0),
      });
      return;
    }
    if (!this.hasMoves()) this.reshuffle();
    this.busy = false;
  }

  private async resolveBoard() {
    let combo = 0;
    for (;;) {
      const matches = this.findMatches();
      if (matches.size === 0) break;
      combo++;
      const pts = matches.size * 10 * combo;
      this.score += pts;
      this.scoreText.setText(String(this.score));
      this.cb.onScore(this.score);

      let sx = 0,
        sy = 0;
      const pops: Promise<void>[] = [];
      matches.forEach((k) => {
        const r = Math.floor(k / COLS);
        const c = k % COLS;
        const s = this.sprites[r]![c]!;
        this.sprites[r]![c] = null;
        this.grid[r]![c] = -1;
        sx += cx(c);
        sy += cy(r);
        if (s)
          pops.push(
            this.tween({
              targets: s,
              scale: 0,
              alpha: 0,
              angle: 90,
              duration: 200,
              ease: 'Back.easeIn',
            }).then(() => s.destroy()),
          );
      });
      const txt = this.add
        .text(sx / matches.size, sy / matches.size, `+${pts}${combo > 1 ? `  x${combo}` : ''}`, {
          fontFamily: 'Segoe UI, sans-serif',
          fontSize: '26px',
          color: '#fff3b0',
          fontStyle: 'bold',
          stroke: '#5b21b6',
          strokeThickness: 5,
        })
        .setOrigin(0.5)
        .setDepth(10);
      void this.tween({ targets: txt, y: txt.y - 50, alpha: 0, duration: 700 }).then(() =>
        txt.destroy(),
      );
      await Promise.all(pops);
      await this.collapse();
    }
  }

  private collapse() {
    const moves: Promise<void>[] = [];
    for (let c = 0; c < COLS; c++) {
      let write = ROWS - 1;
      for (let r = ROWS - 1; r >= 0; r--) {
        if (this.grid[r]![c]! < 0) continue;
        if (r !== write) {
          this.grid[write]![c] = this.grid[r]![c]!;
          this.sprites[write]![c] = this.sprites[r]![c]!;
          this.grid[r]![c] = -1;
          this.sprites[r]![c] = null;
          moves.push(
            this.tween({
              targets: this.sprites[write]![c]!,
              y: cy(write),
              duration: 90 + (write - r) * 60,
              ease: 'Quad.easeIn',
            }),
          );
        }
        write--;
      }
      for (let r = write; r >= 0; r--) {
        const t = this.rand();
        this.grid[r]![c] = t;
        const s = this.spawn(t, cx(c), cy(r - (write + 1)) - CELL);
        this.sprites[r]![c] = s;
        moves.push(
          this.tween({
            targets: s,
            y: cy(r),
            duration: 160 + (write - r) * 60,
            ease: 'Quad.easeIn',
          }),
        );
      }
    }
    return Promise.all(moves);
  }

  private hasMoves(): boolean {
    const swap = (a: Cell, b: Cell) => {
      const t = this.grid[a.r]![a.c]!;
      this.grid[a.r]![a.c] = this.grid[b.r]![b.c]!;
      this.grid[b.r]![b.c] = t;
    };
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        for (const [dr, dc] of [
          [0, 1],
          [1, 0],
        ] as [number, number][]) {
          const a = { r, c },
            b = { r: r + dr, c: c + dc };
          if (b.r >= ROWS || b.c >= COLS) continue;
          swap(a, b);
          const ok = this.findMatches().size > 0;
          swap(a, b);
          if (ok) return true;
        }
      }
    }
    return false;
  }

  private reshuffle() {
    do {
      for (let r = 0; r < ROWS; r++) {
        for (let c = 0; c < COLS; c++) {
          let t: number;
          do {
            t = this.rand();
          } while (
            (c >= 2 && this.grid[r]![c - 1]! === t && this.grid[r]![c - 2]! === t) ||
            (r >= 2 && this.grid[r - 1]![c]! === t && this.grid[r - 2]![c]! === t)
          );
          this.grid[r]![c] = t;
        }
      }
    } while (!this.hasMoves());
    this.sprites.forEach((row, r) =>
      row.forEach((s, c) => s?.setTexture(`gem${this.grid[r]![c]!}`)),
    );
  }
}

export const mountJewelBlast: GameMount = (el, cb) => {
  const scene = new JewelScene(cb);
  const game = new Phaser.Game({
    type: Phaser.AUTO,
    parent: el,
    width: W,
    height: H,
    transparent: true,
    scene,
    scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
    audio: { noAudio: true },
  });
  return {
    destroy: () => game.destroy(true),
    pause: () => game.scene.pause('jewel'),
    resume: () => game.scene.resume('jewel'),
  };
};
