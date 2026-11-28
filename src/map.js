// Arena Strike — map construction: symmetric arena with cover
import * as THREE from 'three';

export function buildWorld(scene) {
  const solids = [];
  const meshes = [];

  function solidBox(x, y, z, w, h, d, color) {
    const m = new THREE.Mesh(
      new THREE.BoxGeometry(w, h, d),
      new THREE.MeshLambertMaterial({ color })
    );
    m.position.set(x, y + h / 2, z);
    scene.add(m);
    solids.push({
      minX: x - w / 2, maxX: x + w / 2,
      minY: y, maxY: y + h,
      minZ: z - d / 2, maxZ: z + d / 2,
    });
    meshes.push(m);
    return m;
  }

  // Ground
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(160, 160),
    new THREE.MeshLambertMaterial({ color: 0x6b7066 })
  );
  ground.rotation.x = -Math.PI / 2;
  scene.add(ground);

  // Outer walls
  const W = 0x8a8f98;
  solidBox(0, 0, -80, 160, 10, 4, W);
  solidBox(0, 0, 80, 160, 10, 4, W);
  solidBox(-80, 0, 0, 4, 10, 160, W);
  solidBox(80, 0, 0, 4, 10, 160, W);

  // Central structures (symmetric)
  solidBox(0, 0, 0, 22, 9, 22, 0x9aa3a8);
  solidBox(-28, 0, -14, 14, 7, 14, 0x8d99a0);
  solidBox(28, 0, 14, 14, 7, 14, 0x8d99a0);

  // Cover walls
  solidBox(-14, 0, 30, 16, 3, 2, 0x77808a);
  solidBox(14, 0, -30, 16, 3, 2, 0x77808a);
  solidBox(30, 0, 34, 2, 3, 16, 0x77808a);
  solidBox(-30, 0, -34, 2, 3, 16, 0x77808a);
  solidBox(0, 0, 52, 10, 3, 2, 0x77808a);
  solidBox(0, 0, -52, 10, 3, 2, 0x77808a);
  solidBox(-46, 0, 18, 2, 3, 16, 0x77808a);
  solidBox(46, 0, -18, 2, 3, 16, 0x77808a);

  // Raised platforms near spawns
  solidBox(-18, 0, 66, 12, 2, 12, 0x6f7c86);
  solidBox(18, 0, -66, 12, 2, 12, 0x6f7c86);

  // Spawn zones
  const spawns = {
    blue: [
      new THREE.Vector3(-10, 0, 70), new THREE.Vector3(10, 0, 70),
      new THREE.Vector3(-20, 0, 62), new THREE.Vector3(20, 0, 62),
      new THREE.Vector3(0, 0, 66),
    ],
    red: [
      new THREE.Vector3(-10, 0, -70), new THREE.Vector3(10, 0, -70),
      new THREE.Vector3(-20, 0, -62), new THREE.Vector3(20, 0, -62),
      new THREE.Vector3(0, 0, -66),
    ],
  };

  return { solids, meshes, spawns };
}
