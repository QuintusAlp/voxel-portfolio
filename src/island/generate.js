// Island generator: returns every voxel with the time it should land, plus the
// positions of landmarks (lighthouse, houses, peak, boat) for the camera tour.
// Pure function of the season (its seed and look); no Three.js scene code in here.
import { Color } from 'three';

export const N = 100;      // grid width in voxels
export const WATER = 5;    // sea surface height

const BASE = {   // a season's palette overrides these
  seabed: 0xc9b27a, sand: 0xf0dc9a, wetsand: 0xd9c184, grass: 0x6cc04a, drygrass: 0x9cc456, deepgrass: 0x4a9a3c,
  dirt: 0x8a5a33, stone: 0x8e939a, darkstone: 0x6b7078, moss: 0x6f8a5a, snow: 0xf7fbff, clay: 0xb59a76,
  trunk: 0x6e4a2a, birch: 0xe8e4da, leaf: 0x4fae3c, oak: 0x3f9636, pine: 0x2f7d3a, blossom: 0xf4a6c6, palm: 0x58b848,
  red: 0xd8423a, white: 0xf5f5f0, roof: 0x3a3f4a, rail: 0x2c3038,
  log: 0x7a5232, door: 0x5a3a22, glass: 0xbfe8ff, cobble: 0x7d8086, plank: 0xc49a6c,
  pond: 0x3aa6e8, lily: 0x4caf50, kelp: 0x3f8f4a, sail: 0xfaf6ea, hull: 0x8a5a33,
};
const FLOWERS = [0xff5a5a, 0xffd23f, 0xb07cff, 0xffffff, 0xff9ad5, 0x5ab0ff];
const CORAL = [0xff7f6e, 0xffb347, 0xe86fa8, 0xa37de0, 0x4fd1c5];
const LITTER = [0xd9672b, 0xe6a83a, 0xa8432a, 0xc98a3a];
const ROOFS = [0xb6463a, 0x3f6fb0, 0x5f8a3e, 0x8a4a2c, 0x6a4c93];
const WALLS = [0xc49a6c, 0xe0c9a0, 0xb5835a, 0xd8d2c4];

export function mulberry32(a) {
  return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}
function makeNoise(rand) {
  const S = 64, g = Float32Array.from({ length: S * S }, rand);
  const at = (i, j) => g[((i % S + S) % S) * S + ((j % S + S) % S)];
  const sm = t => t * t * (3 - 2 * t);
  const n = (x, y) => {
    const i = Math.floor(x), j = Math.floor(y), fx = sm(x - i), fy = sm(y - j);
    const a = at(i, j), b = at(i + 1, j), c = at(i, j + 1), d = at(i + 1, j + 1);
    return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
  };
  return (x, y) => { let s = 0, amp = 0.5, f = 1, norm = 0;
    for (let o = 0; o < 5; o++) { s += amp * n(x * f, y * f); norm += amp; amp *= 0.5; f *= 2; }
    return s / norm; };
}
const mix = (a, b, t) => [16, 8, 0].reduce((acc, s) => {
  const u = (a >> s) & 255, v = (b >> s) & 255;
  return acc | (Math.round(u + (v - u) * t) << s);
}, 0);

/**
 * @param {object} season  an entry of SEASONS, see seasons.js
 * @param {{ houseRoofs?: number[] }} opts  one roof colour per wanted house (max 8)
 */
export function generate(season, opts = {}) {
  const P = { ...BASE, ...season.palette };
  const wantHouses = Math.min(8, opts.houseRoofs?.length ?? 5);
  const rand = mulberry32(season.seed);
  const pick = arr => arr[Math.floor(rand() * arr.length)];
  const fbm = makeNoise(rand);
  const ox = rand() * 100, oz = rand() * 100;
  const center = (N - 1) / 2;
  const idx = (x, z) => x * N + z;
  const inGrid = (x, z) => x >= 0 && z >= 0 && x < N && z < N;
  const H = new Int32Array(N * N).fill(-1);
  const reserved = new Uint8Array(N * N);
  const hAt = (x, z) => inGrid(x, z) ? H[idx(x, z)] : -1;
  const dist = (x, z) => Math.hypot(x - center, z - center) / (N / 2);
  const world = (x, y, z) => ({ x: x - center, y, z: z - center });

  // 1. heightmap: noisy dome, wobbly coastline, a few islets
  const islets = Array.from({ length: 2 + Math.floor(rand() * 2) }, () => {
    const a = rand() * Math.PI * 2, r = (0.62 + rand() * 0.2) * N / 2;
    return { x: center + Math.cos(a) * r, z: center + Math.sin(a) * r, s: 18 + rand() * 25 };
  });
  for (let x = 0; x < N; x++) for (let z = 0; z < N; z++) {
    const d = dist(x, z);
    if (d > 1) continue;
    const ang = Math.atan2(z - center, x - center);
    const wob = (fbm(Math.cos(ang) * 1.5 + ox + 30, Math.sin(ang) * 1.5 + oz) - 0.5) * 0.5;
    const dd = d * (1 - wob);
    let v = fbm(x * 0.045 + ox, z * 0.045 + oz) * 1.1 - dd * dd * 1.45 + 0.14;
    for (const s of islets) v += 0.5 * Math.exp(-((x - s.x) ** 2 + (z - s.z) ** 2) / s.s);
    let h = WATER + Math.floor(v * 13);
    if (v > 0.38) h += Math.floor(Math.pow(v - 0.38, 1.4) * 46);
    H[idx(x, z)] = Math.max(0, Math.min(h, 38));
  }

  const freeRect = (x0, z0, w, d, margin = 0) => {
    for (let x = x0 - margin; x < x0 + w + margin; x++) for (let z = z0 - margin; z < z0 + d + margin; z++)
      if (!inGrid(x, z) || reserved[idx(x, z)]) return false;
    return true;
  };
  const reserve = (x0, z0, w, d, margin = 0) => {
    for (let x = x0 - margin; x < x0 + w + margin; x++) for (let z = z0 - margin; z < z0 + d + margin; z++)
      if (inGrid(x, z)) reserved[idx(x, z)] = 1;
  };
  const order = [];
  for (let x = 2; x < N - 7; x++) for (let z = 2; z < N - 7; z++) order.push([x, z]);
  // Fisher-Yates, not sort(() => rand() - 0.5): engines sort differently, so a
  // random comparator gave Safari a different island than Chrome.
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }

  // 2. village first, since it is the part that must fit: flat 5x5 plots on low grass
  const houses = [];
  for (const slack of [1, 2, 3]) {
    for (const [x, z] of order) {
      if (houses.length >= wantHouses) break;
      const base = hAt(x, z);
      if (base < WATER + 2 || base > 15) continue;
      let lo = 99, hi = -1;
      for (let dx = -1; dx <= 5; dx++) for (let dz = -1; dz <= 5; dz++) {
        const h = hAt(x + dx, z + dz); lo = Math.min(lo, h); hi = Math.max(hi, h);
      }
      if (lo < WATER + 1 || hi - lo > slack || !freeRect(x, z, 5, 5, 2)) continue;
      // keep the street clear in front of each door (doors face -z)
      if (!freeRect(x, z - 4, 5, 4)) continue;
      if (houses.some(h => Math.hypot(h.x - x, h.z - z) < 9)) continue;
      if (houses.length && Math.hypot(houses[0].x - x, houses[0].z - z) > 30) continue;
      for (let dx = 0; dx < 5; dx++) for (let dz = 0; dz < 5; dz++) H[idx(x + dx, z + dz)] = hi;
      houses.push({ x, z, base: hi });
      reserve(x, z, 5, 5, 2);
    }
  }
  // tour order: sweep around the village centre
  if (houses.length) {
    const mx = houses.reduce((s, h) => s + h.x, 0) / houses.length, mz = houses.reduce((s, h) => s + h.z, 0) / houses.length;
    houses.sort((a, b) => Math.atan2(a.z - mz, a.x - mx) - Math.atan2(b.z - mz, b.x - mx));
    reserve(houses[0].x + 4, houses[0].z - 2, 1, 1, 3);   // keep the mailbox spot clear
  }

  // 3. pond in a gentle upland spot
  let pond = null;
  for (let tries = 0; tries < 300 && !pond; tries++) {
    const cx = Math.floor(center + (rand() - 0.5) * N * 0.55), cz = Math.floor(center + (rand() - 0.5) * N * 0.55);
    let lo = 99, hi = -1, clear = true;
    for (let dx = -7; dx <= 7; dx++) for (let dz = -7; dz <= 7; dz++) {
      if (dx * dx + dz * dz > 49) continue;
      if (reserved[idx(cx + dx, cz + dz)]) clear = false;
      if (dx * dx + dz * dz > 36) continue;
      const h = hAt(cx + dx, cz + dz); lo = Math.min(lo, h); hi = Math.max(hi, h);
    }
    if (clear && lo >= WATER + 3 && lo <= 20 && hi - lo <= 7) pond = { x: cx, z: cz, level: lo, R: 4.6 };
  }
  const pondCells = [];
  if (pond) {
    for (let dx = -5; dx <= 5; dx++) for (let dz = -5; dz <= 5; dz++) {
      const r = Math.hypot(dx, dz);
      if (r > pond.R) continue;
      const x = pond.x + dx, z = pond.z + dz, depth = 1 + Math.floor((1 - r / pond.R) * 3);
      H[idx(x, z)] = pond.level - depth;
      pondCells.push({ x, z });
    }
    for (let dx = -7; dx <= 7; dx++) for (let dz = -7; dz <= 7; dz++)
      if (inGrid(pond.x + dx, pond.z + dz) && Math.hypot(dx, dz) <= pond.R + 2) reserved[idx(pond.x + dx, pond.z + dz)] = 1;
  }
  const isPond = new Set(pondCells.map(c => idx(c.x, c.z)));

  // 4. lighthouse on the 2x2 beach spot furthest from the centre
  let lh = null;
  for (let x = 1; x < N - 2; x++) for (let z = 1; z < N - 2; z++) {
    const hs = [hAt(x, z), hAt(x + 1, z), hAt(x, z + 1), hAt(x + 1, z + 1)];
    if (hs.some(h => h < WATER || h > WATER + 1) || !freeRect(x, z, 2, 2)) continue;
    const d = Math.hypot(x + 0.5 - center, z + 0.5 - center);
    if (!lh || d > lh.d) lh = { x, z, d, base: Math.max(...hs) };
  }
  if (lh) { for (const [dx, dz] of [[0, 0], [1, 0], [0, 1], [1, 1]]) H[idx(lh.x + dx, lh.z + dz)] = lh.base; reserve(lh.x, lh.z, 2, 2, 2); }

  // 5. pier: from a beach, straight out to sea along an axis
  let pier = null;
  const L = 9;
  for (const [x, z] of order) {
    const h = hAt(x, z);
    if (h < WATER || h > WATER + 1 || reserved[idx(x, z)]) continue;
    const dx = x - center, dz = z - center;
    const dir = Math.abs(dx) > Math.abs(dz) ? [Math.sign(dx), 0] : [0, Math.sign(dz)];
    const perp = [dir[1] ? 1 : 0, dir[0] ? 1 : 0];
    const cell = (i, j) => [x + dir[0] * i + perp[0] * j, z + dir[1] * i + perp[1] * j];
    let ok = true;
    for (let i = 1; i <= L + 2 && ok; i++) for (let j = -1; j <= 5; j++) {
      const [cx, cz] = cell(i, j);
      const deep = j >= 3 && i >= L - 5;
      if (!inGrid(cx, cz) || hAt(cx, cz) >= (deep ? WATER - 1 : WATER) || reserved[idx(cx, cz)]) { ok = false; break; }
    }
    const [bx, bz] = cell(0, 1);
    if (ok && hAt(bx, bz) >= WATER && hAt(bx, bz) <= WATER + 1) { pier = { cell, dir }; break; }
  }
  const nearPier = new Set();
  if (pier) {
    for (let i = -1; i <= L + 3; i++) for (let j = -2; j <= 7; j++) nearPier.add(pier.cell(i, j).join());
    reserve(...pier.cell(0, 0), 1, 1, 1);   // nothing grows where the pier meets the beach
  }

  // 6. spots for the season's own props, on level ground, before trees take the room
  const props = [];
  const findProps = (count, size, near, minH, maxH) => {
    for (const [x, z] of order) {
      if (props.length >= count) return;
      const h = hAt(x, z);
      if (h < minH || h > maxH || !freeRect(x, z, size, size, 1)) continue;
      if (near && Math.hypot(x - near.x, z - near.z) > 16) continue;
      let flat = true;
      for (let dx = 0; dx < size; dx++) for (let dz = 0; dz < size; dz++) if (hAt(x + dx, z + dz) !== h) flat = false;
      if (!flat) continue;
      props.push({ x, z, h });
      reserve(x, z, size, size, 1);
    }
  };
  if (season.prop === 'snowman') findProps(1, 3, houses[0], WATER + 2, 18);
  if (season.prop === 'pumpkins') findProps(9, 1, houses[0], WATER + 2, 18);
  if (season.prop === 'parasols') findProps(7, 3, null, WATER, WATER + 1);

  // ---- voxel list ----
  const blocks = [], taken = new Set();
  const add = (x, y, z, hex, t, o = {}) => {
    const key = `${x},${y},${z}`;
    if (taken.has(key)) return false;
    taken.add(key);
    const j = o.jitter ?? 0.08;
    const c = new Color(hex).multiplyScalar(1 - j + rand() * j * 2);
    const s = o.s ?? [1, 1, 1];
    blocks.push({ x: x - center, y, z: z - center, c, t, s, oy: o.oy ?? s[1] / 2, m: o.m ?? 0 });
    return true;
  };
  // free-standing detail: x, y, z is the centre of the box, off the voxel grid
  const detail = (x, y, z, s, hex, t) =>
    blocks.push({ x: x - center, y, z: z - center, c: new Color(hex), t, s, oy: 0, m: 0 });
  const caps = [];   // leaves and roofs that snow can settle on
  const phases = [];
  const phase = (label, start, fn) => { const end = fn(start); phases.push({ label, start, end }); return end; };

  const LAYER = 0.26;
  let T = phase('Raising the island from the sea', 0, () => {
    let end = 0;
    for (let x = 0; x < N; x++) for (let z = 0; z < N; z++) {
      const h = hAt(x, z); if (h < 0) continue;
      const lo = Math.max(0, Math.min(h, hAt(x + 1, z) + 1, hAt(x - 1, z) + 1, hAt(x, z + 1) + 1, hAt(x, z - 1) + 1));
      const dn = dist(x, z), wet = fbm(x * 0.12 + 300, z * 0.12);
      const pondBed = isPond.has(idx(x, z));
      for (let y = lo; y <= h; y++) {
        const top = y === h, depth = h - y;
        let hex;
        if (pondBed) hex = top ? P.clay : P.dirt;
        else if (h < WATER) hex = h === WATER - 1 && top ? P.wetsand : P.seabed;
        else if (h <= WATER + 1) hex = top && h === WATER ? P.wetsand : P.sand;
        else if (top) {
          if (h >= 27) hex = P.snow;
          else if (h >= 19 && season.rockSnow && rand() < season.rockSnow) hex = P.snow;
          else if (h >= 24) hex = rand() < (h - 23) / 4 ? P.snow : P.stone;
          else if (h >= 19) hex = rand() < 0.25 ? P.moss : P.stone;
          else hex = mix(mix(P.grass, P.drygrass, Math.max(0, (0.5 - wet) * 2.5)), P.deepgrass, Math.max(0, (h - 10) / 9));
        } else if (h < 19 && depth <= 2) hex = P.dirt;
        else hex = rand() < 0.3 ? P.darkstone : P.stone;
        const t = y * LAYER + dn * 1.2 + rand() * 0.3;
        end = Math.max(end, t);
        add(x, y, z, hex, t, { jitter: top ? 0.07 : 0.1 });
      }
    }
    return end;
  });

  if (pond) T = phase('Filling the pond', T + 0.2, t0 => {
    let end = t0;
    for (const { x, z } of pondCells) for (let y = hAt(x, z) + 1; y <= pond.level; y++) {
      const t = t0 + (y - pond.level + 4) * 0.18 + rand() * 0.2;
      add(x, y, z, P.pond, t, { m: season.frozen ? 0 : 1, jitter: 0.04 }); end = Math.max(end, t);
    }
    if (!season.frozen) for (const { x, z } of pondCells) if (rand() < 0.14)
      add(x, pond.level + 1, z, P.lily, end + rand() * 0.4, { s: [0.7, 0.08, 0.7], oy: 0.04 });
    return end + 0.5;
  });

  T = phase('Seeding the reef', T + 0.2, t0 => {
    let end = t0;
    for (let x = 0; x < N; x++) for (let z = 0; z < N; z++) {
      const h = hAt(x, z);
      if (h < 0 || h > WATER - 2) continue;
      const r = rand(), t = t0 + rand() * 1.4;
      if (r < 0.045) { const c = pick(CORAL), k = 1 + Math.floor(rand() * 2);
        for (let y = 1; y <= k; y++) add(x, h + y, z, c, t + y * 0.1, { s: [0.8, 1, 0.8] }); }
      else if (r < 0.08) { const k = Math.min(WATER - 1 - h, 2 + Math.floor(rand() * 3));
        for (let y = 1; y <= k; y++) add(x, h + y, z, P.kelp, t + y * 0.1, { s: [0.35, 1, 0.35] }); }
      end = Math.max(end, t + 0.4);
    }
    return end;
  });

  const trees = [];
  for (const [x, z] of order) {
    const h = hAt(x, z);
    if (h < WATER || !freeRect(x - 2, z - 2, 5, 5)) continue;   // keep crowns off buildings
    const beach = h <= WATER + 1;
    if (beach && !season.trees.beach) continue;
    if (beach ? rand() > 0.025 : (h >= 21 || rand() > 0.07)) continue;
    if (trees.some(t => Math.abs(t.x - x) < 4 && Math.abs(t.z - z) < 4)) continue;
    trees.push({ x, z, h, beach });
  }
  T = phase('Growing the forest', T + 0.3, t0 => {
    let end = t0;
    trees.forEach((tr, i) => {
      const start = t0 + i * 0.035;
      const { x, z, h } = tr;
      const kind = tr.beach ? season.trees.beach : h >= 14 ? 'pine' : (r => season.trees.low.find(([, upTo]) => r < upTo)[0])(rand());
      const leafHex = mix(season.leaves?.[kind] ? pick(season.leaves[kind]) : P[kind === 'birch' ? 'leaf' : kind], 0xffe066, rand() * 0.18);
      const trunkHex = kind === 'birch' ? P.birch : P.trunk;
      const trunkH = { pine: 5, oak: 5, palm: 6, birch: 5, leaf: 3, blossom: 3, bare: 4 }[kind] + Math.floor(rand() * 3);
      let tx = x, tz = z;
      const lean = [[1, 0], [-1, 0], [0, 1], [0, -1]][Math.floor(rand() * 4)];
      for (let k = 1; k <= trunkH; k++) {
        if (kind === 'palm' && k === trunkH - 1) { tx += lean[0]; tz += lean[1]; }
        add(tx, h + k, tz, trunkHex, start + k * 0.08, kind === 'birch' && rand() < 0.3 ? { jitter: 0.35 } : {});
      }
      const top = h + trunkH, ls = start + trunkH * 0.08;
      const leaf = (dx, dy, dz, t) => {
        if (add(tx + dx, top + dy, tz + dz, leafHex, t, { jitter: 0.1 })) caps.push([tx + dx, top + dy, tz + dz]);
      };
      if (kind === 'bare') {
        // leafless: branches reach out two voxels, then turn up
        for (const [ax, az] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          if (rand() < 0.15) continue;
          const y = top - Math.floor(rand() * 3), arm = [ax ? 1 : 0.35, 0.35, az ? 1 : 0.35];
          for (let k = 1; k <= 2; k++) add(tx + ax * k, y, tz + az * k, trunkHex, ls + k * 0.08, { s: arm });
          add(tx + ax * 2, y + 1, tz + az * 2, trunkHex, ls + 0.24, { s: [0.35, 1.4, 0.35], oy: 0.35 });
        }
        add(tx, top + 1, tz, trunkHex, ls, { s: [0.45, 1, 0.45] });
      } else if (kind === 'palm') {
        leaf(0, 1, 0, ls);
        for (const [ax, az] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]])
          for (let k = 1; k <= 3; k++) leaf(ax * k, k === 3 ? 0 : 1, az * k, ls + k * 0.08);
      } else if (kind === 'pine') {
        for (let dy = -3; dy <= 3; dy++) {
          const r = dy >= 2 ? (dy === 3 ? 0 : 1) : (dy % 2 ? 2 : 1) + (dy <= -2 ? 1 : 0);
          for (let dx = -r; dx <= r; dx++) for (let dz = -r; dz <= r; dz++) {
            if (Math.abs(dx) + Math.abs(dz) > r + (r > 1 ? 0 : 1)) continue;
            if (dx === 0 && dz === 0 && dy <= 0) continue;
            leaf(dx, dy, dz, ls + (dy + 3) * 0.06 + rand() * 0.1);
          }
        }
      } else {
        const R = kind === 'oak' ? 3 : 2;
        for (let dx = -R; dx <= R; dx++) for (let dy = -R + 1; dy <= R; dy++) for (let dz = -R; dz <= R; dz++) {
          const r = dx * dx + dz * dz + (dy - 0.5) * (dy - 0.5) * 1.6;
          const lim = R * R + 1.2;
          if (r > lim || (r > lim - 1.3 && rand() < 0.5)) continue;
          if (dx === 0 && dz === 0 && dy <= 0) continue;
          leaf(dx, dy, dz, ls + Math.sqrt(r) * 0.07 + rand() * 0.1);
        }
      }
      end = Math.max(end, ls + 0.7);
    });
    return end;
  });

  const { flowers, tufts, litter } = season.cover;
  T = phase(flowers ? 'Scattering boulders and wildflowers' : 'Scattering boulders', T + 0.2, t0 => {
    let end = t0;
    for (let x = 0; x < N; x++) for (let z = 0; z < N; z++) {
      const h = hAt(x, z);
      if (h <= WATER + 1 || reserved[idx(x, z)]) continue;
      const t = t0 + rand() * 1.6, r = rand();
      if (r < 0.007) {
        add(x, h + 1, z, P.cobble, t);
        for (const [dx, dz] of [[1, 0], [0, 1], [-1, 0], [0, -1]]) if (rand() < 0.45 && hAt(x + dx, z + dz) === h)
          add(x + dx, h + 1, z + dz, rand() < 0.4 ? P.moss : P.cobble, t + 0.1);
        if (rand() < 0.4) add(x, h + 2, z, P.cobble, t + 0.2);
      } else if (h < 19 && r < 0.007 + flowers) {
        add(x, h + 1, z, pick(FLOWERS), t, { s: [0.32, 0.32, 0.32], oy: 0.38, jitter: 0.02 });
      } else if (h < 19 && r < 0.007 + flowers + tufts) {
        add(x, h + 1, z, mix(P.deepgrass, P.drygrass, rand() * 0.5), t, { s: [0.55, 0.3 + rand() * 0.25, 0.55] });
      } else if (h < 19 && r < 0.007 + flowers + tufts + litter) {
        add(x, h + 1, z, pick(LITTER), t, { s: [0.8, 0.1, 0.7] });
      }
      end = Math.max(end, t + 0.3);
    }
    return end;
  });

  let mailbox = null;
  if (houses.length) T = phase('Building the village', T + 0.2, t0 => {
    let end = t0;
    houses.forEach((hs, i) => {
      const s = t0 + i * 0.6, { x, z, base } = hs;
      const wall = pick(WALLS), roof = opts.houseRoofs?.[i] ?? pick(ROOFS);
      for (let y = 1; y <= 3; y++) for (let dx = 0; dx < 5; dx++) for (let dz = 0; dz < 5; dz++) {
        const edgeX = dx === 0 || dx === 4, edgeZ = dz === 0 || dz === 4;
        if (!edgeX && !edgeZ) continue;
        const t = s + y * 0.2 + rand() * 0.08;
        if (dz === 0 && dx === 2) { add(x + dx, base + y, z + dz, y < 3 ? P.door : wall, t); continue; }
        const win = y === 2 && !(edgeX && edgeZ) && (dx === 2 || dz === 2 || (dz === 4 && dx % 2) || (dz === 0 && dx % 2));
        add(x + dx, base + y, z + dz, win ? P.glass : edgeX && edgeZ ? P.log : wall, t, { m: win ? 1 : 0, jitter: 0.06 });
      }
      for (let k = 0; k <= 3; k++) {
        const y = base + 4 + k, t = s + 0.8 + k * 0.2;
        for (let dx = -1; dx <= 5; dx++) for (const dz of new Set([-1 + k, 5 - k])) {
          add(x + dx, y, z + dz, roof, t + rand() * 0.08, { jitter: 0.05 });
          if (k > 0) caps.push([x + dx, y, z + dz]);   // the eaves stay bare, to show the roof colour
        }
        for (let dz = k; dz <= 4 - k; dz++) for (const dx of [0, 4]) add(x + dx, y, z + dz, wall, t, { jitter: 0.06 });
      }
      for (let y = base + 5; y <= base + 8; y++) add(x + 3, y, z + 1, P.cobble, s + 1.6 + (y - base) * 0.05);
      for (let k = 1; k <= 3; k++) if (hAt(x + 2, z - k) >= WATER)
        add(x + 2, hAt(x + 2, z - k) + 1, z - k, P.cobble, s + 1.6 + k * 0.1, { s: [0.9, 0.12, 0.9] });
      if (i === 0) {   // a mailbox by the first house is the contact landmark
        const mx = x + 4, mz = z - 2, g = Math.max(WATER + 1, hAt(mx, mz) + 1);
        for (let k = 0; k < 2; k++) add(mx, g + k, mz, P.log, s + 1.7 + k * 0.1, { s: [0.25, 1, 0.25] });
        add(mx, g + 2, mz, 0xd8423a, s + 2, { s: [0.8, 0.6, 0.55], oy: 0.3, jitter: 0.03 });
        add(mx, g + 2, mz + 1, 0xffd23f, s + 2.1, { s: [0.12, 0.3, 0.12], oy: 0.55 }) ;
        mailbox = { ...world(mx, g + 2, mz), t: s + 2.2 };
      }
      hs.chimney = { ...world(x + 3, base + 9, z + 1), t: s + 2 };
      hs.center = world(x + 2, base + 3, z + 2);
      hs.front = world(x + 2, Math.max(WATER + 1, hAt(x + 2, z - 3) + 1), z - 3);
      hs.doneAt = s + 2.2;
      end = Math.max(end, s + 2.2);
    });
    return end;
  });

  if (season.snowCaps) T = phase('Letting the snow settle', T + 0.1, t0 => {
    for (const [x, y, z] of caps) add(x, y + 1, z, P.snow, t0 + rand() * 1.4, { s: [1, 0.3, 1], jitter: 0.03 });
    return t0 + 1.7;
  });

  if (props.length) T = phase({ snowman: 'Building a snowman', pumpkins: 'Picking pumpkins', parasols: 'Opening the parasols' }[season.prop], T + 0.1, t0 => {
    props.forEach(({ x, z, h }, i) => {
      const g = h + 1, t = t0 + i * 0.12;   // g: ground level
      if (season.prop === 'snowman') {
        const cx = x + 1, cz = z + 1;
        detail(cx, g + 0.75, cz, [1.9, 1.5, 1.9], P.snow, t);
        detail(cx, g + 2.05, cz, [1.45, 1.1, 1.45], P.snow, t + 0.2);
        detail(cx, g + 3.1, cz, [1.05, 1, 1.05], P.snow, t + 0.4);
        detail(cx, g + 2.6, cz, [1.2, 0.25, 1.2], P.red, t + 0.6);                 // scarf
        detail(cx, g + 3.05, cz - 0.8, [0.18, 0.18, 0.6], 0xf08a2c, t + 0.7);       // carrot
        for (const e of [-0.25, 0.25]) detail(cx + e, g + 3.3, cz - 0.53, [0.16, 0.16, 0.08], P.rail, t + 0.7);
        for (const e of [-1, 1]) detail(cx + e * 1.2, g + 2.2, cz, [1, 0.15, 0.15], P.trunk, t + 0.6);
        detail(cx, g + 3.65, cz, [1.4, 0.14, 1.4], P.rail, t + 0.8);               // hat
        detail(cx, g + 4.05, cz, [0.85, 0.7, 0.85], P.rail, t + 0.9);
      } else if (season.prop === 'pumpkins') {
        const s = 0.6 + rand() * 0.45;
        detail(x, g + s * 0.4, z, [s, s * 0.8, s], 0xe8792a, t);
        detail(x, g + s * 0.9, z, [0.16, 0.25, 0.16], 0x5f7a35, t + 0.1);
      } else {
        const cx = x + 1, cz = z + 1, hex = [0xe8503f, 0x2f8fd0, 0xf2b632][i % 3];
        detail(cx, g + 1.6, cz, [0.18, 3.2, 0.18], P.white, t);
        for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++)
          detail(cx + dx, g + (dx || dz ? 3.05 : 3.25), cz + dz, [1, 0.25, 1], (dx + dz) % 2 ? P.white : hex, t + 0.3);
        detail(cx + 0.7, g + 0.06, cz, [0.9, 0.12, 2], hex, t + 0.5);   // towel
      }
    });
    return t0 + props.length * 0.12 + 1;
  });

  let boat = null;
  if (pier) T = phase('Hammering the pier', T + 0.2, t0 => {
    const { cell } = pier;
    let end = t0;
    for (let i = 0; i <= L; i++) for (const j of [0, 1]) {
      const [x, z] = cell(i, j), t = t0 + i * 0.12;
      add(x, WATER, z, P.plank, t, { jitter: 0.12, s: [1, 0.35, 1], oy: 0.82 });
      if (i % 3 === 0 && i > 0) for (let y = Math.max(0, hAt(x, z) + 1); y < WATER; y++) add(x, y, z, P.log, t - 0.05, { s: [0.4, 1, 0.4] });
      end = t + 0.3;
    }
    const bs = end + 0.2;
    for (let i = L - 4; i <= L; i++) for (let j = 3; j <= 5; j++) {
      const [x, z] = cell(i, j), edge = i === L - 4 || i === L || j !== 4;
      if (j === 4 && i > L - 4 && i < L) add(x, WATER - 1, z, P.hull, bs);
      if (edge && !((i === L - 4 || i === L) && j !== 4)) add(x, WATER, z, P.hull, bs + 0.2);
    }
    const [mx, mz] = cell(L - 2, 4);
    for (let y = WATER; y <= WATER + 5; y++) add(mx, y, mz, P.log, bs + 0.4 + (y - WATER) * 0.08, { s: [0.3, 1, 0.3] });
    for (let y = WATER + 2; y <= WATER + 5; y++) for (const i of [L - 3, L - 1]) {
      if (y === WATER + 5 && i === L - 1) continue;
      const [x, z] = cell(i, 4);
      add(x, y, z, P.sail, bs + 0.9 + (y - WATER) * 0.08, { s: [0.15, 1, 1], jitter: 0.03 });
    }
    boat = { ...world(mx, WATER + 2, mz), dir: pier.dir };
    return bs + 1.5;
  });

  if (season.frozen) T = phase('Freezing the shallows', T + 0.1, t0 => {
    // ice floes drift clear of the pier and boat
    const spots = order.filter(([x, z]) => hAt(x, z) >= 0 && hAt(x, z) <= WATER - 3).slice(0, 34);
    for (const [cx, cz] of spots) {
      const R = 1 + rand() * 1.6, t = t0 + rand() * 0.8;
      for (let dx = -2; dx <= 2; dx++) for (let dz = -2; dz <= 2; dz++) {
        const x = cx + dx, z = cz + dz;
        if (Math.hypot(dx, dz) > R || hAt(x, z) >= WATER - 1 || nearPier.has(`${x},${z}`)) continue;
        add(x, WATER, z, 0xe8f4fb, t, { s: [1, 0.5, 1], oy: 0.05, jitter: 0.03 });
      }
    }
    return t0 + 1.1;
  });

  // a flag on the highest point marks the skills landmark
  let pk = { x: 0, z: 0, h: -1 };
  for (let x = 0; x < N; x++) for (let z = 0; z < N; z++) if (hAt(x, z) > pk.h) pk = { x, z, h: hAt(x, z) };
  const peak = world(pk.x, pk.h, pk.z);
  let summit = null;
  T = phase('Planting a flag on the summit', T + 0.2, t0 => {
    // just the pole here: the cloth (with the 42 logo) is drawn by the scene, see world.js
    const POLE = 8;
    for (let k = 1; k <= POLE; k++) add(pk.x, pk.h + k, pk.z, P.log, t0 + k * 0.08, { s: [0.25, 1, 0.25] });
    summit = { ...world(pk.x + 2, pk.h + 5, pk.z), pole: { ...world(pk.x, pk.h + POLE + 1, pk.z) }, t: t0 + POLE * 0.08 + 0.3 };
    return summit.t + 1.2;
  });

  let lighthouse = null;
  if (lh) T = phase('Raising the lighthouse', T + 0.2, t0 => {
    const TALL = 12, foot = [[0, 0], [1, 0], [0, 1], [1, 1]];
    for (let y = lh.base + 1; y <= lh.base + TALL; y++) {
      const level = y - lh.base;
      for (const [dx, dz] of foot)
        add(lh.x + dx, y, lh.z + dz, Math.floor((level - 1) / 2) % 2 ? P.white : P.red, t0 + level * 0.12, { jitter: 0.03 });
    }
    const gy = lh.base + TALL + 1, gt = t0 + (TALL + 1) * 0.12;
    for (let dx = -1; dx <= 2; dx++) for (let dz = -1; dz <= 2; dz++) {
      if (dx >= 0 && dx <= 1 && dz >= 0 && dz <= 1) continue;
      add(lh.x + dx, gy - 1, lh.z + dz, P.rail, gt, { s: [1, 0.2, 1], oy: 0.9, jitter: 0.02 });
    }
    for (const [dx, dz] of [[0, 0], [1, 0], [0, 1], [1, 1]]) add(lh.x + dx, gy + 2, lh.z + dz, P.red, gt + 0.3, { jitter: 0.03 });
    add(lh.x, gy + 3, lh.z, P.roof, gt + 0.4, { s: [0.6, 0.6, 0.6], oy: 0.3 });
    lighthouse = { x: lh.x + 0.5 - center, y: gy + 1, z: lh.z + 0.5 - center, base: lh.base, t: gt + 0.6 };
    return lighthouse.t + 1;
  });

  blocks.sort((a, b) => a.t - b.t);
  return {
    blocks, phases, end: T,
    landmarks: { lighthouse, houses, peak, summit, boat, mailbox, pond: pond && world(pond.x, pond.level, pond.z) },
  };
}
