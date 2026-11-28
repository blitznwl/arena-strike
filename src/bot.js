// Arena Strike — AI bots: patrol / engage / strafe / shoot state machine
import * as THREE from 'three';
import { CFG, BOT_GUN } from './config.js';
import { resolveCollisions, supportHeight, rayAABB } from './physics.js';
import { hitscan, applySpread, partMult, spawnTracer } from './weapons.js';

let nextId = 1;

export class Bot {
  constructor(team, name, world, ctx) {
    this.id = nextId++;
    this.team = team;
    this.name = name;
    this.world = world;
    this.ctx = ctx;
    this.radius = 0.35;
    this.height = 1.8;
    this.hp = 100;
    this.alive = false;
    this.kills = 0;
    this.deaths = 0;
    this.pos = new THREE.Vector3();
    this.yaw = 0;
    this.fireTimer = 0;
    this.perceptionTimer = 0;
    this.strafeTimer = 0;
    this.strafeDir = 1;
    this.patrolTarget = null;
    this.respawnTimer = 0;
    this.target = null;
    this.buildMesh();
    this.respawn();
  }

  buildMesh() {
    const tc = CFG.teams[this.team].color;
    const bodyMat = new THREE.MeshLambertMaterial({ color: tc });
    const darkMat = new THREE.MeshLambertMaterial({ color: 0x333333 });
    this.group = new THREE.Group();

    const legs = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.85, 0.5), darkMat);
    legs.position.y = 0.425;
    legs.userData.part = 'legs';
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.95, 0.55), bodyMat);
    body.position.y = 1.325;
    body.userData.part = 'body';
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.35, 0.35), bodyMat);
    head.position.y = 1.975;
    head.userData.part = 'head';
    const gun = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.15, 0.9), darkMat);
    gun.position.set(0.25, 1.4, 0.5);
    this.group.add(legs, body, head, gun);
    this.parts = [legs, body, head];
    for (const p of this.parts) p.userData.entity = this;
    this.gunMesh = gun;
    this.group.visible = false;
  }

  eyePos(out) {
    out.set(this.pos.x, this.pos.y + 1.7, this.pos.z);
    return out;
  }

  respawn() {
    const spawns = this.world.spawns[this.team];
    const s = spawns[Math.floor(Math.random() * spawns.length)];
    this.pos.set(s.x + (Math.random() - 0.5) * 6, 0, s.z + (Math.random() - 0.5) * 6);
    this.yaw = this.team === 'blue' ? Math.PI : 0;
    this.hp = 100;
    this.alive = true;
    this.target = null;
    this.group.visible = true;
    this.group.position.copy(this.pos);
    this.group.rotation.y = this.yaw;
  }

  takeDamage(dmg, part, attacker) {
    if (!this.alive) return false;
    const mult = part === 'head' ? 2.2 : part === 'legs' ? 0.8 : 1.0;
    this.hp -= dmg * mult;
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
    this.group.visible = false;
    this.respawnTimer = CFG.respawnDelay;
    this.ctx.onDeath(this, attacker);
  }

  update(dt) {
    if (!this.alive) {
      this.respawnTimer -= dt;
      if (this.respawnTimer <= 0) this.respawn();
      return;
    }

    // Perception: pick nearest visible enemy
    this.perceptionTimer -= dt;
    if (this.perceptionTimer <= 0) {
      this.perceptionTimer = 0.25 + Math.random() * 0.2;
      this.target = this.findTarget();
    }

    const move = new THREE.Vector3();
    if (this.target && this.target.alive) {
      const toT = new THREE.Vector3().subVectors(this.target.pos, this.pos);
      toT.y = 0;
      const dist = toT.length();
      this.yaw = Math.atan2(toT.x, toT.z);

      // Strafe around target
      this.strafeTimer -= dt;
      if (this.strafeTimer <= 0) {
        this.strafeTimer = 1 + Math.random() * 1.5;
        this.strafeDir = Math.random() < 0.5 ? -1 : 1;
      }
      const perp = new THREE.Vector3(-toT.z, 0, toT.x).normalize();
      move.addScaledVector(perp, this.strafeDir);
      if (dist > 25) move.addScaledVector(toT.clone().normalize(), 1);
      else if (dist < 8) move.addScaledVector(toT.clone().normalize(), -0.5);

      // Shoot
      this.fireTimer -= dt;
      if (this.fireTimer <= 0 && dist < BOT_GUN.range) {
        this.fireTimer = 60 / BOT_GUN.rpm;
        this.shoot();
      }
    } else {
      // Patrol toward mid / own half
      if (!this.patrolTarget || this.pos.distanceTo(this.patrolTarget) < 3) {
        const z0 = this.team === 'blue' ? -20 : 0;
        const z1 = this.team === 'blue' ? 20 : 60;
        this.patrolTarget = new THREE.Vector3(
          (Math.random() - 0.5) * 100, 0,
          z0 + Math.random() * (z1 - z0)
        );
      }
      const to = new THREE.Vector3().subVectors(this.patrolTarget, this.pos);
      to.y = 0;
      if (to.length() > 2) {
        move.copy(to.normalize());
        this.yaw = Math.atan2(to.x, to.z) + Math.PI;
      }
    }

    // Move with collisions
    const speed = 3.2;
    if (move.lengthSq() > 0) {
      move.normalize().multiplyScalar(speed * dt);
      this.pos.add(move);
      resolveCollisions(this.pos, this.radius, this.height, this.world.solids);
    }
    const support = supportHeight(this.pos, this.radius, this.world.solids);
    if (this.pos.y < support) this.pos.y = support;

    this.group.position.copy(this.pos);
    this.group.rotation.y = this.yaw;
  }

  findTarget() {
    let best = null, bestDist = 45;
    for (const e of this.ctx.entities) {
      if (e === this || !e.alive || e.team === this.team) continue;
      const eye = new THREE.Vector3();
      this.eyePos(eye);
      const tp = e.targetable ? e.targetable() : new THREE.Vector3(e.pos.x, e.pos.y + 1.2, e.pos.z);
      const d = eye.distanceTo(tp);
      if (d > bestDist) continue;
      const dir = tp.clone().sub(eye).normalize();
      const wallHit = rayAABB(eye.x, eye.y, eye.z, dir.x, dir.y, dir.z, d, this.world.solids);
      if (wallHit !== null && wallHit < d - 0.5) continue;
      best = e; bestDist = d;
    }
    return best;
  }

  shoot() {
    const eye = new THREE.Vector3();
    this.eyePos(eye);
    const tp = this.target.targetable
      ? this.target.targetable()
      : new THREE.Vector3(this.target.pos.x, this.target.pos.y + 1.2, this.target.pos.z);
    const dir = tp.clone().sub(eye).normalize();
    const spread = BOT_GUN.spread + Math.random() * 0.01;
    dir.x += (Math.random() - 0.5) * spread;
    dir.y += (Math.random() - 0.5) * spread;
    dir.normalize();

    const hit = hitscan(eye, dir, BOT_GUN.range, this.team, this.world.meshes, this.ctx.enemyParts);
    const from = eye.clone().addScaledVector(dir, 1.2);
    if (hit) {
      spawnTracer(this.ctx.scene, from, hit.point, 0xff5a4d);
      if (hit.entity) {
        const died = hit.entity.takeDamage(BOT_GUN.dmg, hit.part, this);
        this.ctx.onPlayerHit(this, hit.entity, died, 'Carbine');
      }
    } else {
      spawnTracer(this.ctx.scene, from, eye.clone().addScaledVector(dir, BOT_GUN.range), 0xff5a4d);
    }
  }
}
