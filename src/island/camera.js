// Free camera (OrbitControls) plus named viewpoints the camera can fly to.
// Flights arc upward so they pass over the island instead of through it.
import { Vector3, MathUtils } from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

const v = (x, y, z) => new Vector3(x, y, z);
const outward = p => { const l = Math.hypot(p.x, p.z) || 1; return { x: p.x / l, z: p.z / l }; };
const ease = t => t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;

export function createCamera(camera, dom, landmarks, { occluded = null } = {}) {
  let lighthouse, houses, peak, boat, mailbox, village;
  /** point the views at another island's landmarks */
  function setLandmarks(l) {
    ({ lighthouse, houses, peak, boat, mailbox } = l);
    village = houses.length
      ? houses.reduce((a, h) => a.add(v(h.center.x, h.center.y, h.center.z)), v(0, 0, 0)).divideScalar(houses.length)
      : v(0, 8, 0);
  }
  setLandmarks(landmarks);

  // viewpoint name -> { pos, look }
  const views = {
    overview: () => ({ pos: v(96, 74, 96), look: v(0, 6, 0) }),
    village: () => ({ pos: village.clone().add(v(18, 36, -42)), look: village.clone() }),
    lighthouse: () => {
      if (!lighthouse) return views.overview();
      const u = outward(lighthouse), L = v(lighthouse.x, lighthouse.y, lighthouse.z);
      return { pos: L.clone().add(v(u.x * 22 - u.z * 12, 2, u.z * 22 + u.x * 12)), look: L.clone().add(v(-u.x * 6, -4, -u.z * 6)) };
    },
    summit: () => {
      const u = outward(peak.x || peak.z ? peak : { x: 1, z: 0 }), P = v(peak.x, peak.y, peak.z);
      return { pos: P.clone().add(v(u.x * 30 - u.z * 14, 12, u.z * 30 + u.x * 14)), look: P.clone().add(v(0, -3, 0)) };
    },
    harbour: () => {
      if (!boat) return views.overview();
      const [dx, dz] = boat.dir, B = v(boat.x, boat.y, boat.z);
      return { pos: B.clone().add(v(dx * 18 + dz * 11, 7, dz * 18 + dx * 11)), look: B.clone().add(v(-dx * 7, 0, -dz * 7)) };
    },
    mailbox: () => {
      if (!mailbox) return views.village();
      const M = v(mailbox.x, mailbox.y, mailbox.z);
      return { pos: M.clone().add(v(7, 17, -13)), look: M.clone().add(v(-1, -1, 2)) };
    },
  };
  // look at each house from outside the village so neighbours don't block it
  const houseView = i => {
    const h = houses[i];
    if (!h) return views.village();
    const c = v(h.center.x, h.center.y, h.center.z);
    let ox = c.x - village.x, oz = c.z - village.z;
    const l = Math.hypot(ox, oz);
    if (l < 1) { ox = 0; oz = -1; } else { ox /= l; oz /= l; }
    return { pos: c.clone().add(v(ox * 17 + oz * 5, 25, oz * 17 - ox * 5)), look: c.clone().add(v(0, 0, 0)) };
  };

  // What each view must actually show: points on the subject, and how close to each point
  // a voxel may sit before it counts as an obstacle (the subject's own walls and roof).
  const subjects = {
    village: () => houses.map(h => ({ p: v(h.center.x, h.center.y + 4, h.center.z), skip: 4.5 })),
    lighthouse: () => lighthouse ? [{ p: v(lighthouse.x, lighthouse.y, lighthouse.z), skip: 2.5 }] : [],
    summit: () => [{ p: v(peak.x, peak.y, peak.z), skip: 4 }],
    harbour: () => boat ? [{ p: v(boat.x, boat.y + 1, boat.z), skip: 3.5 }] : [],
    mailbox: () => mailbox ? [{ p: v(mailbox.x, mailbox.y, mailbox.z), skip: 2 }] : [],
  };
  const houseSubject = i => houses[i] ? [{ p: v(houses[i].center.x, houses[i].center.y + 4, houses[i].center.z), skip: 4.5 }] : [];

  // Keep the designed angle when nothing is in the way; otherwise turn around the subject
  // and/or rise above it until no hill, tree or building hides it.
  const ANGLES = [0, 30, -30, 60, -60, 90, -90, 120, -120, 150, -150, 180];
  const RISES = [{ up: 1, out: 1 }, { up: 1.5, out: 0.9 }, { up: 2.2, out: 0.75 }];
  const candidates = ANGLES.flatMap(a => RISES.map((r, k) => ({ a: a * Math.PI / 180, ...r, cost: Math.abs(a) / 30 + k * 2.5 })))
    .sort((x, y) => x.cost - y.cost);
  function unobstructed(goal, points) {
    if (!occluded || !points.length) return goal;
    const off = goal.pos.clone().sub(goal.look);
    let best = null, bestSeen = -1;
    for (const c of candidates) {
      const cos = Math.cos(c.a), sin = Math.sin(c.a);
      const pos = goal.look.clone().add(v((off.x * cos - off.z * sin) * c.out, off.y * c.up, (off.x * sin + off.z * cos) * c.out));
      const seen = points.filter(({ p, skip }) => !occluded(pos, p, skip)).length;
      if (seen === points.length) return { pos, look: goal.look };
      if (seen > bestSeen) { bestSeen = seen; best = pos; }
    }
    return { pos: best, look: goal.look };
  }

  const controls = new OrbitControls(camera, dom);
  controls.enableDamping = true;
  controls.dampingFactor = 0.08;
  controls.autoRotate = true;
  controls.autoRotateSpeed = 0.35;
  controls.maxPolarAngle = Math.PI * 0.485;
  controls.minDistance = 6;
  controls.maxDistance = 260;
  controls.zoomToCursor = true;
  controls.addEventListener('start', () => { controls.autoRotate = false; flight = null; });

  const start = views.overview();
  camera.position.copy(start.pos).add(v(40, 30, 40));
  controls.target.copy(start.look);

  // After a focus (house, lighthouse…) the orbit pivot sits on that spot. Zooming out
  // slides the pivot back to the island centre, so the wide view turns around the
  // middle again. Orbiting and panning never change the distance, so they're untouched.
  const ISLAND_CENTER = start.look.clone();
  const OVERVIEW_DIST = start.pos.distanceTo(start.look);
  const shift = new Vector3();
  let lastDist = camera.position.distanceTo(controls.target);
  function recenterOnZoomOut() {
    const d = camera.position.distanceTo(controls.target);
    if (d > lastDist + 1e-3) {
      const f = MathUtils.clamp((d - lastDist) / Math.max(OVERVIEW_DIST - lastDist, 15), 0, 1);
      shift.subVectors(ISLAND_CENTER, controls.target).multiplyScalar(f);
      controls.target.add(shift);
      camera.position.add(shift);
    }
    lastDist = d;
  }

  let flight = null;
  function flyTo(view, duration = 1.8) {
    const goal = typeof view === 'number'
      ? unobstructed(houseView(view), houseSubject(view))
      : unobstructed(views[view](), subjects[view]?.() ?? []);
    const from = { pos: camera.position.clone(), look: controls.target.clone() };
    const dist = from.pos.distanceTo(goal.pos);
    flight = { from, goal, t: 0, duration: duration * MathUtils.clamp(dist / 80, 0.6, 1.3), lift: Math.min(35, dist * 0.3) };
    controls.autoRotate = false;
  }

  return {
    controls,
    flyTo,
    setLandmarks,
    get flying() { return !!flight; },
    update(dt) {
      if (flight) {
        flight.t = Math.min(1, flight.t + dt / flight.duration);
        const e = ease(flight.t);
        camera.position.lerpVectors(flight.from.pos, flight.goal.pos, e);
        camera.position.y += Math.sin(Math.PI * e) * flight.lift;
        controls.target.lerpVectors(flight.from.look, flight.goal.look, e);
        camera.lookAt(controls.target);
        if (flight.t >= 1) flight = null;
        lastDist = camera.position.distanceTo(controls.target);
        return;
      }
      // keep panning on the island
      const t = controls.target, r = Math.hypot(t.x, t.z);
      if (r > 75) { t.x *= 75 / r; t.z *= 75 / r; }
      t.y = MathUtils.clamp(t.y, 0, 40);
      controls.update(dt);
      recenterOnZoomOut();
    },
  };
}
