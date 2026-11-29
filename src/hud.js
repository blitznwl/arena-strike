// Arena Strike — HUD: DOM overlay updates, kill feed, scoreboard
import { WEAPONS } from './config.js';

const $ = (id) => document.getElementById(id);

export class Hud {
  constructor() {
    this.el = {
      hpFill: $('hpFill'), hpNum: $('hpNum'),
      mag: $('mag'), reserve: $('reserve'), weaponName: $('weaponName'),
      timer: $('timer'), scoreBlue: $('scoreBlue'), scoreRed: $('scoreRed'),
      killfeed: $('killfeed'), scoreboard: $('scoreboard'),
      hitmarker: $('hitmarker'), dmgflash: $('dmgFlash'),
      center: $('centerMsg'), end: $('endOverlay'),
      chT: $('chT'), chB: $('chB'), chL: $('chL'), chR: $('chR'),
    };
    this._hitTO = null;
    this._dmgTO = null;
  }

  update(game, player) {
    const hp = Math.max(0, Math.round(player.hp));
    this.el.hpFill.style.width = hp + '%';
    this.el.hpNum.textContent = hp;

    const w = WEAPONS[player.currentWeapon];
    const ws = player.weapons[player.currentWeapon];
    this.el.mag.textContent = ws.ammo;
    this.el.reserve.textContent = ws.reserve;
    this.el.weaponName.textContent = w.name;

    const t = Math.max(0, Math.floor(game.timeLeft));
    this.el.timer.textContent = `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`;
    this.el.scoreBlue.textContent = game.score.blue;
    this.el.scoreRed.textContent = game.score.red;

    // crosshair spread follows movement + recoil
    const speed = Math.hypot(player.vel.x, player.vel.z);
    const spreadPx = 8 + (speed > 1 ? w.moveSpread : w.spread) * 900 + player.recoilPitch * 600;
    this._setCrosshair(spreadPx);

    if (!player.alive) this.centerMsg(`RESPawning in ${Math.ceil(player.respawnTimer)}s`);
    else this.centerMsg('');
  }

  _setCrosshair(px) {
    const T = this.el.chT, B = this.el.chB, L = this.el.chL, R = this.el.chR;
    T.style.transform = `translate(-1px, ${-8 - px}px)`;
    B.style.transform = `translate(-1px, ${8 + px}px)`;
    L.style.transform = `translate(${-8 - px}px, -1px)`;
    R.style.transform = `translate(${8 + px}px, -1px)`;
  }

  hitmarker(kill) {
    const hm = this.el.hitmarker;
    hm.style.opacity = 1;
    hm.style.color = kill ? '#ff5a4d' : '#fff';
    clearTimeout(this._hitTO);
    this._hitTO = setTimeout(() => { hm.style.opacity = 0; }, 130);
  }

  flashDamage() {
    if (!this.el.dmgflash) return;
    this.el.dmgflash.style.opacity = 0.55;
    clearTimeout(this._dmgTO);
    this._dmgTO = setTimeout(() => { this.el.dmgflash.style.opacity = 0; }, 140);
  }

  killFeed(attacker, victim, weapon, victimTeam) {
    const row = document.createElement('div');
    row.className = 'feedrow';
    const a = attacker ? `<span class="${attacker.toLowerCase() === 'you' ? 'me' : ''}">${attacker}</span>` : '<span class="dim">—</span>';
    row.innerHTML = `${a} <span class="dim">▪</span> <span class="wep">${weapon || ''}</span> <span class="dim">▪</span> <span class="${victimTeam}">${victim}</span>`;
    this.el.killfeed.prepend(row);
    while (this.el.killfeed.children.length > 5) this.el.killfeed.lastChild.remove();
    setTimeout(() => {
      row.style.opacity = '0';
      setTimeout(() => row.remove(), 350);
    }, 4000);
  }

  centerMsg(t) { this.el.center.textContent = t; }

  showScoreboard(entities) {
    const rows = [...entities]
      .sort((a, b) => b.kills - a.kills)
      .map((e) => `<tr class="${e.team}"><td>${e.name}</td><td>${e.kills}</td><td>${e.deaths}</td></tr>`)
      .join('');
    this.el.scoreboard.innerHTML =
      `<table><thead><tr><th>Player</th><th>K</th><th>D</th></tr></thead><tbody>${rows}</tbody></table>`;
    this.el.scoreboard.style.display = 'block';
  }

  hideScoreboard() { this.el.scoreboard.style.display = 'none'; }

  showEnd(winner, score) {
    this.el.end.style.display = 'flex';
    this.el.end.innerHTML =
      `<div style="text-align:center"><h1 class="${winner}">${winner.toUpperCase()} WINS</h1>` +
      `<p class="final">${score.blue} — ${score.red}</p><p>Press R to restart</p></div>`;
  }
}
