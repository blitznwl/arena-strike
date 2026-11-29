// Arena Strike — game bootstrap, loop, input, scoring
import * as THREE from 'three';
import { CFG } from './config.js';
import { buildWorld } from './map.js';
import { Player } from './player.js';
import { Bot } from './bot.js';
import { Sfx } from './audio.js';
import { Hud } from './hud.js';
import { updateTracers } from './weapons.js';

// --- Renderer / scene ---
const canvas = document.getElementById('c');
let renderer;
try {
  renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
} catch (e) {
  const ov = document.getElementById('startOverlay');
  ov.innerHTML = '<div style="text-align:center"><h1>WebGL unavailable</h1>' +
    '<p>Your browser failed to create a WebGL context.</p>' +
    '<p>Enable hardware acceleration (chrome://gpu), update the browser, or try Chrome/Edge.</p></div>';
  ov.style.display = 'flex';
  throw e;
}
// Detect software rendering (SwiftShader/llvmpipe) and scale down for it.
function detectGpuString() {
  const gl = renderer.getContext();
  const dbg = gl && gl.getExtension('WEBGL_debug_renderer_info');
  return dbg ? String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL)) : 'unknown';
}
const gpuString = detectGpuString();
const softwareGL = /swiftshader|llvmpipe|software|basic rendering/i.test(gpuString);
let renderScale = softwareGL ? 0.5 : 0.75; // fill-rate is the bottleneck on weak GPUs
renderer.setPixelRatio(Math.min(devicePixelRatio, 1) * renderScale);
renderer.setSize(innerWidth, innerHeight);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x9db2bd);
scene.fog = new THREE.Fog(0x9db2bd, 70, 150);
const camera = new THREE.PerspectiveCamera(CFG.fov, innerWidth / innerHeight, 0.05, 300);
scene.add(camera);
scene.add(new THREE.HemisphereLight(0xcfe3f0, 0x4a5a48, 1.05));
const sun = new THREE.DirectionalLight(0xffffff, 0.8);
sun.position.set(40, 60, 25);
scene.add(sun);

const world = buildWorld(scene);
const sfx = new Sfx();
const hud = new Hud();

// --- Game state ---
const game = {
  score: { blue: 0, red: 0 },
  timeLeft: CFG.roundTime,
  over: false,
};

const ctx = {
  scene,
  entities: [],
  enemyParts: [],
  sfx,
  hud,
  onDeath,
  onPlayerHit,
};

// --- Player + hitboxes ---
const player = new Player(camera, world, ctx);
ctx.entities.push(player);

const playerHitbox = new THREE.Group();
const mkPart = (w, h, d, y, part) => {
  const m = new THREE.Mesh(
    new THREE.BoxGeometry(w, h, d),
    new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false })
  );
  m.position.y = y;
  m.userData.part = part;
  m.userData.entity = player;
  playerHitbox.add(m);
  return m;
};
const pParts = [
  mkPart(0.7, 0.8, 0.5, 0.4, 'legs'),
  mkPart(0.8, 0.75, 0.55, 1.175, 'body'),
  mkPart(0.4, 0.35, 0.4, 1.7, 'head'),
];
scene.add(playerHitbox);
ctx.enemyParts.push(...pParts);

// --- Bots ---
for (let i = 1; i <= 4; i++) {
  const b = new Bot('blue', `FRIENDLY-${i}`, world, ctx);
  ctx.entities.push(b);
  ctx.enemyParts.push(...b.parts);
  scene.add(b.group);
}
for (let i = 1; i <= 5; i++) {
  const b = new Bot('red', `ENEMY-${i}`, world, ctx);
  ctx.entities.push(b);
  ctx.enemyParts.push(...b.parts);
  scene.add(b.group);
}

// --- Events ---
let lastWeaponName = '';
function onDeath(victim, attacker) {
  if (attacker && attacker !== victim) {
    attacker.kills++;
    game.score[attacker.team]++;
  }
  const aName = attacker ? (attacker === player ? 'YOU' : attacker.name) : null;
  hud.killFeed(aName, victim.name, lastWeaponName || (attacker === player ? '' : 'Carbine'), victim.team);
  if (victim === player) sfx.death();
  if (attacker === player) sfx.hitmarker(true);
  const limit = CFG.scoreLimit;
  if (game.score.blue >= limit) endRound('blue');
  else if (game.score.red >= limit) endRound('red');
}

function onPlayerHit(shooter, victim, died, weaponName) {
  if (shooter === player) {
    lastWeaponName = weaponName;
    hud.hitmarker(died);
    sfx.hitmarker(died);
  }
}

function endRound(winner) {
  if (game.over) return;
  game.over = true;
  document.exitPointerLock?.();
  hud.showEnd(winner, game.score);
}

// --- Input ---
const input = { keys: new Set(), mouseDown: false, rightDown: false };
const sens = 0.0022;

document.addEventListener('keydown', (e) => {
  input.keys.add(e.code);
  if (e.code === 'KeyR') {
    if (game.over) location.reload();
    else player.startReload();
  }
  if (e.code === 'Digit1') player.switchWeapon('rifle');
  if (e.code === 'Digit2') player.switchWeapon('pistol');
  if (e.code === 'Digit3') player.switchWeapon('sniper');
  if (e.code === 'Tab') {
    e.preventDefault();
    hud.showScoreboard(ctx.entities);
  }
});
document.addEventListener('keyup', (e) => {
  input.keys.delete(e.code);
  if (e.code === 'Tab') hud.hideScoreboard();
});
document.addEventListener('mousedown', (e) => {
  if (e.button === 0) input.mouseDown = true;
  if (e.button === 2) input.rightDown = true;
});
document.addEventListener('mouseup', (e) => {
  if (e.button === 0) input.mouseDown = false;
  if (e.button === 2) input.rightDown = false;
});
document.addEventListener('mousemove', (e) => {
  if (document.pointerLockElement !== canvas) return;
  player.yaw -= e.movementX * sens;
  player.pitch = Math.max(-1.5, Math.min(1.5, player.pitch - e.movementY * sens));
});
document.addEventListener('contextmenu', (e) => e.preventDefault());

// --- Pointer lock / start overlay ---
const startOverlay = document.getElementById('startOverlay');
function lock() {
  canvas.requestPointerLock?.();
}
startOverlay.addEventListener('click', () => {
  sfx.ensure();
  lock();
});
canvas.addEventListener('click', () => {
  if (document.pointerLockElement !== canvas) lock();
});
document.addEventListener('pointerlockchange', () => {
  const locked = document.pointerLockElement === canvas;
  if (!locked && !game.over) {
    startOverlay.style.display = 'flex';
  } else {
    startOverlay.style.display = 'none';
  }
});

// --- Sniper scope ---
import { WEAPONS } from './config.js';
function updateScope(dt) {
  const w = WEAPONS[player.currentWeapon];
  const scoped = w.scoped && input.rightDown && player.alive;
  const targetFov = scoped ? CFG.fovScoped : CFG.fov;
  if (Math.abs(camera.fov - targetFov) > 0.01) {
    camera.fov += (targetFov - camera.fov) * Math.min(1, dt * 12);
    camera.updateProjectionMatrix();
  }
  player.viewGroup.visible = !scoped;
}

// --- Loop ---
let last = performance.now();
// FPS counter + quality toggle (Y cycles low/med/high render scale)
const fpsEl = document.getElementById('fps');
const gpuEl = document.getElementById('gpuTag');
if (gpuEl) gpuEl.textContent = gpuString.slice(0, 70);
let fpsFrames = 0, fpsT0 = performance.now();
const scales = [0.5, 0.75, 1.0];
let scaleIdx = softwareGL ? 0 : 1;
renderer.setPixelRatio(Math.min(devicePixelRatio, 1) * scales[scaleIdx]);
// Temporary HUD message that survives hud.update() overwriting centerMsg
const centerEl = document.getElementById('centerMsg');
let msg = '', msgUntil = 0;
function flashMsg(t, s = 1.5) { msg = t; msgUntil = performance.now() + s * 1000; }
function applyScale() {
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1) * scales[scaleIdx]);
  flashMsg(`Quality: ${['Low', 'Medium', 'High'][scaleIdx]} (${scales[scaleIdx] * 100}%)`);
}
document.addEventListener('keydown', (e) => {
  if (e.code === 'KeyY') { scaleIdx = (scaleIdx + 1) % scales.length; applyScale(); }
});
// Pause overlay when the tab is hidden (rAF stops there — looks like a freeze)
const pauseOv = document.getElementById('pauseOverlay');
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { if (pauseOv) pauseOv.style.display = 'flex'; }
  else { if (pauseOv) pauseOv.style.display = 'none'; }
});
pauseOv?.addEventListener('click', () => { pauseOv.style.display = 'none'; });

function frame() {
  try {
    frameBody();
  } catch (e) {
    window.__loopErr = String(e.stack || e);
    const ov = document.getElementById('pauseOverlay');
    ov.style.display = 'flex';
    ov.innerHTML = '<div style="text-align:center"><h1>Game error</h1>' +
      '<p>' + (e && e.message ? e.message : e) + '</p>' +
      '<p>Press F12 → Console for the full stack.</p></div>';
    return; // stop the loop but report the error visibly
  }
  requestAnimationFrame(frame);
}
function frameBody() {
  const now = performance.now();
  let dt = (now - last) / 1000;
  last = now;
  dt = Math.min(dt, 0.05);

  fpsFrames++;
  if (now - fpsT0 >= 500) {
    fpsEl.textContent = Math.round(fpsFrames * 1000 / (now - fpsT0)) + ' fps';
    fpsFrames = 0; fpsT0 = now;
  }

  if (!game.over) {
    game.timeLeft -= dt;
    if (game.timeLeft <= 0) {
      endRound(game.score.blue >= game.score.red ? 'blue' : 'red');
    }
    player.update(dt, input);
    for (const e of ctx.entities) {
      if (e !== player) e.update(dt);
    }
    playerHitbox.position.set(player.pos.x, player.pos.y, player.pos.z);
    updateTracers(scene, dt);
  }
  hud.update(game, player);
  renderer.render(scene, camera);
}
frame();

window.addEventListener('resize', () => {
  renderer.setSize(innerWidth, innerHeight);
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
});

// debug hooks for automated testing
window.game = { game, player, ctx, renderer, gpuString, softwareGL };
