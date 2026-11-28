// Arena Strike — game configuration
export const CFG = {
  scoreLimit: 50,
  roundTime: 300,        // seconds
  respawnDelay: 5,       // seconds
  fov: 75,
  fovScoped: 45,
  teams: {
    blue: { color: 0x3a7bff, name: 'BLUE' },
    red:  { color: 0xe0442e, name: 'RED' },
  },
};

export const WEAPONS = {
  rifle: {
    name: 'R-15 Carbine', dmg: 24, hsMult: 2.2, rpm: 720, mag: 30, reserve: 90,
    reload: 2.2, auto: true, spread: 0.006, moveSpread: 0.02, recoil: 0.010,
  },
  pistol: {
    name: 'P9 Sidearm', dmg: 38, hsMult: 2.0, rpm: 360, mag: 12, reserve: 60,
    reload: 1.5, auto: false, spread: 0.004, moveSpread: 0.015, recoil: 0.014,
  },
  sniper: {
    name: 'M24 Marksman', dmg: 110, hsMult: 2.0, rpm: 45, mag: 5, reserve: 20,
    reload: 3.0, auto: false, spread: 0.0015, moveSpread: 0.02, recoil: 0.02,
    scoped: true,
  },
};

// Bots use a carbine with slightly reduced damage for playability
export const BOT_GUN = { dmg: 12, rpm: 380, spread: 0.02, range: 60 };
