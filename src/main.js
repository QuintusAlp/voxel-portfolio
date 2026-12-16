import './style.css';
import content from './content.js';
import { getProjects, langColor, hex } from './projects.js';
import { generate } from './island/generate.js';
import { createWorld } from './island/world.js';
import { createCamera } from './island/camera.js';
import { createLetter } from './letter.js';

const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const coarse = matchMedia('(pointer: coarse)').matches;
const { featured, rest, languages, user } = getProjects();
const ghUrl = user?.url ?? `https://github.com/${content.github}`;
const contactUrl = content.email ? `mailto:${content.email}` : content.linkedin || ghUrl;
const SEGMENTS = 24;

// ---------- static bits ----------
$('brand-name').textContent = content.name;
$('brand-role').textContent = `${content.role} · ${content.school}`;
$('links').innerHTML = [
  content.linkedin && `<a href="${esc(content.linkedin)}" target="_blank" rel="noopener">LinkedIn</a>`,
  content.email && `<a href="mailto:${esc(content.email)}">Email</a>`,
  content.cv && `<a href="${esc(content.cv)}" target="_blank" rel="noopener">CV</a>`,
].filter(Boolean).join('');
$('build-bar').innerHTML = '<i></i>'.repeat(SEGMENTS);

// text version of everything: read by screen readers, shown when WebGL is missing
$('fallback').innerHTML = `
  <h1>${esc(content.name)}</h1>
  <p>${esc(content.role)} · ${esc(content.school)} · ${esc(content.location)}</p>
  <h2>About</h2>${content.about.map(p => `<p>${esc(p)}</p>`).join('')}
  <h2>Projects</h2><ul>${featured.map(p => `<li><a href="${esc(p.url)}">${esc(p.name)}</a> (${esc(p.language ?? '')}): ${esc(p.blurb)}</li>`).join('')}</ul>
  <p>More: ${rest.map(r => `<a href="${esc(r.url)}">${esc(r.name)}</a>`).join(', ')}</p>
  <h2>Skills</h2><p>${languages.map(l => `${esc(l.name)} (${l.repos})`).join(', ')}. Tools: ${content.tools.map(esc).join(', ')}.</p>
  <h2>Journey</h2><ul>${content.journey.map(j => `<li><b>${esc(j.when)}: ${esc(j.title)}</b>. ${esc(j.text)}</li>`).join('')}</ul>
  <h2>Contact</h2><p><a href="${esc(contactUrl)}">Get in touch</a> · <a href="${esc(ghUrl)}">GitHub</a></p>`;

const open = url => url.startsWith('mailto:') ? (location.href = url) : window.open(url, '_blank', 'noopener');
const letter = createLetter(content, ghUrl, { reduced });
// a landmark either opens a link or runs its own action (the mailbox opens the letter)
const activate = t => t.action ? t.action() : open(t.url);

// ---------- 3D ----------
const canvas = $('scene');
let world = null;
try {
  world = createWorld(canvas, { lowPower: coarse || innerWidth < 760 });
} catch (err) {
  document.body.classList.add('no-webgl');
  console.warn('WebGL unavailable, showing the text-only portfolio.', err);
}

// A new random island on every visit, unless content.seed or ?seed=N picks one.
// Not every seed fits all the landmarks, so step to the next seed until one does
// (about half of them fit six houses).
function pickIsland() {
  const houseRoofs = featured.map(p => langColor(p.language));
  const asked = parseInt(new URLSearchParams(location.search).get('seed'), 10);
  const start = Number.isInteger(asked) ? asked : Number.isInteger(content.seed) ? content.seed
    : crypto.getRandomValues(new Uint32Array(1))[0] >>> 1;
  for (let s = start; s < start + 60; s++) {
    const gen = generate(s, { houseRoofs });
    const L = gen.landmarks;
    if (L.houses.length >= featured.length && L.lighthouse && L.boat && L.mailbox && L.summit) return { gen, seed: s };
  }
  return { gen: generate(start, { houseRoofs }), seed: start };
}

if (world) {
  const { gen, seed } = pickIsland();
  world.load(gen, seed);
  const cam = createCamera(world.camera, canvas, gen.landmarks, { occluded: world.occluded });
  if (reduced) world.skip();

  // Clickable landmarks, each with a sign above it.
  // every sign shows only when the camera is this close to it (world units)
  const SIGN_RANGE = 90;
  // The summit and boat can get entries here later.
  const LANDMARKS = {
    lighthouse: { label: 'Profile', url: ghUrl },
    mailbox: { label: 'Contact', action: () => letter.open() },
  };
  const targets = world.hotspots.flatMap(h => {
    if (h.kind === 'house' && h.i < featured.length)
      return [{ h, label: featured[h.i].name, url: featured[h.i].url, near: SIGN_RANGE }];
    if (LANDMARKS[h.kind]) return [{ h, ...LANDMARKS[h.kind], near: SIGN_RANGE }];
    return [];
  });
  const NAV = { lighthouse: 'lighthouse', summit: 'summit', harbour: 'boat', mailbox: 'mailbox' };
  const targetOf = h => targets.find(t => t.h === h);
  for (const t of targets) {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'sign hide'; b.tabIndex = -1;
    b.textContent = t.label;
    b.onclick = () => activate(t);
    b.onpointerenter = () => { hovered = t; };
    b.onpointerleave = () => { if (hovered === t) hovered = null; };
    $('labels').appendChild(b);
    t.el = b;
  }

  // state
  let hovered = null, focused = null, mouse = null, buildSpeed = 2.2, houseIdx = -1;
  const navBtns = [...document.querySelectorAll('[data-go]')];
  const setNav = view => navBtns.forEach(b => b.classList.toggle('on', b.dataset.go === view));

  function go(view) {
    buildSpeed = 9;
    hovered = null;
    $('pager').hidden = view !== 'village';
    setNav(view);
    cam.flyTo(view, reduced ? 0.01 : 1.8);
    houseIdx = -1;
    $('pager-name').textContent = `${featured.length} projects · browse`;
    focused = targets.find(t => t.h.kind === NAV[view]) ?? null;
  }
  function showHouse(i) {
    houseIdx = (i + featured.length) % featured.length;
    $('pager-name').textContent = `${houseIdx + 1}/${featured.length} · ${featured[houseIdx].name}`;
    cam.flyTo(houseIdx, reduced ? 0.01 : 1.6);
    focused = targets.find(t => t.h.kind === 'house' && t.h.i === houseIdx) ?? null;
  }
  navBtns.forEach(b => b.onclick = () => go(b.dataset.go));
  $('prev').onclick = () => showHouse(houseIdx - 1);
  $('next').onclick = () => showHouse(houseIdx + 1);
  $('brand').onclick = () => { go('overview'); setNav(null); };
  $('skip').onclick = () => world.skip();
  cam.controls.addEventListener('start', () => { focused = null; });

  // day / sunset
  let dusk = 0, duskTarget = 0;
  $('time').onclick = () => {
    duskTarget = duskTarget ? 0 : 1;
    $('time').classList.toggle('on', !!duskTarget);
    $('time').setAttribute('aria-pressed', String(!!duskTarget));
    $('time').textContent = duskTarget ? 'Day' : 'Sunset';
  };

  // pointer: hover highlights a sign, a click (not a drag) opens the link
  const pickTarget = (x, y) => { const h = world.pick(x, y); return h ? targetOf(h) ?? null : null; };
  let down = null;
  canvas.addEventListener('pointermove', e => { mouse = { x: e.clientX, y: e.clientY, type: e.pointerType, dragging: e.buttons !== 0 }; });
  canvas.addEventListener('pointerleave', () => { mouse = null; hovered = null; });
  canvas.addEventListener('pointerdown', e => { down = { x: e.clientX, y: e.clientY, t: performance.now() }; });
  canvas.addEventListener('pointerup', e => {
    if (!down) return;
    const tap = Math.hypot(e.clientX - down.x, e.clientY - down.y) < 6 && performance.now() - down.t < 600;
    down = null;
    const t = tap && pickTarget(e.clientX, e.clientY);
    if (t) activate(t);
  });

  const resize = () => world.resize(innerWidth, innerHeight);
  addEventListener('resize', resize);
  resize();

  // HUD
  const bar = [...$('build-bar').children];
  const hint = $('hint');
  hint.innerHTML = coarse
    ? '<b>Drag</b> to orbit · <b>Pinch</b> to zoom · <b>Tap</b> a house, the lighthouse or the mailbox to open it'
    : '<b>Drag</b> to orbit · <b>Right-drag</b> to pan · <b>Scroll</b> to zoom · <b>Click</b> a house, the lighthouse or the mailbox to open it';
  let finished = false;

  let last = performance.now();
  const frame = now => {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    world.update(dt, now, buildSpeed);
    dusk += (duskTarget - dusk) * Math.min(1, dt * 1.5);
    world.setDusk(dusk);
    cam.update(dt);
    world.render();

    if (mouse && mouse.type === 'mouse' && !mouse.dragging && !cam.flying && !(hovered && hovered.el.matches(':hover')))
      hovered = pickTarget(mouse.x, mouse.y);
    canvas.className = hovered ? 'point' : 'grab';
    const active = hovered ?? (cam.flying ? null : focused);
    world.highlight(active?.h ?? null);   // the lighthouse lamp glows brighter; nothing else changes

    for (const t of targets) {
      const p = world.toScreen(t.h.anchor);
      const d = world.camera.position.distanceTo(t.h.anchor);
      const show = world.isReady(t.h) && p.visible && (d < t.near || active === t)
        && !world.occluded(world.camera.position, t.h.anchor);   // hide signs behind hills, trees, buildings
      t.el.classList.toggle('hide', !show);
      t.el.classList.toggle('on', active === t);
      if (show) t.el.style.transform = `translate(${p.x}px, ${p.y}px) translate(-50%, -100%)`;
    }

    if (!finished) {
      const pr = world.progress();
      const lit = Math.round(Math.min(1, Math.max(0, pr.t / pr.end)) * SEGMENTS);
      bar.forEach((b, i) => b.classList.toggle('on', i < lit));
      $('build-label').textContent = pr.label;
      $('build-count').textContent = `${pr.done.toLocaleString()} voxels`;
      if (pr.finished) { finished = true; $('build').hidden = true; hint.hidden = false; }
    }
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}
