import * as THREE from 'three';
import type { GameMount } from '../types';

const GOAL = 3000; // metres
const TIME_LIMIT = 60; // seconds
const MAX_SPEED = 72; // m/s (~260 km/h)
const NITRO_SPEED = 100;
const ROAD_HALF = 5.6;
const LANES = [-4.2, -1.4, 1.4, 4.2];

export const mountTurboRacing: GameMount = (el, cb, opts) => {
  // seeded RNG: everyone in a multiplayer room gets the exact same track and traffic
  let rs = (opts?.seed ?? Math.floor(Math.random() * 2 ** 31)) >>> 0;
  const rnd = () => {
    rs = (rs + 0x6d2b79f5) >>> 0;
    let z = rs;
    z = Math.imul(z ^ (z >>> 15), z | 1);
    z ^= z + Math.imul(z ^ (z >>> 7), z | 61);
    return ((z ^ (z >>> 14)) >>> 0) / 4294967296;
  };

  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.domElement.style.width = '100%';
  renderer.domElement.style.height = '100%';
  el.appendChild(renderer.domElement);

  const skyCol = new THREE.Color(0xffb27a);
  const scene = new THREE.Scene();
  scene.background = skyCol;
  scene.fog = new THREE.Fog(skyCol, 50, 170);
  const camera = new THREE.PerspectiveCamera(65, 1, 0.1, 300);
  camera.position.set(0, 3.6, 8);

  scene.add(new THREE.HemisphereLight(0xffe2c0, 0x7a6a50, 1.2));
  const sun = new THREE.DirectionalLight(0xfff0d0, 1.5);
  sun.position.set(-8, 14, 6);
  scene.add(sun);

  const std = (color: number, extra: THREE.MeshStandardMaterialParameters = {}) =>
    new THREE.MeshStandardMaterial({ color, roughness: 0.7, ...extra });

  // ground + road
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(400, 500), std(0xc9a56a));
  ground.rotation.x = -Math.PI / 2;
  ground.position.set(0, -0.05, -200);
  scene.add(ground);
  const road = new THREE.Mesh(new THREE.BoxGeometry(ROAD_HALF * 2 + 1, 0.2, 500), std(0x3a3a44));
  road.position.set(0, -0.1, -200);
  scene.add(road);
  for (const x of [-ROAD_HALF - 0.2, ROAD_HALF + 0.2]) {
    const edge = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.22, 500), std(0xffffff));
    edge.position.set(x, -0.08, -200);
    scene.add(edge);
  }

  const dashGeo = new THREE.BoxGeometry(0.14, 0.02, 3);
  const dashMat = new THREE.MeshBasicMaterial({ color: 0xf5f0d0 });
  const scroll: THREE.Object3D[] = [];
  for (const x of [-2.8, 0, 2.8]) {
    for (let i = 0; i < 28; i++) {
      const d = new THREE.Mesh(dashGeo, dashMat);
      d.position.set(x, 0.02, 10 - i * 8);
      scene.add(d);
      scroll.push(d);
    }
  }
  // roadside props (cacti / posts / signs)
  const cactusMat = std(0x3f8f4a);
  const postMat = std(0xdddddd);
  const rockMat = std(0x9c7b52);
  const props: THREE.Object3D[] = [];
  for (let i = 0; i < 60; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    const g = new THREE.Group();
    const r = Math.random();
    if (r < 0.4) {
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.4, 3, 8), cactusMat);
      trunk.position.y = 1.5;
      const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 1.2, 8), cactusMat);
      arm.position.set(0.6, 2, 0);
      g.add(trunk, arm);
    } else if (r < 0.75) {
      const rock = new THREE.Mesh(
        new THREE.DodecahedronGeometry(0.8 + Math.random() * 1.4),
        rockMat,
      );
      rock.position.y = 0.6;
      g.add(rock);
    } else {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.15, 2, 0.15), postMat);
      post.position.y = 1;
      g.add(post);
    }
    g.position.set(side * (ROAD_HALF + 2 + Math.random() * 28), 0, 10 - i * 4.2);
    scene.add(g);
    props.push(g);
  }
  // mesas on the horizon
  const mesaMat = new THREE.MeshBasicMaterial({ color: 0xb4603c, fog: false });
  for (let i = 0; i < 7; i++) {
    const h = 14 + Math.random() * 18;
    const m = new THREE.Mesh(
      new THREE.CylinderGeometry(8 + Math.random() * 8, 12 + Math.random() * 8, h, 6),
      mesaMat,
    );
    m.position.set(-120 + i * 40 + Math.random() * 20, h / 2, -260);
    scene.add(m);
  }
  const sunDisc = new THREE.Mesh(
    new THREE.CircleGeometry(30, 32),
    new THREE.MeshBasicMaterial({ color: 0xfff1b0, fog: false }),
  );
  sunDisc.position.set(30, 40, -280);
  scene.add(sunDisc);

  // cars
  const wheelGeo = new THREE.CylinderGeometry(0.42, 0.42, 0.35, 14);
  wheelGeo.rotateZ(Math.PI / 2);
  const wheelMat = std(0x111111);
  const glass = std(0x223344, { metalness: 0.6, roughness: 0.2 });
  const makeCar = (color: number, truck = false) => {
    const g = new THREE.Group();
    const bodyMat = std(color, { metalness: 0.5, roughness: 0.35 });
    const len = truck ? 5.6 : 4.2;
    const body = new THREE.Mesh(new THREE.BoxGeometry(2, 0.7, len), bodyMat);
    body.position.y = 0.7;
    g.add(body);
    if (truck) {
      const box = new THREE.Mesh(new THREE.BoxGeometry(2.1, 1.9, 3.4), std(0xe8e8e8));
      box.position.set(0, 1.9, 0.9);
      const cab = new THREE.Mesh(new THREE.BoxGeometry(2, 1.2, 1.3), bodyMat);
      cab.position.set(0, 1.5, -2);
      g.add(box, cab);
    } else {
      const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.6, 2), glass);
      cabin.position.set(0, 1.3, 0.2);
      const spoiler = new THREE.Mesh(new THREE.BoxGeometry(2, 0.1, 0.5), bodyMat);
      spoiler.position.set(0, 1.35, len / 2 - 0.2);
      g.add(cabin, spoiler);
    }
    for (const [x, z] of [
      [-1, -len / 2 + 0.9],
      [1, -len / 2 + 0.9],
      [-1, len / 2 - 0.9],
      [1, len / 2 - 0.9],
    ] as [number, number][]) {
      const w = new THREE.Mesh(wheelGeo, wheelMat);
      w.position.set(x, 0.42, z);
      g.add(w);
    }
    const tl = new THREE.Mesh(
      new THREE.BoxGeometry(1.7, 0.18, 0.05),
      new THREE.MeshBasicMaterial({ color: 0xff2020 }),
    );
    tl.position.set(0, 0.85, len / 2 + 0.02);
    g.add(tl);
    return g;
  };

  const player = makeCar(0xe11d48);
  scene.add(player);
  const flame = new THREE.Mesh(
    new THREE.ConeGeometry(0.4, 2.2, 8),
    new THREE.MeshBasicMaterial({ color: 0x4cc9f0, transparent: true, opacity: 0.85 }),
  );
  flame.rotation.x = -Math.PI / 2;
  flame.position.set(0, 0.7, 4.0);
  flame.visible = false;
  player.add(flame);

  // Track items are deterministic: a car's position along the track at race time T is z0 + speed*T.
  interface Item {
    kind: 'car' | 'orb';
    z0: number;
    lane: number;
    speed: number;
    truck: boolean;
    color: number;
    off: number;
    state: 0 | 1 | 2;
    mesh?: THREE.Object3D;
    passed: boolean;
  }
  const items: Item[] = [];
  const orbGeo = new THREE.SphereGeometry(0.6, 14, 10);
  const orbMat = new THREE.MeshBasicMaterial({ color: 0x4cc9f0 });
  const colors = [0x3b82f6, 0x22c55e, 0xf59e0b, 0xa855f7, 0xf8fafc, 0x14b8a6];

  // state
  const peers = new Map<string, Peer>();
  let x = 0;
  let steer = 0;
  let speed = 0;
  let distance = 0;
  let timeLeft = TIME_LIMIT;
  let nitro = 1;
  let overtakes = 0;
  let invuln = 0;
  let shake = 0;
  let raceT = 0;
  let stateT = 0;
  let paused = false;
  let ended = false;
  let raf = 0;
  let t = 0;
  let last = performance.now();
  const keys = { left: false, right: false, brake: false, nitro: false };

  // finishing always beats not finishing: +1000 plus a time bonus; overtakes are a small tiebreaker
  const scoreNow = () =>
    Math.floor(distance) +
    overtakes * 5 +
    (distance >= GOAL ? 1000 + Math.floor(timeLeft) * 20 : 0);
  const report = () => {
    cb.onScore(scoreNow());
    const rank =
      1 +
      [...peers.values()].filter(
        (p) => p.d + (p.v * Math.min(performance.now() - p.at, 400)) / 1000 > distance,
      ).length;
    cb.onInfo(
      `${peers.size ? `🏁 P${rank}/${peers.size + 1} · ` : ''}⏱ ${Math.ceil(timeLeft)}s · ${Math.round(speed * 3.6)} km/h · 🔥 ${Math.round(nitro * 100)}% · ${Math.floor(distance)}/${GOAL} m`,
    );
  };
  report();

  const finish = (won: boolean) => {
    if (ended) return;
    ended = true;
    const score = scoreNow();
    setTimeout(
      () => cb.onEnd({ won, score, coins: Math.floor(score / 20) + (won ? 250 : 0) }),
      500,
    );
  };

  {
    let z = 90;
    while (z < GOAL * 0.8) {
      z += 7 + rnd() * 7;
      const laneIdx = Math.floor(rnd() * 4);
      if (rnd() < 0.18) {
        items.push({
          kind: 'orb',
          z0: z,
          lane: laneIdx,
          speed: 0,
          truck: false,
          color: 0,
          off: 0,
          state: 0,
          passed: false,
        });
        continue;
      }
      const n = rnd() < 0.35 ? 2 : 1;
      const used = new Set<number>();
      for (let i = 0; i < n; i++) {
        let l = Math.floor(rnd() * 4);
        if (used.has(l)) l = (l + 1) % 4;
        used.add(l);
        const truck = rnd() < 0.2;
        items.push({
          kind: 'car',
          z0: z + rnd() * 6,
          lane: l,
          truck,
          speed: truck ? 22 : 28 + rnd() * 12,
          color: colors[Math.floor(rnd() * colors.length)]!,
          off: 0,
          state: 0,
          passed: false,
        });
      }
    }
  }

  // ----- other players (live races) -----
  // (peers map declared with the state below)
  interface Peer {
    name: string;
    x: number;
    d: number;
    v: number;
    at: number;
    rx: number;
    mesh: THREE.Group;
  }
  const peerColors = [0xfacc15, 0x22d3ee, 0xa3e635, 0xf472b6];
  const makeLabel = (name: string) => {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 64;
    const g = c.getContext('2d')!;
    g.fillStyle = 'rgba(10,5,40,.7)';
    g.fillRect(0, 0, 256, 64);
    g.fillStyle = '#fff';
    g.font = 'bold 34px sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(name.slice(0, 14), 128, 34);
    const sp = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: new THREE.CanvasTexture(c),
        transparent: true,
        depthTest: false,
      }),
    );
    sp.scale.set(4, 1, 1);
    sp.position.set(0, 3.4, 0);
    return sp;
  };

  const onKey = (down: boolean) => (e: KeyboardEvent) => {
    const k = e.key;
    if (['ArrowLeft', 'a', 'A'].includes(k)) keys.left = down;
    else if (['ArrowRight', 'd', 'D'].includes(k)) keys.right = down;
    else if (['ArrowDown', 's', 'S'].includes(k)) keys.brake = down;
    else if ([' ', 'ArrowUp', 'w', 'W', 'Shift'].includes(k)) {
      keys.nitro = down;
      e.preventDefault();
    }
  };
  const kd = onKey(true);
  const ku = onKey(false);
  window.addEventListener('keydown', kd);
  window.addEventListener('keyup', ku);

  const step = (dt: number) => {
    t += dt;
    // speed
    const nitroOn = keys.nitro && nitro > 0.02 && !ended;
    const target = ended ? 0 : nitroOn ? NITRO_SPEED : MAX_SPEED;
    const accel = nitroOn ? 40 : 20;
    if (keys.brake && !ended) speed = Math.max(15, speed - 60 * dt);
    else if (speed < target) speed = Math.min(target, speed + accel * dt);
    else speed = Math.max(target, speed - 25 * dt);
    if (nitroOn) nitro = Math.max(0, nitro - dt / 3);
    else nitro = Math.min(1, nitro + dt * 0.05);
    flame.visible = nitroOn;
    flame.scale.y = 0.8 + Math.random() * 0.5;

    // steering
    const dir = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
    steer += (dir - steer) * Math.min(1, dt * 10);
    x = Math.max(-ROAD_HALF + 1.1, Math.min(ROAD_HALF - 1.1, x + steer * (9 + speed * 0.06) * dt));
    player.position.x = x;
    player.rotation.y = -steer * 0.18;
    player.rotation.z = -steer * 0.04;

    const dz = speed * dt;
    if (!ended) {
      distance += dz;
      timeLeft -= dt;
    }

    // world scroll
    scroll.forEach((d) => {
      d.position.z += dz;
      if (d.position.z > 12) d.position.z -= 224;
    });
    props.forEach((p) => {
      p.position.z += dz;
      if (p.position.z > 12) p.position.z -= 252;
    });
    invuln = Math.max(0, invuln - dt);
    shake = Math.max(0, shake - dt * 3);
    if (!ended) raceT += dt;
    for (const it of items) {
      if (it.state === 2) continue;
      const rel = it.z0 + it.speed * raceT + it.off - distance; // metres ahead of the player
      if (it.state === 0) {
        if (rel < -25) {
          it.state = 2;
          continue;
        }
        if (rel > 170) continue;
        it.state = 1;
        if (it.kind === 'orb') it.mesh = new THREE.Mesh(orbGeo, orbMat);
        else it.mesh = makeCar(it.color, it.truck);
        it.mesh.position.x = LANES[it.lane]!;
        scene.add(it.mesh);
      }
      const m = it.mesh!;
      m.position.z = -rel;
      if (it.kind === 'orb') {
        m.position.y = 1 + Math.sin(t * 4) * 0.15;
        if (Math.abs(rel) < 2 && Math.abs(m.position.x - x) < 1.6) {
          nitro = Math.min(1, nitro + 0.35);
          scene.remove(m);
          it.state = 2;
        }
      } else {
        const len = it.truck ? 5.6 : 4.2;
        if (!it.passed && rel < -3) {
          it.passed = true;
          overtakes++;
        }
        if (
          !ended &&
          invuln <= 0 &&
          Math.abs(rel) < len / 2 + 2.1 &&
          Math.abs(m.position.x - x) < 1.9
        ) {
          speed *= 0.35;
          invuln = 1.2;
          shake = 1;
          it.off += 8; // knock the traffic ahead so you don't get stuck inside it
        }
      }
      if (rel < -14) {
        scene.remove(m);
        it.state = 2;
      }
    }

    // other players
    const nowMs = performance.now();
    peers.forEach((p) => {
      const age = nowMs - p.at;
      const dEst = p.d + (p.v * Math.min(age, 400)) / 1000;
      const rel = dEst - distance;
      p.rx += (p.x - p.rx) * Math.min(1, dt * 10);
      p.mesh.position.set(p.rx, 0, -rel);
      p.mesh.visible = age < 4000 && rel > -25 && rel < 190;
    });

    stateT += dt;
    if (stateT >= 0.1 && !ended) {
      stateT = 0;
      cb.onState?.({
        x: Math.round(x * 100) / 100,
        d: Math.round(distance * 10) / 10,
        v: Math.round(speed * 10) / 10,
      });
    }

    player.visible = invuln <= 0 || Math.floor(t * 14) % 2 === 0;
    camera.fov = 65 + (speed / NITRO_SPEED) * 18;
    camera.updateProjectionMatrix();
    camera.position.x +=
      (x * 0.5 - camera.position.x) * Math.min(1, dt * 6) + (Math.random() - 0.5) * shake * 0.25;
    camera.position.y = 3.6 + (Math.random() - 0.5) * shake * 0.2;
    camera.lookAt(x * 0.3, 1.2, -12);

    if (!ended) {
      if (distance >= GOAL) finish(true);
      else if (timeLeft <= 0) {
        timeLeft = 0;
        finish(false);
      }
    }
    report();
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
      window.removeEventListener('keydown', kd);
      window.removeEventListener('keyup', ku);
      scene.traverse((o) => (o as THREE.Mesh).geometry?.dispose?.());
      renderer.dispose();
      renderer.forceContextLoss();
      renderer.domElement.remove();
    },
    setPeer: (p) => {
      let e = peers.get(p.id);
      if (!e) {
        const mesh = makeCar(peerColors[peers.size % peerColors.length]!);
        mesh.add(makeLabel(p.name));
        mesh.visible = false;
        scene.add(mesh);
        e = { name: p.name, x: p.x, d: p.d, v: p.v, at: performance.now(), rx: p.x, mesh };
        peers.set(p.id, e);
      }
      e.x = p.x;
      e.d = p.d;
      e.v = p.v;
      e.at = performance.now();
    },
    pause: () => {
      paused = true;
    },
    resume: () => {
      paused = false;
      last = performance.now();
    },
    control: (a, down = true) => {
      if (a === 'left' || a === 'right' || a === 'brake' || a === 'nitro') keys[a] = down;
    },
  };
};
