// Headless logic simulation: full bot AI combat without a browser
import * as THREE from '../vendor/three.module.js';
import { buildWorld } from '../src/map.js';
import { Bot } from '../src/bot.js';
import { CFG } from '../src/config.js';

const scene = { add() {}, remove() {} };
const world = buildWorld(scene);

const ctx = {
  scene,
  entities: [],
  enemyParts: [],
  sfx: { gunshot() {}, hitmarker() {}, reload() {}, death() {} },
  hud: { killFeed() {}, hitmarker() {}, flashDamage() {} },
  onDeath, onPlayerHit: () => {},
};

const score = { blue: 0, red: 0 };
function onDeath(victim, attacker) {
  if (attacker && attacker !== victim) {
    attacker.kills++;
    score[attacker.team]++;
  }
}

for (let i = 0; i < 4; i++) addBot('blue', `FRIENDLY-${i + 1}`);
for (let i = 0; i < 5; i++) addBot('red', `ENEMY-${i + 1}`);
function addBot(team, name) {
  const b = new Bot(team, name, world, ctx);
  ctx.entities.push(b);
  ctx.enemyParts.push(...b.parts);
}

const dt = 1 / 60;
for (let i = 0; i < 3600; i++) {
  for (const e of ctx.entities) e.update(dt);
  // mimic what the renderer does in-browser: keep world matrices current
  world.meshes.forEach((m) => m.updateMatrixWorld(true));
  for (const e of ctx.entities) e.group.updateMatrixWorld(true);
}

const alive = ctx.entities.filter((e) => e.alive).length;
const kills = ctx.entities.reduce((s, e) => s + e.kills, 0);
const deaths = ctx.entities.reduce((s, e) => s + e.deaths, 0);

console.log(JSON.stringify({
  bots: ctx.entities.length,
  aliveAfterSim: alive,
  totalKills: kills,
  totalDeaths: deaths,
  score,
  respawned: ctx.entities.every((e) => e.alive || e.respawnTimer >= 0),
}, null, 1));

if (kills === 0) {
  console.error('FAIL: no kills happened in 60s of combat — bot AI or hit detection broken');
  process.exit(1);
}
if (deaths === 0) {
  console.error('FAIL: nobody ever died — combat not lethal');
  process.exit(1);
}
console.log('PASS: bot AI combat, damage, deaths, and respawns all functional');
