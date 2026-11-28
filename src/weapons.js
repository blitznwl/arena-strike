// Arena Strike — hitscan weapons, hit resolution, tracers
import * as THREE from 'three';

// Apply spread cone to a direction (in world space)
export function applySpread(dir, spread) {
  const d = dir.clone();
  if (spread > 0) {
    const up = new THREE.Vector3(0, 1, 0);
    const right = new THREE.Vector3().crossVectors(d, up).normalize();
    const upv = new THREE.Vector3().crossVectors(right, d).normalize();
    d.addScaledVector(right, (Math.random() - 0.5) * spread * 2);
    d.addScaledVector(upv, (Math.random() - 0.5) * spread * 2);
    d.normalize();
  }
  return d;
}

// Hitscan against enemy parts + world meshes.
// Returns {entity, part, point, dist} or {point, dist} for world hit, or null.
const raycaster = new THREE.Raycaster();
export function hitscan(origin, dir, maxDist, team, worldMeshes, enemyParts) {
  raycaster.set(origin, dir);
  raycaster.far = maxDist;
  const hits = raycaster.intersectObjects([...enemyParts, ...worldMeshes], false);
  for (const h of hits) {
    const ent = h.object.userData.entity;
    if (ent) {
      if (ent.team === team || !ent.alive) continue; // skip own team / dead
      return { entity: ent, part: h.object.userData.part, point: h.point, dist: h.distance };
    }
    return { entity: null, point: h.point, dist: h.distance };
  }
  return null;
}

// Damage multiplier by hit part
export function partMult(part) {
  if (part === 'head') return 2.2;
  if (part === 'legs') return 0.8;
  return 1.0;
}

// --- Tracer pool ---
const tracers = [];
export function spawnTracer(scene, from, to, color = 0xffe066) {
  const g = new THREE.BufferGeometry().setFromPoints([
    from.clone(), to.clone(),
  ]);
  const m = new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0.9 });
  const line = new THREE.Line(g, m);
  line.userData.life = 0.07;
  scene.add(line);
  tracers.push(line);
}

export function updateTracers(scene, dt) {
  for (let i = tracers.length - 1; i >= 0; i--) {
    const t = tracers[i];
    t.userData.life -= dt;
    t.material.opacity = Math.max(0, t.userData.life / 0.07) * 0.9;
    if (t.userData.life <= 0) {
      scene.remove(t);
      t.geometry.dispose();
      t.material.dispose();
      tracers.splice(i, 1);
    }
  }
}
