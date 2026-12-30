import * as THREE from 'three';
import type { GameMount } from '../types';

const LANES = [-2.4, 0, 2.4];
const GOAL = 1000; // metres
const SPAWN_Z = -150;
const LIVES = 3;

export const mountSkyRunner: GameMount = (el, cb) => {
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.domElement.style.width = '100%';
  renderer.domElement.style.height = '100%';
  el.appendChild(renderer.domElement);

  const sky = new THREE.Color(0x8fd3ff);
  const scene = new THREE.Scene();
  scene.background = sky;
  scene.fog = new THREE.Fog(sky, 40, 140);
  const camera = new THREE.PerspectiveCamera(60, 1, 0.1, 300);
  camera.position.set(0, 4.4, 7.5);
  camera.lookAt(0, 1.2, -8);

  scene.add(new THREE.HemisphereLight(0xffffff, 0x6b8e5a, 1.1));
  const sun = new THREE.DirectionalLight(0xfff2cc, 1.6);
  sun.position.set(6, 12, 8);
  scene.add(sun);

  const std = (color: number) => new THREE.MeshStandardMaterial({ color, roughness: 0.8 });

  // ----- path -----
  const path = new THREE.Mesh(new THREE.BoxGeometry(8, 0.5, 400), std(0xc2a27a));
  path.position.set(0, -0.25, -170);
  scene.add(path);
  for (const x of [-4.1, 4.1]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.5, 400), std(0x8d6e4b));
    rail.position.set(x, 0.1, -170);
    scene.add(rail);
  }
  const dashGeo = new THREE.BoxGeometry(0.12, 0.02, 2.5);
  const dashMat = new THREE.MeshBasicMaterial({ color: 0xf5e6c8 });
  const dashes: THREE.Mesh[] = [];
  for (const x of [-1.2, 1.2]) {
    for (let i = 0; i < 30; i++) {
      const d = new THREE.Mesh(dashGeo, dashMat);
      d.position.set(x, 0.02, 8 - i * 8);
      scene.add(d);
      dashes.push(d);
    }
  }

  // ----- floating islands & clouds (scenery) -----
  const scenery: THREE.Object3D[] = [];
  const grassMat = std(0x6abf4b);
  const rockMat = std(0x8a7560);
  const trunkMat = std(0x7a4f2a);
  const leafMat = std(0x2f9e44);
  for (let i = 0; i < 22; i++) {
    const g = new THREE.Group();
    const w = 4 + Math.random() * 6;
    const top = new THREE.Mesh(new THREE.CylinderGeometry(w, w * 0.9, 0.8, 8), grassMat);
    const under = new THREE.Mesh(new THREE.ConeGeometry(w * 0.9, w * 0.9, 8), rockMat);
    under.rotation.x = Math.PI;
    under.position.y = -0.4 - w * 0.45;
    g.add(top, under);
    if (Math.random() < 0.7) {
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.3, 1.6, 6), trunkMat);
      trunk.position.set(w * 0.25, 1.2, 0);
      const leaves = new THREE.Mesh(new THREE.ConeGeometry(1.2, 2.6, 7), leafMat);
      leaves.position.set(w * 0.25, 3, 0);
      g.add(trunk, leaves);
    }
    const side = i % 2 === 0 ? -1 : 1;
    g.position.set(side * (12 + Math.random() * 25), -3 - Math.random() * 6, -i * 9 + 10);
    scene.add(g);
    scenery.push(g);
  }
  const cloudMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.85,
  });
  for (let i = 0; i < 14; i++) {
    const c = new THREE.Group();
    for (let k = 0; k < 4; k++) {
      const p = new THREE.Mesh(
        new THREE.SphereGeometry(1.6 + Math.random() * 1.4, 10, 8),
        cloudMat,
      );
      p.position.set(k * 2 - 3, Math.random(), Math.random());
      c.add(p);
    }
    c.position.set((Math.random() - 0.5) * 90, 10 + Math.random() * 14, -i * 14 + 10);
    scene.add(c);
    scenery.push(c);
  }
  // distant castle (static, ignores fog)
  const castle = new THREE.Group();
  const castleMat = new THREE.MeshBasicMaterial({ color: 0x8b6fd6, fog: false });
  const roofMat = new THREE.MeshBasicMaterial({ color: 0xff7aa8, fog: false });
  for (const [x, h] of [
    [-6, 14],
    [0, 20],
    [6, 14],
  ] as const) {
    const tower = new THREE.Mesh(new THREE.BoxGeometry(4, h, 4), castleMat);
    tower.position.set(x, h / 2, 0);
    const roof = new THREE.Mesh(new THREE.ConeGeometry(3.2, 6, 6), roofMat);
    roof.position.set(x, h + 3, 0);
    castle.add(tower, roof);
  }
  castle.position.set(0, 0, -240);
  scene.add(castle);

  // ----- player -----
  const player = new THREE.Group();
  const skin = std(0xf1c27d);
  const shirt = std(0xd62839);
  const pants = std(0x1d2a44);
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.9, 1.1, 0.5), shirt);
  body.position.y = 1.55;
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.34, 16, 12), skin);
  head.position.y = 2.4;
  const hair = new THREE.Mesh(
    new THREE.SphereGeometry(0.37, 16, 12, 0, Math.PI * 2, 0, Math.PI / 2),
    std(0x3b2314),
  );
  hair.position.y = 2.45;
  const pack = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.8, 0.3), std(0x222222));
  pack.position.set(0, 1.6, 0.35);
  const limb = (geo: THREE.BufferGeometry, mat: THREE.Material, x: number, y: number) => {
    const pivot = new THREE.Group();
    pivot.position.set(x, y, 0);
    const m = new THREE.Mesh(geo, mat);
    m.position.y = -0.45;
    pivot.add(m);
    return pivot;
  };
  const legGeo = new THREE.BoxGeometry(0.32, 0.95, 0.35);
  const armGeo = new THREE.BoxGeometry(0.26, 0.85, 0.26);
  const legL = limb(legGeo, pants, -0.22, 1.0);
  const legR = limb(legGeo, pants, 0.22, 1.0);
  const armL = limb(armGeo, shirt, -0.62, 2.05);
  const armR = limb(armGeo, shirt, 0.62, 2.05);
  player.add(body, head, hair, pack, legL, legR, armL, armR);
  scene.add(player);

  // ----- obstacles & coins -----
  const crateGeo = new THREE.BoxGeometry(1.7, 1.5, 1.7);
  const crateMat = std(0xb5772f);
  const coinGeo = new THREE.CylinderGeometry(0.45, 0.45, 0.12, 20);
  coinGeo.rotateX(Math.PI / 2);
  const coinMat = new THREE.MeshStandardMaterial({
    color: 0xffd23f,
    metalness: 0.6,
    roughness: 0.3,
    emissive: 0x6b4a00,
  });
  type Item = THREE.Mesh & { lane: number };
  let crates: Item[] = [];
  let coins: Item[] = [];

  const addItem = (kind: 'crate' | 'coin', lane: number, z: number) => {
    const m = new THREE.Mesh(
      kind === 'crate' ? crateGeo : coinGeo,
      kind === 'crate' ? crateMat : coinMat,
    ) as unknown as Item;
    m.lane = lane;
    m.position.set(LANES[lane]!, kind === 'crate' ? 0.75 : 1.1, z);
    scene.add(m);
    (kind === 'crate' ? crates : coins).push(m);
  };

  // ----- state -----
  let lane = 1;
  let py = 0;
  let vy = 0;
  let distance = 0;
  let coinCount = 0;
  let lives = LIVES;
  let invuln = 0;
  let spawnGap = 10;
  let paused = false;
  let ended = false;
  let t = 0;
  let raf = 0;
  let last = performance.now();

  const report = () => {
    cb.onScore(coinCount * 10 + Math.floor(distance));
    cb.onInfo(
      `${'♥'.repeat(lives)}${'♡'.repeat(LIVES - lives)}  ·  🪙 ${coinCount}  ·  ${Math.floor(distance)}/${GOAL} m`,
    );
  };
  report();

  const finish = (won: boolean) => {
    if (ended) return;
    ended = true;
    const score = coinCount * 10 + Math.floor(distance);
    setTimeout(() => cb.onEnd({ won, score, coins: coinCount * 5 + (won ? 200 : 0) }), 400);
  };

  const spawn = () => {
    const roll = Math.random();
    if (roll < 0.55) {
      const a = Math.floor(Math.random() * 3);
      addItem('crate', a, SPAWN_Z);
      if (Math.random() < 0.4)
        addItem('crate', (a + 1 + Math.floor(Math.random() * 2)) % 3, SPAWN_Z); // always leaves a free lane
    } else {
      const a = Math.floor(Math.random() * 3);
      for (let i = 0; i < 5; i++) addItem('coin', a, SPAWN_Z - i * 3);
    }
  };

  const moveLane = (d: number) => {
    if (!paused && !ended) lane = Math.max(0, Math.min(2, lane + d));
  };
  const jump = () => {
    if (!paused && !ended && py <= 0.001) vy = 11.5;
  };

  const onKey = (e: KeyboardEvent) => {
    if (['ArrowLeft', 'a', 'A'].includes(e.key)) moveLane(-1);
    else if (['ArrowRight', 'd', 'D'].includes(e.key)) moveLane(1);
    else if (['ArrowUp', 'w', 'W', ' '].includes(e.key)) {
      jump();
      e.preventDefault();
    }
  };
  window.addEventListener('keydown', onKey);

  let touch: { x: number; y: number } | null = null;
  const onTouchStart = (e: PointerEvent) => {
    touch = { x: e.clientX, y: e.clientY };
  };
  const onTouchEnd = (e: PointerEvent) => {
    if (!touch) return;
    const dx = e.clientX - touch.x;
    const dy = e.clientY - touch.y;
    touch = null;
    if (Math.abs(dx) > 30 && Math.abs(dx) > Math.abs(dy)) moveLane(Math.sign(dx));
    else if (dy < -30 || (Math.abs(dx) < 10 && Math.abs(dy) < 10)) jump();
  };
  renderer.domElement.addEventListener('pointerdown', onTouchStart);
  renderer.domElement.addEventListener('pointerup', onTouchEnd);

  // ----- loop -----
  const step = (dt: number) => {
    t += dt;
    const speed = 16 + Math.min(distance / 60, 14);
    const dz = speed * dt;
    if (!ended) distance += dz * 0.5;

    // physics
    vy -= 32 * dt;
    py = Math.max(0, py + vy * dt);
    if (py === 0 && vy < 0) vy = 0;
    player.position.x += (LANES[lane]! - player.position.x) * Math.min(1, dt * 14);
    player.position.y = py;
    const swing = ended ? 0 : Math.sin(t * 14) * (py > 0.01 ? 0.3 : 0.9);
    legL.rotation.x = swing;
    legR.rotation.x = -swing;
    armL.rotation.x = -swing;
    armR.rotation.x = swing;
    body.rotation.z = (LANES[lane]! - player.position.x) * 0.08;
    invuln = Math.max(0, invuln - dt);
    player.visible = invuln <= 0 || Math.floor(t * 12) % 2 === 0;

    // world scroll
    dashes.forEach((d) => {
      d.position.z += dz;
      if (d.position.z > 10) d.position.z -= 240;
    });
    scenery.forEach((s) => {
      s.position.z += dz * 0.6;
      if (s.position.z > 20) s.position.z -= 220;
    });
    crates.forEach((c) => {
      c.position.z += dz;
    });
    coins.forEach((c) => {
      c.position.z += dz;
      c.rotation.y += dt * 4;
    });

    spawnGap -= dz;
    if (spawnGap <= 0 && !ended) {
      spawn();
      spawnGap = 16 + Math.random() * 10;
    }

    // collisions
    coins = coins.filter((c) => {
      const hit =
        Math.abs(c.position.z) < 1 && Math.abs(c.position.x - player.position.x) < 1.1 && py < 2.4;
      if (hit) {
        coinCount++;
        scene.remove(c);
        report();
        return false;
      }
      if (c.position.z > 8) {
        scene.remove(c);
        return false;
      }
      return true;
    });
    crates = crates.filter((c) => {
      const hit =
        Math.abs(c.position.z) < 1.1 &&
        Math.abs(c.position.x - player.position.x) < 1.2 &&
        py < 1.4;
      if (hit && invuln <= 0 && !ended) {
        lives--;
        invuln = 1.6;
        report();
        if (lives <= 0) finish(false);
      }
      if (c.position.z > 8) {
        scene.remove(c);
        return false;
      }
      return true;
    });

    if (!ended) {
      report();
      if (distance >= GOAL) finish(true);
    }
    camera.position.x += (player.position.x * 0.4 - camera.position.x) * Math.min(1, dt * 5);
  };

  const frame = (now: number) => {
    raf = requestAnimationFrame(frame);
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (!paused) step(dt);
    renderer.render(scene, camera);
  };

  const resize = () => {
    const w = el.clientWidth || 1;
    const h = el.clientHeight || 1;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.fov = w / h < 0.8 ? 75 : 60;
    camera.updateProjectionMatrix();
  };
  const ro = new ResizeObserver(resize);
  ro.observe(el);
  resize();
  raf = requestAnimationFrame(frame);

  return {
    destroy: () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      window.removeEventListener('keydown', onKey);
      renderer.domElement.removeEventListener('pointerdown', onTouchStart);
      renderer.domElement.removeEventListener('pointerup', onTouchEnd);
      scene.traverse((o) => {
        const m = o as THREE.Mesh;
        m.geometry?.dispose?.();
      });
      renderer.dispose();
      renderer.forceContextLoss();
      renderer.domElement.remove();
    },
    pause: () => {
      paused = true;
    },
    resume: () => {
      paused = false;
      last = performance.now();
    },
    control: (a) => (a === 'left' ? moveLane(-1) : a === 'right' ? moveLane(1) : jump()),
  };
};
