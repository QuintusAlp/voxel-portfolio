// Three.js scene: renders a generated island, animates voxels landing,
// owns the ambient life (sea, clouds, gulls, smoke, lighthouse) and knows
// which landmarks are clickable ("hotspots").
import * as THREE from 'three';
import { N, WATER, mulberry32 } from './generate.js';

const DROP = 8, DUR = 0.5, MAXY = 48;
const C = (N - 1) / 2;

export function createWorld(canvas, { lowPower = false, reduced = false } = {}) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: !lowPower });
  renderer.setPixelRatio(Math.min(devicePixelRatio, lowPower ? 1.5 : 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color();   // colours come from the season, see setDusk
  scene.fog = new THREE.Fog(0xffffff, 170, 380);
  const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 900);

  const hemi = new THREE.HemisphereLight(0xffffff, 0xffffff, 1.1);
  const sun = new THREE.DirectionalLight(0xffffff, 2.3);
  sun.position.set(60, 90, 35);
  sun.castShadow = true;
  sun.shadow.mapSize.setScalar(lowPower ? 2048 : 4096);
  Object.assign(sun.shadow.camera, { left: -75, right: 75, top: 75, bottom: -75, near: 1, far: 260 });
  sun.shadow.bias = -0.0004;
  scene.add(hemi, sun);

  // sea
  const seg = lowPower ? 60 : 96;
  const waterGeo = new THREE.PlaneGeometry(460, 460, seg, seg);
  waterGeo.rotateX(-Math.PI / 2);
  const waterBase = waterGeo.attributes.position.array.slice();
  const waterMat = new THREE.MeshStandardMaterial({ transparent: true, opacity: 0.7, roughness: 0.25, metalness: 0.1, flatShading: true });
  const water = new THREE.Mesh(waterGeo, waterMat);
  water.receiveShadow = true;
  scene.add(water);

  // lighthouse lamp
  const lantern = new THREE.Mesh(new THREE.BoxGeometry(1.7, 2, 1.7),
    new THREE.MeshStandardMaterial({ color: 0xffe28a, emissive: 0xffc93c, emissiveIntensity: 0 }));
  const lampLight = new THREE.PointLight(0xffd36b, 0, 45, 1.5);
  const beam = new THREE.Mesh(new THREE.ConeGeometry(3, 44, 20, 1, true),
    new THREE.MeshBasicMaterial({ color: 0xfff2b0, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide }));
  beam.geometry.translate(0, -22, 0); beam.geometry.rotateZ(Math.PI / 2);
  scene.add(lantern, lampLight, beam);

  // summit flag: black cloth with the 42 logo as chunky pixel art
  function make42Texture() {
    const W = 60, H = 40, c = document.createElement('canvas');
    c.width = W; c.height = H;
    const g = c.getContext('2d');
    g.fillStyle = '#111'; g.fillRect(0, 0, W, H);
    // the 42 logo's polygons ("4", then the three pieces of the "2")
    const polys = [
      [32, 412.6, 362.1, 412.6, 362.1, 578, 526.8, 578, 526.8, 279.1, 197.3, 279.1, 526.8, -51.1, 362.1, -51.1, 32, 279.1],
      [597.9, 114.2, 762.7, -51.1, 597.9, -51.1],
      [762.7, 114.2, 597.9, 279.1, 597.9, 443.6, 762.7, 443.6, 762.7, 279.1, 927.4, 114.2, 927.4, -51.1, 762.7, -51.1],
      [927.4, 279.1, 762.7, 443.6, 927.4, 443.6],
    ];
    const minX = 32, minY = -51.1, bw = 927.4 - 32, bh = 578 + 51.1;
    const k = Math.min(W * 0.72 / bw, H * 0.72 / bh);
    const ox = (W - bw * k) / 2, oy = (H - bh * k) / 2;
    g.fillStyle = '#fff';
    for (const p of polys) {
      g.beginPath();
      for (let i = 0; i < p.length; i += 2) g.lineTo(ox + (p[i] - minX) * k, oy + (p[i + 1] - minY) * k);
      g.closePath(); g.fill();
    }
    // snap anti-aliased edges to pure black/white so it reads as pixels
    const img = g.getImageData(0, 0, W, H);
    for (let i = 0; i < img.data.length; i += 4) {
      const v = img.data[i] > 110 ? 245 : 17;
      img.data[i] = img.data[i + 1] = img.data[i + 2] = v;
    }
    g.putImageData(img, 0, 0);
    const tex = new THREE.CanvasTexture(c);
    tex.magFilter = tex.minFilter = THREE.NearestFilter;
    tex.generateMipmaps = false;
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }
  const FLAG_W = 4.5, FLAG_H = 3;
  const flagGeo = new THREE.PlaneGeometry(FLAG_W, FLAG_H, 18, 6);
  flagGeo.translate(FLAG_W / 2, -FLAG_H / 2, 0);   // hang from the top-left corner (the pole)
  const flagBase = flagGeo.attributes.position.array.slice();
  const flag = new THREE.Mesh(flagGeo, new THREE.MeshStandardMaterial({ map: make42Texture(), side: THREE.DoubleSide, roughness: 0.9 }));
  flag.castShadow = true;
  flag.visible = false;
  scene.add(flag);

  // ambient life
  const unitBox = new THREE.BoxGeometry(1, 1, 1);
  const clouds = new THREE.Group(), gulls = new THREE.Group(), smoke = new THREE.Group();
  scene.add(clouds, gulls, smoke);
  const cloudMat = new THREE.MeshStandardMaterial({ color: 0xffffff, transparent: true, opacity: 0, roughness: 1 });
  const gullMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.8 });
  const gullTip = new THREE.MeshStandardMaterial({ color: 0x3a3f4a, roughness: 0.8 });
  const smokeMat = new THREE.MeshStandardMaterial({ color: 0xdedede, transparent: true, opacity: 0.55, roughness: 1, depthWrite: false });

  const solidMat = new THREE.MeshStandardMaterial({ roughness: 0.85 });
  const clearMat = new THREE.MeshStandardMaterial({ roughness: 0.1, transparent: true, opacity: 0.62 });
  const dummy = new THREE.Object3D();
  let island = null, layers = [], T = 0, dusk = 0, highlighted = null;
  let hotspots = [];
  // current sky, light and sea colours; they ease toward the season's when it changes
  let look = null, lookGoal = null;
  const toLook = s => ({ day: colours(s.day), dusk: colours(s.dusk) });
  const colours = o => Object.fromEntries(Object.entries(o).map(([k, hex]) => [k, new THREE.Color(hex)]));

  // snow, petals or leaves, wrapping around in a box over the island
  const FALL = { w: 120, h: 52 };
  let falling = null;
  function makeFalling(f, rand) {
    if (falling) { scene.remove(falling.mesh); falling.mesh.material.dispose(); falling.mesh.dispose(); falling = null; }
    if (!f || reduced) return;
    const n = lowPower ? Math.round(f.count * 0.45) : f.count;
    const mesh = new THREE.InstancedMesh(unitBox, new THREE.MeshBasicMaterial(), n);   // unlit: shaded flakes look grey against the sky
    mesh.frustumCulled = false;
    mesh.visible = false;
    const c = new THREE.Color();
    const bits = Array.from({ length: n }, (_, i) => {
      mesh.setColorAt(i, c.set(f.colors[i % f.colors.length]));
      return { x: (rand() - 0.5) * FALL.w, y: rand() * FALL.h, z: (rand() - 0.5) * FALL.w, v: 0.7 + rand() * 0.6, a: rand() * 6.3 };
    });
    scene.add(mesh);
    falling = { ...f, mesh, bits };
  }
  function updateFalling(dt, t) {
    const { mesh, bits, size, speed, sway } = falling;
    bits.forEach((b, i) => {
      b.y -= speed * b.v * dt;
      if (b.y < WATER) b.y += FALL.h;
      dummy.position.set(b.x + Math.sin(t * 0.7 * b.v + b.a) * sway, b.y, b.z + Math.cos(t * 0.5 * b.v + b.a) * sway);
      dummy.rotation.set(t * b.v + b.a, b.a, t * 0.8 * b.v);
      dummy.scale.set(...size);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    });
    dummy.rotation.set(0, 0, 0);   // shared with place(), which never rotates
    mesh.instanceMatrix.needsUpdate = true;
  }
  const solid = new Uint8Array(N * N * MAXY);   // opaque voxels, for line-of-sight tests

  function makeSky(rand) {
    clouds.clear(); gulls.clear(); smoke.clear();
    for (let i = 0; i < 14; i++) {
      const g = new THREE.Group(), w = 4 + Math.floor(rand() * 7);
      for (let k = 0; k < w * 2; k++) {
        const m = new THREE.Mesh(unitBox, cloudMat);
        m.scale.set(2 + rand() * 4, 1.2 + rand() * 1.5, 2 + rand() * 4);
        m.position.set((rand() - 0.5) * w * 2.5, rand() * 1.5, (rand() - 0.5) * w * 1.3);
        m.castShadow = true;
        g.add(m);
      }
      const a = rand() * Math.PI * 2, r = 80 + rand() * 80;
      g.position.set(Math.cos(a) * r, 84 + rand() * 14, Math.sin(a) * r);
      clouds.add(g);
    }
    for (let i = 0; i < 9; i++) {
      const g = new THREE.Group();
      const body = new THREE.Mesh(unitBox, gullMat); body.scale.set(0.45, 0.35, 1.1);
      const wings = [-1, 1].map(side => {
        const pivot = new THREE.Group(); pivot.position.x = side * 0.2;
        const w = new THREE.Mesh(unitBox, gullMat); w.scale.set(1.3, 0.08, 0.5); w.position.x = side * 0.65;
        const tip = new THREE.Mesh(unitBox, gullTip); tip.scale.set(0.3, 0.09, 0.45); tip.position.x = side * 1.35;
        pivot.add(w, tip); g.add(pivot); pivot.userData.side = side; return pivot;
      });
      g.add(body);
      g.userData = { r: 18 + rand() * 35, h: 30 + rand() * 16, w: (0.15 + rand() * 0.2) * (rand() < 0.5 ? -1 : 1), a: rand() * 6.3, wings, flap: rand() * 6 };
      g.visible = false;
      gulls.add(g);
    }
  }

  const box = (x, y, z, rx, ry0, ry1, rz) =>
    new THREE.Box3(new THREE.Vector3(x - rx, y + ry0, z - rz), new THREE.Vector3(x + rx, y + ry1, z + rz));

  function load(gen, season) {
    highlighted = null;
    lookGoal = toLook(season);
    look ??= toLook(season);
    makeFalling(season.falling, mulberry32(season.seed));
    for (const l of layers) { scene.remove(l.mesh); l.mesh.dispose(); }
    island = gen;
    layers = [solidMat, clearMat].map((mat, m) => {
      const blocks = gen.blocks.filter(b => b.m === m);
      const mesh = new THREE.InstancedMesh(unitBox, mat, Math.max(1, blocks.length));
      mesh.castShadow = m === 0; mesh.receiveShadow = true;
      mesh.frustumCulled = false;
      if (m === 1) mesh.renderOrder = 1;
      blocks.forEach((b, i) => mesh.setColorAt(i, b.c));
      mesh.count = 0;
      scene.add(mesh);
      return { mesh, blocks, next: 0, active: [] };
    });
    // opaque, full-size voxels block the view; water, glass, flowers and posts don't
    solid.fill(0);
    for (const b of gen.blocks) {
      if (b.m !== 0 || b.s[0] < 0.9 || b.s[1] < 0.9 || b.s[2] < 0.9 || b.y >= MAXY) continue;
      solid[((b.x + C) * N + (b.z + C)) * MAXY + b.y] = 1;
    }
    T = -0.6;
    makeSky(mulberry32(season.seed ^ 0x9e3779b9));
    const L = gen.landmarks;
    lantern.visible = false;
    if (L.lighthouse) {
      lantern.position.set(L.lighthouse.x, L.lighthouse.y + 0.5, L.lighthouse.z);
      lampLight.position.copy(lantern.position);
      beam.position.copy(lantern.position);
      // the lamp is its own mesh, not voxels: block its 2x2 footprint too
      for (const ox of [-0.5, 0.5]) for (const oz of [-0.5, 0.5]) for (const dy of [-1, 0]) {
        const gx = L.lighthouse.x + ox + C, gz = L.lighthouse.z + oz + C, gy = L.lighthouse.y + dy;
        solid[(gx * N + gz) * MAXY + gy] = 1;
      }
    }

    hotspots = [];
    L.houses.forEach((h, i) => {
      const c = h.center;
      hotspots.push({ kind: 'house', i, box: box(c.x, c.y, c.z, 3.6, -3, 5.5, 3.6), anchor: { x: c.x, y: c.y + 7.5, z: c.z }, ring: { x: c.x, y: c.y - 2.4, z: c.z, r: 4.8 }, readyAt: h.doneAt });
      for (let k = 0; k < 6; k++) {
        const p = new THREE.Mesh(unitBox, smokeMat);
        p.userData = { base: h.chimney, k };
        p.visible = false;
        smoke.add(p);
      }
    });
    if (L.lighthouse) {
      const lh = L.lighthouse, h = lh.y + 4 - lh.base;
      hotspots.push({ kind: 'lighthouse', box: box(lh.x, lh.base, lh.z, 2.2, 0, h, 2.2), anchor: { x: lh.x, y: lh.y + 5, z: lh.z }, ring: { x: lh.x, y: lh.base + 1.1, z: lh.z, r: 2.8 }, readyAt: lh.t });
    }
    flag.visible = false;
    if (L.summit?.pole) flag.position.set(L.summit.pole.x + 0.12, L.summit.pole.y - 0.1, L.summit.pole.z);
    if (L.summit) {
      const s = L.summit;
      hotspots.push({ kind: 'summit', box: box(s.x, s.y, s.z, 3, -5, 3.5, 3), anchor: { x: s.x, y: s.y + 3, z: s.z }, ring: { x: s.x - 1, y: s.y - 3, z: s.z, r: 3 }, readyAt: s.t });
    }
    if (L.boat) {
      const b = L.boat;
      hotspots.push({ kind: 'boat', box: box(b.x, b.y, b.z, 3.2, -3, 5, 3.2), anchor: { x: b.x, y: b.y + 5.5, z: b.z }, ring: { x: b.x, y: WATER + 0.2, z: b.z, r: 3.8 }, readyAt: gen.phases.find(p => p.label.includes('pier'))?.end ?? 0 });
    }
    if (L.mailbox) {
      const m = L.mailbox;
      hotspots.push({ kind: 'mailbox', box: box(m.x, m.y, m.z, 1.3, -2.2, 1.4, 1.3), anchor: { x: m.x, y: m.y + 2.2, z: m.z }, ring: { x: m.x, y: m.y - 1.9, z: m.z, r: 1.4 }, readyAt: m.t });
    }
  }

  const easeOutBack = p => { const c = 1.6; return 1 + (c + 1) * Math.pow(p - 1, 3) + c * Math.pow(p - 1, 2); };
  function place(mesh, b, i, p) {
    const k = Math.min(1, p), g = 0.3 + 0.7 * Math.min(1, p * 2.2);
    dummy.position.set(b.x, b.y + b.oy + DROP * (1 - easeOutBack(k)), b.z);
    dummy.scale.set(b.s[0] * g, b.s[1] * g, b.s[2] * g);
    dummy.updateMatrix();
    mesh.setMatrixAt(i, dummy.matrix);
  }

  const tmp = new THREE.Color();
  function setDusk(f) {
    dusk = f;
    const DAY = look.day, DUSK = look.dusk;
    scene.background.lerpColors(DAY.sky, DUSK.sky, f);
    scene.fog.color.copy(scene.background);
    sun.color.lerpColors(DAY.sun, DUSK.sun, f);
    sun.intensity = 2.3 - f * 1.1;
    sun.position.set(60 - f * 30, 90 - f * 62, 35 + f * 30);
    hemi.color.lerpColors(DAY.hemi, DUSK.hemi, f);
    hemi.groundColor.copy(DAY.ground);
    hemi.intensity = 1.1 - f * 0.35;
    waterMat.color.copy(tmp.lerpColors(DAY.sea, DUSK.sea, f));
  }

  function update(dt, now, speed) {
    if (!island) return;
    T += dt * speed;
    for (const l of layers) {
      const B = l.blocks;
      while (l.next < B.length && B[l.next].t <= T) { l.active.push(l.next); l.next++; }
      l.mesh.count = l.next;
      if (l.active.length) {
        l.active = l.active.filter(i => { const p = (T - B[i].t) / DUR; place(l.mesh, B[i], i, p); return p < 1; });
        l.mesh.instanceMatrix.needsUpdate = true;
      }
    }
    const t = now / 1000;
    for (const time of ['day', 'dusk']) for (const k in look[time]) look[time][k].lerp(lookGoal[time][k], Math.min(1, dt * 2));

    const wp = THREE.MathUtils.clamp((T + 0.5) / (WATER * 0.26 + 1.6), 0, 1);
    water.position.y = THREE.MathUtils.lerp(-1, WATER - 0.12, 1 - Math.pow(1 - wp, 3));
    const pos = waterGeo.attributes.position.array;
    for (let i = 0; i < pos.length; i += 3)
      pos[i + 1] = Math.sin(waterBase[i] * 0.16 + t * 1.3) * 0.14 + Math.cos(waterBase[i + 2] * 0.2 + t * 1.1) * 0.14;
    waterGeo.attributes.position.needsUpdate = true;
    waterGeo.computeVertexNormals();

    const L = island.landmarks;
    if (L.lighthouse) {
      const lp = THREE.MathUtils.clamp((T - L.lighthouse.t) / 1.2, 0, 1);
      const glow = highlighted?.kind === 'lighthouse' ? 1 : 0;
      lantern.visible = T > L.lighthouse.t - 0.2;
      lantern.material.emissiveIntensity = lp * (1.6 + dusk * 2 + glow * 2);
      lampLight.intensity = lp * (40 + dusk * 120 + glow * 60);
      beam.material.opacity = lp * (0.08 + dusk * 0.22 + glow * 0.1);
      beam.rotation.y = t * 1.1;
    }
    const forest = island.phases.find(p => p.label.startsWith('Growing'))?.end ?? 0;
    cloudMat.opacity = THREE.MathUtils.clamp((T - forest) / 3, 0, 0.92);
    if (falling) { falling.mesh.visible = T > forest; if (falling.mesh.visible) updateFalling(dt, t); }
    clouds.rotation.y += dt * 0.012;

    // flag unfurls once the pole is up, then waves (more at the free edge)
    if (L.summit) {
      const fp = THREE.MathUtils.clamp((T - L.summit.t + 1.2) / 1.2, 0, 1);
      flag.visible = fp > 0;
      flag.scale.x = 1 - Math.pow(1 - fp, 3);
      const fpos = flagGeo.attributes.position.array;
      for (let i = 0; i < fpos.length; i += 3) {
        const x = flagBase[i], y = flagBase[i + 1];
        fpos[i + 2] = Math.sin(x * 1.5 - t * 4 + y * 0.4) * 0.22 * (x / FLAG_W);
        fpos[i + 1] = y - Math.sin(x * 1.1 - t * 3) * 0.06 * (x / FLAG_W);
      }
      flagGeo.attributes.position.needsUpdate = true;
      flagGeo.computeVertexNormals();
    }
    for (const g of gulls.children) {
      const u = g.userData;
      g.visible = T > forest;
      u.a += u.w * dt;
      g.position.set(Math.cos(u.a) * u.r, u.h + Math.sin(u.a * 3) * 1.5, Math.sin(u.a) * u.r);
      g.rotation.y = -u.a + (u.w > 0 ? 0 : Math.PI);
      const f = Math.sin(t * 6 + u.flap) * 0.45;
      for (const w of u.wings) w.rotation.z = f * w.userData.side;
    }
    for (const p of smoke.children) {
      const { base, k } = p.userData;
      p.visible = T > base.t;
      const life = (t * 0.35 + k / 6) % 1;
      p.position.set(base.x + Math.sin(life * 5 + k) * 0.4 + life * 2, base.y + life * 6, base.z + life * 1.2);
      p.scale.setScalar(0.4 + life * 1.1);
    }

  }

  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), hit = new THREE.Vector3();
  const ready = h => T > h.readyAt;
  return {
    renderer, scene, camera,
    load, update, setDusk,
    get hotspots() { return hotspots; },
    isReady: ready,
    render: () => renderer.render(scene, camera),
    resize(w, h) { camera.aspect = w / h; camera.updateProjectionMatrix(); renderer.setSize(w, h, false); },
    highlight(h) { highlighted = h; },
    skip() { if (island) T = Math.max(T, island.end + DUR); },
    progress() {
      if (!island) return { done: 0, total: 1, label: '', finished: false, t: 0, end: 1 };
      const done = layers.reduce((s, l) => s + l.next, 0), total = island.blocks.length;
      const cur = [...island.phases].reverse().find(p => T >= p.start);
      return { done, total, label: cur?.label ?? 'Laying foundations', finished: T >= island.end + DUR, t: T, end: island.end + DUR };
    },
    /** the built landmark under a screen point (not hidden behind terrain), or null */
    pick(x, y, maxDist = Infinity) {
      const rect = canvas.getBoundingClientRect();
      ndc.set(((x - rect.left) / rect.width) * 2 - 1, -((y - rect.top) / rect.height) * 2 + 1);
      ray.setFromCamera(ndc, camera);
      let best = null, bestD = maxDist;
      for (const h of hotspots) {
        if (!ready(h) || !ray.ray.intersectBox(h.box, hit)) continue;
        const d = hit.distanceTo(ray.ray.origin);
        if (d < bestD) { bestD = d; best = h; }
      }
      if (!best || !layers[0]) return best;
      // reject landmarks hidden behind a hill: the first voxel hit must be near or inside the hotspot
      ray.far = bestD + 0.5;
      const blocker = ray.intersectObject(layers[0].mesh, false)[0];
      ray.far = Infinity;
      if (blocker && blocker.distance < bestD - 1 && !best.box.containsPoint(blocker.point)) return null;
      return best;
    },
    /** true if a voxel blocks the straight line between two points.
     *  `skip`: ignore voxels this close to `to` (the target's own walls and roof) */
    occluded(from, to, skip = 1) {
      const dx = to.x - from.x, dy = to.y - from.y, dz = to.z - from.z;
      const len = Math.hypot(dx, dy, dz), step = 0.35;
      // walk from the target toward the camera, skipping the space around the target itself
      for (let s = skip; s < len; s += step) {
        const k = s / len;
        const x = to.x - dx * k, y = to.y - dy * k, z = to.z - dz * k;
        const gx = Math.floor(x + C + 0.5), gz = Math.floor(z + C + 0.5), gy = Math.floor(y);
        if (gy >= MAXY) break;                      // above everything: nothing can block from here up
        if (gx < 0 || gz < 0 || gx >= N || gz >= N || gy < 0) continue;
        if (solid[(gx * N + gz) * MAXY + gy]) return true;
      }
      return false;
    },
    toScreen(p) {
      const v = new THREE.Vector3(p.x, p.y, p.z).project(camera);
      return { x: (v.x + 1) / 2 * canvas.clientWidth, y: (1 - v.y) / 2 * canvas.clientHeight, visible: v.z < 1 && v.z > -1 && Math.abs(v.x) < 1.1 && Math.abs(v.y) < 1.1 };
    },
  };
}
