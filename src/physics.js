// Physics: AABB collision + ray-vs-AABB for a flat arena shooter
// Entity = cylinder-ish AABB: radius r, height h, pos.y = feet

function overlaps(px, py, pz, r, h, s) {
  return (px + r > s.minX && px - r < s.maxX &&
          pz + r > s.minZ && pz - r < s.maxZ &&
          py + h > s.minY && py < s.maxY);
}

// Push entity out of any solid it overlaps (horizontal only)
export function resolveCollisions(pos, r, h, solids) {
  for (let iter = 0; iter < 4; iter++) {
    let moved = false;
    for (const s of solids) {
      if (!overlaps(pos.x, pos.y, pos.z, r, h, s)) continue;
      const dxL = (pos.x + r) - s.minX;
      const dxR = s.maxX - (pos.x - r);
      const dzF = (pos.z + r) - s.minZ;
      const dzB = s.maxZ - (pos.z - r);
      const pen = Math.min(dxL, dxR, dzF, dzB);
      if (pen === dxL) pos.x -= dxL;
      else if (pen === dxR) pos.x += dxR;
      else if (pen === dzF) pos.z -= dzF;
      else pos.z += dzB;
      moved = true;
    }
    if (!moved) break;
  }
}

// Highest support surface under feet (ground = 0)
export function supportHeight(pos, r, solids) {
  let y = 0;
  for (const s of solids) {
    if (pos.x + r > s.minX && pos.x - r < s.maxX &&
        pos.z + r > s.minZ && pos.z - r < s.maxZ) {
      if (s.maxY <= pos.y + 0.45) y = Math.max(y, s.maxY);
    }
  }
  return y;
}

// Ray vs all solid AABBs; returns hit distance or null
export function rayAABB(ox, oy, oz, dx, dy, dz, maxDist, solids) {
  let best = null;
  for (const s of solids) {
    let tmin = 0, tmax = maxDist;
    let ok = true;
    const o = [ox, oy, oz], d = [dx, dy, dz];
    const mn = [s.minX, s.minY, s.minZ], mx = [s.maxX, s.maxY, s.maxZ];
    for (let i = 0; i < 3; i++) {
      if (Math.abs(d[i]) < 1e-9) {
        if (o[i] < mn[i] || o[i] > mx[i]) { ok = false; break; }
        continue;
      }
      let t1 = (mn[i] - o[i]) / d[i], t2 = (mx[i] - o[i]) / d[i];
      if (t1 > t2) { const t = t1; t1 = t2; t2 = t; }
      if (t1 > tmin) tmin = t1;
      if (t2 < tmax) tmax = t2;
      if (tmin > tmax) { ok = false; break; }
    }
    if (ok && tmax > 0 && (best === null || tmin < best)) best = tmin;
  }
  return best;
}
