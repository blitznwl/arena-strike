// Arena Strike — local player controller: movement, weapons, damage
import * as THREE from 'three';
import { CFG, WEAPONS } from './config.js';
import { resolveCollisions, supportHeight } from './physics.js';
import { applySpread, hitscan, partMult, spawnTracer } from './weapons.js';

const GRAVITY = -24;

export class Player {
  constructor(camera, world, ctx) {
    this.camera = camera;
    this.world = world;
    this.ctx = ctx;
    this.team = 'blue';
    this.name = 'YOU';
    this.alive = true;
    this.hp = 100;
    this.kills = 0;
    this.deaths = 0;
    this.radius = 0.35;
    this.height = 1.7;
    this.pos = new THREE.Vector3();
    this.vel = new THREE.Vector3();
    this.yaw = 0;
    this.pitch = 0;
    this.grounded = false;
    this.crouch = false;
    this.respawnTimer = 0;

    // Weapons
    this.weapons = {};
    for (const id of Object.keys(WEAPONS)) {
      this.weapons[id] = { ammo: WEAPONS[id].mag, reserve: WEAPONS[id].reserve };
    }
    this.currentWeapon = 'rifle';
    this.fireCooldown = 0;
    this.reloadTimer = 0;
    this.boltTimer = 0;   // sniper bolt action
    this.recoilPitch = 0;
    this.recoilYaw = 0;
    this.semiPressed = false;

    // View model
    this.viewGroup = new THREE.Group();
    this.buildViewModel();
    camera.add(this.viewGroup);
  }

  buildViewModel() {
    this.viewGroup.clear();
    const w = WEAPONS[this.currentWeapon];
    const mat = new THREE.MeshLambertMaterial({ color: 0x22262b });
    const gun = new THREE.Group();
    if (this.currentWeapon === 'sniper') {
      const body = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.07, 0.9), mat);
      const scope = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, 0.3), mat);
      scope.position.set(0, 0.06, -0.15);
      gun.add(body, scope);
    } else if (this.currentWeapon === 'pistol') {
      const body = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.08, 0.25), mat);
      const grip = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.12, 0.06), mat);
      grip.position.set(0, -0.08, 0.08);
      gun.add(body, grip);
    } else {
      const body = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.06, 0.7), mat);
      const mag = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.15, 0.08), mat);
      mag.position.set(0, -0.08, 0.1);
      gun.add(body, mag);
    }
    gun.position.set(0.22, -0.18, -0.45);
    this.viewGroup.add(gun);
    this.viewGun = gun;
  }

  switchWeapon(id) {
    if (!WEAPONS[id] || id === this.currentWeapon) return;
    this.currentWeapon = id;
    this.reloadTimer = 0;
    this.boltTimer = 0;
    this.buildViewModel();
    this.ctx.sfx.reload();
  }

  targetable() {
    // chest-level point for bot aiming
    return new THREE.Vector3(this.pos.x, this.pos.y + 1.1, this.pos.z);
  }

  takeDamage(dmg, part, attacker) {
    if (!this.alive) return false;
    const mult = part === 'head' ? 2.2 : part === 'legs' ? 0.8 : 1.0;
    this.hp -= dmg * mult;
    this.ctx.hud.flashDamage();
    if (this.hp <= 0) {
      this.die(attacker);
      return true;
    }
    return false;
  }

  die(attacker) {
    if (!this.alive) return;
    this.alive = false;
    this.deaths++;
    this.respawnTimer = CFG.respawnDelay;
    this.ctx.onDeath(this, attacker);
  }

  respawn() {
    const spawns = this.world.spawns[this.team];
    const s = spawns[Math.floor(Math.random() * spawns.length)];
    this.pos.set(s.x, 0, s.z);
    this.vel.set(0, 0, 0);
    this.hp = 100;
    this.alive = true;
    this.yaw = Math.PI;
    this.pitch = 0;
    for (const id in this.weapons) {
      this.weapons[id].ammo = WEAPONS[id].mag;
      this.weapons[id].reserve = WEAPONS[id].reserve;
    }
    this.reloadTimer = 0;
    this.boltTimer = 0;
    this.ctx.hud.centerMsg('');
  }

  update(dt, input) {
    if (!this.alive) {
      this.respawnTimer -= dt;
      if (this.respawnTimer <= 0) this.respawn();
      return;
    }

    // --- Movement ---
    const sprint = input.keys.has('ShiftLeft') || input.keys.has('ShiftRight');
    this.crouch = input.keys.has('ControlLeft') || input.keys.has('ControlRight');
    const speed = this.crouch ? 2.2 : (sprint ? 5.4 : 4.0);

    const fwd = new THREE.Vector3(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
    const right = new THREE.Vector3(Math.cos(this.yaw), 0, -Math.sin(this.yaw));
    const wish = new THREE.Vector3();
    if (input.keys.has('KeyW')) wish.add(fwd);
    if (input.keys.has('KeyS')) wish.sub(fwd);
    if (input.keys.has('KeyD')) wish.add(right);
    if (input.keys.has('KeyA')) wish.sub(right);
    if (wish.lengthSq() > 0) wish.normalize();

    const accel = this.grounded ? 40 : 12;
    this.vel.x += (wish.x * speed - this.vel.x) * Math.min(1, accel * dt);
    this.vel.z += (wish.z * speed - this.vel.z) * Math.min(1, accel * dt);

    this.vel.y += GRAVITY * dt;
    if (this.grounded && input.keys.has('Space')) {
      this.vel.y = 7.0;
      this.grounded = false;
    }

    this.pos.x += this.vel.x * dt;
    this.pos.z += this.vel.z * dt;
    resolveCollisions(this.pos, this.radius, this.height, this.world.solids);
    this.pos.y += this.vel.y * dt;
    const support = supportHeight(this.pos, this.radius, this.world.solids);
    if (this.pos.y <= support) {
      this.pos.y = support;
      this.vel.y = 0;
      this.grounded = true;
    } else {
      this.grounded = false;
    }

    // --- Camera ---
    const eyeH = this.crouch ? 1.1 : 1.55;
    this.camera.position.set(this.pos.x, this.pos.y + eyeH, this.pos.z);
    this.camera.rotation.set(0, 0, 0);
    this.camera.rotateY(this.yaw);
    this.camera.rotateX(this.pitch);

    // --- Weapons ---
    const w = WEAPONS[this.currentWeapon];
    const ws = this.weapons[this.currentWeapon];
    this.fireCooldown -= dt;
    this.boltTimer -= dt;
    if (this.reloadTimer > 0) {
      this.reloadTimer -= dt;
      if (this.reloadTimer <= 0) {
        const need = w.mag - ws.ammo;
        const take = Math.min(need, ws.reserve);
        ws.ammo += take;
        ws.reserve -= take;
      }
    }

    // Recoil recovery
    this.recoilPitch = Math.max(0, this.recoilPitch - dt * 0.06 * (w.recoil * 100));
    this.recoilYaw *= 0.5;

    // Auto reload
    if (ws.ammo === 0 && this.reloadTimer <= 0 && ws.reserve > 0) this.startReload();

    // Firing
    const wantFire = w.auto ? input.mouseDown : input.mouseDown && !this.semiFired;
    if (w.auto === false && !input.mouseDown) this.semiFired = false;

    if (wantFire && this.fireCooldown <= 0 && this.reloadTimer <= 0 && this.boltTimer <= 0) {
      if (ws.ammo > 0) this.fire();
      else if (ws.reserve > 0) this.startReload();
    }

    // View model bob + recoil
    if (this.viewGun) {
      const moving = wish.lengthSq() > 0 && this.grounded;
      const t = performance.now() / 1000;
      const bob = moving ? Math.sin(t * 8) * 0.006 : 0;
      this.viewGun.position.z = -0.45 + bob;
      this.viewGun.rotation.x = -this.recoilPitch * 4;
    }
  }

  startReload() {
    const w = WEAPONS[this.currentWeapon];
    const ws = this.weapons[this.currentWeapon];
    if (this.reloadTimer > 0 || ws.ammo >= w.mag || ws.reserve <= 0) return;
    this.reloadTimer = w.reload;
    this.ctx.sfx.reload();
  }

  fire() {
    const w = WEAPONS[this.currentWeapon];
    const ws = this.weapons[this.currentWeapon];
    ws.ammo--;
    this.fireCooldown = 60 / w.rpm;
    if (!w.auto) this.semiFired = true;
    if (w.scoped) this.boltTimer = 1.1;

    // Recoil kick
    this.recoilPitch += w.recoil;
    this.recoilYaw += (Math.random() - 0.5) * w.recoil * 0.5;

    // Spread: base + movement + fire buildup
    const moving = Math.hypot(this.vel.x, this.vel.z) > 1;
    const spread = (moving ? w.moveSpread : w.spread) + this.recoilPitch;

    // Shot direction from camera
    const origin = new THREE.Vector3();
    this.camera.getWorldPosition(origin);
    const dir = new THREE.Vector3();
    this.camera.getWorldDirection(dir);
    const shotDir = applySpread(dir, spread);

    const hit = hitscan(origin, shotDir, 200, this.team, this.world.meshes, this.ctx.enemyParts);
    const muzzle = origin.clone().addScaledVector(dir, 0.5);
    if (hit) {
      spawnTracer(this.ctx.scene, muzzle, hit.point);
      if (hit.entity) {
        const died = hit.entity.takeDamage(w.dmg, hit.part, this);
        this.ctx.onPlayerHit(this, hit.entity, died, w.name);
      }
    } else {
      spawnTracer(this.ctx.scene, muzzle, origin.clone().addScaledVector(shotDir, 200));
    }
    this.ctx.sfx.gunshot(this.currentWeapon);
  }
}
