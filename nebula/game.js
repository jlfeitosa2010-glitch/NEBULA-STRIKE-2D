'use strict';
window.addEventListener('error', e => {
  const d = document.createElement('div');
  d.style.cssText = 'position:fixed;bottom:0;left:0;right:0;z-index:999;background:#5a0a14;color:#fff;font:13px monospace;padding:10px 14px;border-top:2px solid #ff3d5a';
  d.textContent = 'ERRO JS: ' + e.message;
  document.body.appendChild(d);
});

/* ================= UTILITÁRIOS ================= */
const TAU = Math.PI * 2;
const rand  = (a, b) => a + Math.random() * (b - a);
const randi = (a, b) => Math.floor(rand(a, b + 1));
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const lerp  = (a, b, t) => a + (b - a) * t;
const dist2 = (ax, ay, bx, by) => { const dx = ax - bx, dy = ay - by; return dx * dx + dy * dy; };
const angTo = (ax, ay, bx, by) => Math.atan2(by - ay, bx - ax);
const pick  = arr => arr[Math.floor(Math.random() * arr.length)];
function loadHi(){ try { return +(localStorage.getItem('ns_hi') || 0); } catch(e){ return 0; } }
function saveHi(v){ try { localStorage.setItem('ns_hi', String(v)); } catch(e){} }

/* ================= CANVAS ================= */
const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
let W = 0, H = 0, DPR = 1;
function resize(){
  DPR = Math.min(window.devicePixelRatio || 1, 2);
  W = window.innerWidth; H = window.innerHeight;
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  canvas.style.width = W + 'px';
  canvas.style.height = H + 'px';
}
window.addEventListener('resize', () => { resize(); initStars(); });
resize();

/* ================= ÁUDIO + MÚSICA ================= */
let actx = null, masterGain = null, muted = false, noiseBuf = null;
function initAudio(){
  if (actx) return;
  try {
    actx = new (window.AudioContext || window.webkitAudioContext)();
    masterGain = actx.createGain(); masterGain.gain.value = .5;
    masterGain.connect(actx.destination);
  } catch(e){ actx = null; }
}
function tone(type, f0, f1, dur, vol = .2, delay = 0){
  if (!actx || muted) return;
  try {
    const t0 = actx.currentTime + delay;
    const o = actx.createOscillator(), g = actx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(Math.max(1, f0), t0);
    o.frequency.exponentialRampToValueAtTime(Math.max(1, f1), t0 + dur);
    g.gain.setValueAtTime(vol, t0);
    g.gain.exponentialRampToValueAtTime(.0001, t0 + dur);
    o.connect(g); g.connect(masterGain);
    o.start(t0); o.stop(t0 + dur + .02);
  } catch(e){}
}
function noiseSfx(dur, vol = .3, fStart = 1200, fEnd = 100){
  if (!actx || muted) return;
  try {
    if (!noiseBuf){
      noiseBuf = actx.createBuffer(1, actx.sampleRate, actx.sampleRate);
      const d = noiseBuf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    const t0 = actx.currentTime;
    const src = actx.createBufferSource(); src.buffer = noiseBuf;
    const f = actx.createBiquadFilter(); f.type = 'lowpass';
    f.frequency.setValueAtTime(fStart, t0);
    f.frequency.exponentialRampToValueAtTime(Math.max(30, fEnd), t0 + dur);
    const g = actx.createGain();
    g.gain.setValueAtTime(vol, t0);
    g.gain.exponentialRampToValueAtTime(.0001, t0 + dur);
    src.connect(f); f.connect(g); g.connect(masterGain);
    src.start(t0); src.stop(t0 + dur + .02);
  } catch(e){}
}
const SFX = {
  shoot(){ tone('square', 880, 220, .09, .07); },
  spread(){ tone('square', 620, 180, .08, .06); },
  laser(){ tone('sawtooth', 1600, 300, .12, .06); },
  plasma(){ tone('sine', 220, 60, .25, .18); noiseSfx(.2, .07, 900, 120); },
  homing(){ tone('square', 300, 900, .18, .07); },
  sing(){ tone('sine', 90, 30, .8, .3); tone('sawtooth', 200, 40, .8, .1); },
  enemyShoot(){ tone('square', 320, 140, .11, .04); },
  hit(){ noiseSfx(.07, .1, 2200, 300); },
  crit(){ tone('sine', 1400, 2000, .08, .1); },
  boom(){ noiseSfx(.5, .32, 1400, 60); tone('sine', 150, 40, .4, .28); },
  bigBoom(){ noiseSfx(.9, .45, 900, 40); tone('sine', 110, 30, .8, .38); },
  hurt(){ noiseSfx(.18, .22, 1800, 200); tone('sawtooth', 200, 80, .18, .14); },
  shieldHit(){ tone('triangle', 900, 300, .15, .14); },
  dash(){ noiseSfx(.22, .14, 400, 2400); },
  pickup(){ tone('sine', 520, 1040, .12, .14); tone('sine', 780, 1560, .14, .11, .07); },
  weaponUp(){ [440,554,659,880].forEach((f,i)=>tone('square', f, f, .09, .08, i*.06)); },
  upgrade(){ [523,659,784,1047].forEach((f,i)=>tone('triangle', f, f, .14, .12, i*.08)); },
  nuke(){ noiseSfx(1.1, .45, 3000, 50); tone('sine', 90, 25, 1.1, .45); },
  wave(){ tone('square', 392, 392, .12, .11); tone('square', 587, 587, .16, .11, .13); },
  bossAlarm(){ for (let i = 0; i < 3; i++) tone('sawtooth', 180, 120, .28, .16, i * .34); },
  comboUp(){ tone('sine', 700, 1100, .1, .08); },
  over(){ [392,330,262,196].forEach((f,i)=>tone('triangle', f, f*.98, .3, .15, i*.22)); },
  click(){ tone('square', 950, 700, .06, .07); },
};
let mStep = 0, musicInt = 0, musicStarted = false;
function startMusic(){
  if (musicStarted) return;
  musicStarted = true;
  setInterval(() => {
    if (!actx || muted || state !== ST.PLAY || !player.alive) return;
    const s = mStep++ % 16;
    if (s % 4 === 0) tone('sine', 130, 45, .2, .2);
    if (s % 4 === 2) noiseSfx(.05, .045, 5000, 3000);
    const bass = [55, 0, 55, 0, 65.41, 0, 55, 0, 49, 0, 49, 0, 58.27, 0, 73.42, 0];
    if (bass[s]) tone('triangle', bass[s], bass[s], .24, .12);
    if (musicInt >= 1 && s % 2 === 0){
      const arp = [220, 261.63, 329.63, 392];
      tone('square', arp[(s >> 1) % 4] * (musicInt >= 2 ? 2 : 1), arp[(s >> 1) % 4], .12, .04);
    }
  }, 268);
}

/* ================= FUNDO ================= */
const stars = [];
function initStars(){
  stars.length = 0;
  const n = Math.floor((W * H) / 6000);
  for (let i = 0; i < n; i++) stars.push({
    x: Math.random() * W, y: Math.random() * H,
    z: rand(.2, 1), r: rand(.5, 1.8), tw: rand(0, TAU),
  });
}
initStars();
const nebulae = [
  { hue: 195, x: .22, y: .30, r: .55 },
  { hue: 320, x: .80, y: .72, r: .50 },
  { hue: 160, x: .60, y: .12, r: .40 },
];
function updateBackground(dt){
  const pvx = state === ST.PLAY ? player.vx : 26;
  const pvy = state === ST.PLAY ? player.vy : 12;
  for (const s of stars){
    s.x += (8 * s.z - pvx * s.z * .06) * dt;
    s.y += (-pvy * s.z * .06) * dt;
    if (s.x < -5) s.x += W + 10; if (s.x > W + 5) s.x -= W + 10;
    if (s.y < -5) s.y += H + 10; if (s.y > H + 5) s.y -= H + 10;
  }
}
function drawBackground(t){
  ctx.fillStyle = '#05070d';
  ctx.fillRect(0, 0, W, H);
  for (let i = 0; i < nebulae.length; i++){
    const nb = nebulae[i];
    const nx = (nb.x + Math.sin(t * .07 + i * 2) * .06) * W;
    const ny = (nb.y + Math.cos(t * .05 + i * 3) * .06) * H;
    const nr = nb.r * Math.max(W, H) * .7;
    const g = ctx.createRadialGradient(nx, ny, 0, nx, ny, nr);
    g.addColorStop(0, `hsla(${nb.hue},85%,60%,0.10)`);
    g.addColorStop(.5, `hsla(${nb.hue},85%,50%,0.045)`);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  }
  for (const s of stars){
    ctx.globalAlpha = (.35 + .65 * (.5 + .5 * Math.sin(t * 2 + s.tw))) * s.z;
    ctx.fillStyle = '#cfe8ff';
    ctx.fillRect(s.x, s.y, s.r, s.r);
  }
  ctx.globalAlpha = 1;
}

/* ================= ESTADO ================= */
const ST = { MENU: 0, PLAY: 1, PAUSE: 2, OVER: 3, UP: 4 };
let state = ST.MENU;
let gtime = 0, elapsed = 0;
let score = 0, displayScore = 0, hiscore = loadHi();
let combo = 0, comboTimer = 0, comboBest = 0;
let wave = 0, kills = 0, shotsFired = 0, shotsHit = 0;
let shake = 0, slowT = 0, slowScale = 1, nukeT = 0, deathT = 0;
let waveActive = false, breakTimer = 1.6, spawnTimer = 0, spawnGap = 1;
let spawnQueue = [], bossRef = null, eid = 0, droneCd = 0;
let upCount = {}, upLog = [];
const bullets = [], ebullets = [], enemies = [], particles = [],
      texts = [], pickups = [], rings = [], sings = [];
function shakeAdd(v){ shake = Math.min(22, shake + v); }
function hitStopAdd(dur, scale){ slowT = Math.max(slowT, dur); slowScale = scale; }
const upN = k => upCount[k] || 0;
const dmgMult = () => 1 + .25 * upN('dmg');
const greedMult = () => 1 + .25 * upN('greed');

const player = {
  x: 0, y: 0, vx: 0, vy: 0, r: 13, aim: 0,
  hp: 100, maxHp: 100, shield: 50, maxShield: 50, shieldDelay: 0,
  fireCd: 0, weapon: 'blaster', weaponTimer: 0, rapidTimer: 0,
  dashTime: 0, dashAmmo: 1, invuln: 0, hurtT: 0, alive: false,
};

const WEAPONS = {
  blaster: { name: 'PULSO',         color: '#5df2ff', rate: .13, dmg: 12, speed: 820,  spread: .04, size: 3.5, shots: 1 },
  spread:  { name: 'DISPERSOR',     color: '#ffb347', rate: .28, dmg: 9,  speed: 660,  spread: .5,  size: 3,   shots: 5 },
  laser:   { name: 'RAIO',          color: '#ff4fd8', rate: .09, dmg: 8,  speed: 1500, spread: .02, size: 2.5, shots: 1, pierce: 4 },
  plasma:  { name: 'PLASMA',        color: '#9dff3f', rate: .42, dmg: 26, speed: 430,  spread: .03, size: 8,   shots: 1, aoe: 95 },
  homing:  { name: 'MÍSSEIS',       color: '#ff6b6b', rate: .36, dmg: 15, speed: 480,  spread: .35, size: 4,   shots: 3, homing: true },
  sing:    { name: 'SINGULARIDADE', color: '#b06bff', rate: .95, dmg: 8,  speed: 340,  spread: .02, size: 9,   shots: 1, sing: true },
};
const ENEMY_TYPES = {
  grunt:    { hp: 22,  r: 13, speed: 95,  dmg: 12, score: 100,  color: '#ff5a4d' },
  speeder:  { hp: 14,  r: 10, speed: 190, dmg: 8,  score: 150,  color: '#ffd23f' },
  shooter:  { hp: 34,  r: 14, speed: 70,  dmg: 10, score: 200,  color: '#ff4fd8' },
  bomber:   { hp: 16,  r: 11, speed: 90,  dmg: 16, score: 180,  color: '#ff3d5a' },
  splitter: { hp: 48,  r: 17, speed: 60,  dmg: 14, score: 250,  color: '#9dff3f' },
  tank:     { hp: 150, r: 24, speed: 42,  dmg: 22, score: 400,  color: '#ff8c1a' },
  mini:     { hp: 10,  r: 8,  speed: 150, dmg: 6,  score: 60,   color: '#9dff3f' },
  boss:     { hp: 700, r: 46, speed: 60,  dmg: 30, score: 5000, color: '#ff2e63' },
};

/* ================= JOGADOR ================= */
function updatePlayer(dt){
  if (!player.alive) return;
  let ix = (keys['KeyD'] || keys['ArrowRight'] ? 1 : 0) - (keys['KeyA'] || keys['ArrowLeft'] ? 1 : 0);
  let iy = (keys['KeyS'] || keys['ArrowDown'] ? 1 : 0) - (keys['KeyW'] || keys['ArrowUp'] ? 1 : 0);
  const il = Math.hypot(ix, iy) || 1; ix /= il; iy /= il;

  player.vx += ix * 2600 * dt;
  player.vy += iy * 2600 * dt;
  const maxSp = (player.dashTime > 0 ? 950 : 330) * (1 + .12 * upN('speed'));
  const sp = Math.hypot(player.vx, player.vy);
  if (sp > maxSp){ player.vx *= maxSp / sp; player.vy *= maxSp / sp; }
  if (!ix) player.vx *= Math.exp(-8 * dt);
  if (!iy) player.vy *= Math.exp(-8 * dt);

  player.x = clamp(player.x + player.vx * dt, player.r, W - player.r);
  player.y = clamp(player.y + player.vy * dt, player.r, H - player.r);
  player.aim = angTo(player.x, player.y, mouse.x, mouse.y);

  player.fireCd -= dt; player.invuln -= dt; player.dashTime -= dt;
  player.hurtT = Math.max(0, player.hurtT - dt);
  const dashMax = 1 + upN('dash');
  player.dashAmmo = Math.min(dashMax, player.dashAmmo + dt / 1.2);
  if (player.rapidTimer > 0) player.rapidTimer -= dt;
  if (player.weaponTimer > 0){ player.weaponTimer -= dt; if (player.weaponTimer <= 0) player.weapon = 'blaster'; }

  player.shieldDelay -= dt;
  if (player.shieldDelay <= 0 && player.shield < player.maxShield)
    player.shield = Math.min(player.maxShield, player.shield + 7 * (1 + .4 * upN('shield')) * dt);

  if ((keys['Space'] || keys['ShiftLeft']) && player.dashAmmo >= 1 && player.dashTime <= 0){
    let dx = ix, dy = iy;
    if (!dx && !dy){ dx = Math.cos(player.aim); dy = Math.sin(player.aim); }
    player.vx = dx * 950; player.vy = dy * 950;
    player.dashTime = .16;
    player.dashAmmo -= 1;
    player.invuln = Math.max(player.invuln, .3);
    SFX.dash();
    spawnParticles(player.x, player.y, '#7ef9ff', 12, 240, .3, 2);
  }
  if (mouse.down) fireWeapon();
  if (sp > 60 && Math.random() < .5)
    spawnParticles(player.x - Math.cos(player.aim) * 10, player.y - Math.sin(player.aim) * 10, '#3ae0ff', 1, 40, .3, 2);
}
function fireWeapon(){
  if (player.fireCd > 0) return;
  const w = WEAPONS[player.weapon];
  player.fireCd = w.rate * (player.rapidTimer > 0 ? .45 : 1) / (1 + .2 * upN('rate'));
  const px = player.x + Math.cos(player.aim) * player.r;
  const py = player.y + Math.sin(player.aim) * player.r;
  for (let i = 0; i < w.shots; i++){
    const off = w.shots > 1
      ? (i - (w.shots - 1) / 2) * (w.spread / Math.max(1, w.shots - 1))
      : rand(-w.spread, w.spread);
    const ang = player.aim + off;
    const crit = Math.random() < .1 * upN('crit');
    const b = {
      x: px, y: py, vx: Math.cos(ang) * w.speed, vy: Math.sin(ang) * w.speed,
      r: w.size, dmg: w.dmg * dmgMult() * (crit ? 2.2 : 1), color: crit ? '#ffe27a' : w.color,
      life: player.weapon === 'sing' ? 1.3 : 1.4,
      pierce: (w.pierce || 0) + upN('pierce'), aoe: w.aoe || 0,
      homing: !!w.homing, sing: !!w.sing, type: player.weapon,
      crit, hit: new Set(),
    };
    bullets.push(b);
    shotsFired++;
  }
  spawnParticles(px, py, w.color, 3, 220, .12, 2);
  shakeAdd(player.weapon === 'plasma' ? 2.5 : .8);
  ({ blaster: SFX.shoot, spread: SFX.spread, laser: SFX.laser, plasma: SFX.plasma, homing: SFX.homing, sing: SFX.sing })[player.weapon]();
}
function updateDrones(dt){
  const n = upN('drone');
  droneCd -= dt;
  if (n > 0 && droneCd <= 0 && player.alive){
    const t = nearestEnemy(player.x, player.y);
    if (t && dist2(player.x, player.y, t.x, t.y) < 520 * 520){
      droneCd = .5;
      for (let i = 0; i < n; i++){
        const ang = gtime * 2.2 + i * TAU / n;
        const dx0 = player.x + Math.cos(ang) * 34;
        const dy0 = player.y + Math.sin(ang) * 34;
        const a = angTo(dx0, dy0, t.x, t.y);
        bullets.push({
          x: dx0, y: dy0, vx: Math.cos(a) * 700, vy: Math.sin(a) * 700,
          r: 2.2, dmg: 7 * dmgMult(), color: '#5df2ff', life: 1.2,
          pierce: 0, aoe: 0, homing: false, sing: false, type: 'drone', crit: false, hit: new Set(),
        });
      }
      SFX.shoot();
    }
  }
}
function damagePlayer(dmg){
  if (player.invuln > 0 || !player.alive) return;
  player.shieldDelay = 3.5;
  if (player.shield > 0){
    const absorbed = Math.min(player.shield, dmg);
    player.shield -= absorbed; dmg -= absorbed;
    SFX.shieldHit();
    rings.push({ x: player.x, y: player.y, r: player.r, maxR: player.r + 26, color: '#34e1ff', life: .3, t: 0 });
  }
  if (dmg > 0){ player.hp -= dmg; player.hurtT = .5; SFX.hurt(); shakeAdd(6); hitStopAdd(.04, .35); }
  player.invuln = .7;
  if (player.hp <= 0){ player.hp = 0; killPlayer(); }
}
function killPlayer(){
  player.alive = false; deathT = 1.5;
  explosion(player.x, player.y, '#5df2ff', 2.5);
  explosion(player.x, player.y, '#ff4fd8', 1.5);
  shakeAdd(16); hitStopAdd(.3, .15);
  announce('NAVE DESTRUÍDA', '#ff3d5a');
  SFX.bigBoom(); SFX.over();
}

/* ================= INIMIGOS ================= */
function makeEnemy(type, x, y){
  const c = ENEMY_TYPES[type];
  const e = {
    id: eid++, type, x, y, vx: 0, vy: 0,
    r: c.r, hp: c.hp, maxHp: c.hp,
    speed: c.speed * Math.min(1.6, 1 + wave * .015),
    dmg: c.dmg, score: c.score, color: c.color,
    rot: rand(0, TAU), rotSpd: type === 'boss' ? .4 : rand(-2, 2),
    flash: 0, fireCd: rand(1, 2.5), t: rand(0, TAU), seed: rand(0, TAU), elite: false,
  };
  if (type === 'boss'){
    e.hp = e.maxHp = Math.round(700 + wave * 130 + wave * wave * 8);
    e.phase = 0; e.phaseT = 2.5; e.attack = 'enter';
    e.lockA = 0; e.dashing = false; e.rage = false;
  } else if (wave >= 4 && type !== 'mini' && type !== 'bomber' && Math.random() < Math.min(.05 + wave * .012, .28)){
    e.elite = true;
    e.hp = e.maxHp = Math.round(e.hp * 3);
    e.r = Math.round(e.r * 1.3);
    e.score = Math.round(e.score * 2.5);
    texts.push({ x, y: y - 20, txt: 'ELITE', color: '#ffd23f', life: .9, t: 0, vy: -30, size: 15 });
  }
  return e;
}
function edgeSpawn(){
  const m = 40, side = randi(0, 3);
  if (side === 0) return { x: rand(-m, W + m), y: -m };
  if (side === 1) return { x: W + m, y: rand(-m, H + m) };
  if (side === 2) return { x: rand(-m, W + m), y: H + m };
  return { x: -m, y: rand(-m, H + m) };
}
function updateBoss(e, dt){
  e.phaseT -= dt;
  const a = angTo(e.x, e.y, player.x, player.y);
  const enraged = e.hp < e.maxHp * .4;
  if (enraged && !e.rage){
    e.rage = true;
    announce('COLOSSO ENFURECIDO', '#ff8c1a');
  }
  if (e.attack === 'enter'){
    e.x = lerp(e.x, W / 2, 1 - Math.exp(-1.5 * dt));
    e.y = lerp(e.y, 140, 1 - Math.exp(-1.5 * dt));
    e.vx = e.vy = 0;
    if (e.phaseT <= 0){ e.attack = 'idle'; e.phaseT = 2; }
    return;
  }
  if (e.attack === 'idle'){
    e.vx = lerp(e.vx, clamp((player.x - e.x) * .4, -70, 70) * (enraged ? 1.5 : 1), 1 - Math.exp(-2 * dt));
    e.vy = lerp(e.vy, clamp((150 - e.y) * .8, -60, 60), 1 - Math.exp(-2 * dt));
    e.fireCd -= dt;
    if (e.fireCd <= 0 && player.alive){
      enemyFire(e, a, 300, 14);
      enemyFire(e, a - .25, 300, 14, true);
      enemyFire(e, a + .25, 300, 14, true);
      e.fireCd = enraged ? .8 : 1.4;
    }
    if (e.phaseT <= 0){
      e.phase = (e.phase + 1) % 3;
      if (e.phase === 0){ e.attack = 'radial'; e.phaseT = enraged ? 3.2 : 2.6; e.fireCd = .3; }
      else if (e.phase === 1){ e.attack = 'charge'; e.phaseT = .9; e.dashing = false; }
      else { e.attack = 'summon'; e.phaseT = .6; }
    }
  } else if (e.attack === 'radial'){
    e.vx *= .9; e.vy *= .9;
    e.fireCd -= dt;
    if (e.fireCd <= 0){
      const n = enraged ? 18 : 12, off = rand(0, TAU);
      for (let k = 0; k < n; k++) enemyFire(e, off + k / n * TAU, 190, 12, true);
      SFX.enemyShoot();
      e.fireCd = enraged ? .5 : .7;
    }
    if (e.phaseT <= 0){ e.attack = 'idle'; e.phaseT = 2.2; }
  } else if (e.attack === 'charge'){
    if (e.phaseT > 0){ e.lockA = a; e.vx *= .8; e.vy *= .8; }
    else {
      if (!e.dashing){ e.dashing = true; e.dashT = .85; SFX.dash(); }
      e.vx = Math.cos(e.lockA) * (e.rage ? 640 : 560);
      e.vy = Math.sin(e.lockA) * (e.rage ? 640 : 560);
      spawnParticles(e.x, e.y, e.color, 2, 120, .4, 3);
      e.dashT -= dt;
      if (e.dashT <= 0){ e.attack = 'idle'; e.phaseT = 2.5; e.vx *= .2; e.vy *= .2; }
    }
  } else if (e.attack === 'summon'){
    e.vx *= .9; e.vy *= .9;
    if (e.phaseT <= 0){
      for (let k = 0; k < 3; k++){
        const an = rand(0, TAU);
        const m = makeEnemy('mini', e.x + Math.cos(an) * 70, e.y + Math.sin(an) * 70);
        enemies.push(m);
        spawnPortal(m.x, m.y, m.color);
      }
      e.attack = 'idle'; e.phaseT = 3;
    }
  }
}
function bomberBoom(e){
  explosion(e.x, e.y, '#ff3d5a', 1.6);
  rings.push({ x: e.x, y: e.y, r: 6, maxR: 80, color: '#ff3d5a', life: .35, t: 0 });
  if (player.alive && dist2(e.x, e.y, player.x, player.y) < 80 * 80) damagePlayer(16);
}
function selfDetonate(e){
  const idx = enemies.indexOf(e);
  if (idx >= 0) enemies.splice(idx, 1);
  bomberBoom(e);
}
function updateEnemies(dt){
  for (let i = enemies.length - 1; i >= 0; i--){
    const e = enemies[i];
    e.t += dt; e.rot += e.rotSpd * dt;
    if (e.flash > 0) e.flash -= dt;
    const a = angTo(e.x, e.y, player.x, player.y);
    const d = Math.hypot(player.x - e.x, player.y - e.y);
    const f = 1 - Math.exp(-3 * dt);

    switch (e.type){
      case 'grunt': case 'mini':
        e.vx = lerp(e.vx, Math.cos(a) * e.speed, f);
        e.vy = lerp(e.vy, Math.sin(a) * e.speed, f);
        break;
      case 'speeder': {
        const wob = Math.sin(e.t * 6 + e.seed) * 120;
        e.vx = Math.cos(a) * e.speed + Math.cos(a + Math.PI / 2) * wob;
        e.vy = Math.sin(a) * e.speed + Math.sin(a + Math.PI / 2) * wob;
        break;
      }
      case 'bomber': {
        e.speed = Math.min(240, e.speed + 70 * dt);
        e.vx = lerp(e.vx, Math.cos(a) * e.speed, 1 - Math.exp(-4 * dt));
        e.vy = lerp(e.vy, Math.sin(a) * e.speed, 1 - Math.exp(-4 * dt));
        if (player.alive && d < 26){ selfDetonate(e); continue; }
        break;
      }
      case 'shooter': {
        const want = d > 300 ? 1 : d < 220 ? -1 : 0;
        const strafe = Math.sin(e.t * 1.5 + e.seed) * 40;
        e.vx = Math.cos(a) * e.speed * want + Math.cos(a + Math.PI / 2) * strafe;
        e.vy = Math.sin(a) * e.speed * want + Math.sin(a + Math.PI / 2) * strafe;
        e.fireCd -= dt;
        if (e.fireCd <= 0 && d < 650 && player.alive){
          enemyFire(e, a, 260, 10);
          if (wave > 4){ enemyFire(e, a - .18, 260, 10, true); enemyFire(e, a + .18, 260, 10, true); }
          e.fireCd = rand(1.6, 2.6);
        }
        break;
      }
      case 'splitter':
        e.vx = Math.cos(a) * e.speed + Math.sin(e.t * 3) * 25;
        e.vy = Math.sin(a) * e.speed + Math.cos(e.t * 3) * 25;
        break;
      case 'tank':
        e.vx = lerp(e.vx, Math.cos(a) * e.speed, f);
        e.vy = lerp(e.vy, Math.sin(a) * e.speed, f);
        e.fireCd -= dt;
        if (e.fireCd <= 0 && d < 560 && player.alive){
          for (let k = 0; k < 8; k++) enemyFire(e, k / 8 * TAU + e.rot, 170, 12, true);
          e.fireCd = 3.6;
        }
        break;
      case 'boss': updateBoss(e, dt); break;
    }

    for (const s of sings){
      const sdx = s.x - e.x, sdy = s.y - e.y;
      const sd = Math.hypot(sdx, sdy);
      if (sd < s.r && sd > 4){
        const pull = (e.type === 'boss' ? 30 : 160) * dt;
        e.x += sdx / sd * pull; e.y += sdy / sd * pull;
      }
    }

    e.x += e.vx * dt; e.y += e.vy * dt;
    if (e.type !== 'boss'){
      e.x = clamp(e.x, -60, W + 60);
      e.y = clamp(e.y, -60, H + 60);
    }
    if (player.alive && e.type !== 'bomber' && dist2(e.x, e.y, player.x, player.y) < (e.r + player.r) * (e.r + player.r)){
      damagePlayer(e.dmg);
      e.x -= Math.cos(a) * 14; e.y -= Math.sin(a) * 14;
    }
  }
  for (let i = 0; i < enemies.length; i++) for (let j = i + 1; j < enemies.length; j++){
    const a = enemies[i], b = enemies[j];
    const d2 = dist2(a.x, a.y, b.x, b.y), rr = a.r + b.r;
    if (d2 < rr * rr && d2 > .01){
      const dd = Math.sqrt(d2), push = (rr - dd) / 2;
      const nx = (a.x - b.x) / dd, ny = (a.y - b.y) / dd;
      a.x += nx * push; a.y += ny * push; b.x -= nx * push; b.y -= ny * push;
    }
  }
}
function enemyFire(e, ang, speed, dmg, quiet){
  ebullets.push({
    x: e.x + Math.cos(ang) * (e.r + 4), y: e.y + Math.sin(ang) * (e.r + 4),
    vx: Math.cos(ang) * speed, vy: Math.sin(ang) * speed,
    r: 5, dmg, life: 6, color: e.color,
  });
  if (!quiet) SFX.enemyShoot();
}
function nearestEnemy(x, y){
  let best = null, bd = Infinity;
  for (const e of enemies){
    const d = dist2(x, y, e.x, e.y);
    if (d < bd){ bd = d; best = e; }
  }
  return best;
}

/* ================= BALAS ================= */
function updateBullets(dt){
  for (let i = bullets.length - 1; i >= 0; i--){
    const b = bullets[i];
    if (b.homing){
      const t = nearestEnemy(b.x, b.y);
      if (t){
        const want = angTo(b.x, b.y, t.x, t.y);
        const cur = Math.atan2(b.vy, b.vx);
        let diff = want - cur;
        while (diff > Math.PI) diff -= TAU;
        while (diff < -Math.PI) diff += TAU;
        const na = cur + clamp(diff, -6 * dt, 6 * dt);
        const sp = Math.hypot(b.vx, b.vy) * (1 + dt * 1.2);
        b.vx = Math.cos(na) * sp; b.vy = Math.sin(na) * sp;
      }
    }
    b.x += b.vx * dt; b.y += b.vy * dt; b.life -= dt;
    if ((b.type === 'plasma' || b.type === 'homing' || b.sing) && Math.random() < .5)
      spawnParticles(b.x, b.y, b.color, 1, 30, .3, 2);
    if (b.life <= 0 || b.x < -40 || b.x > W + 40 || b.y < -40 || b.y > H + 40){
      if (b.sing) spawnSing(b.x, b.y);
      bullets.splice(i, 1);
      continue;
    }
    let consumed = false;
    for (let j = enemies.length - 1; j >= 0; j--){
      const e = enemies[j];
      if (b.hit.has(e.id)) continue;
      if (dist2(b.x, b.y, e.x, e.y) < (b.r + e.r) * (b.r + e.r)){
        shotsHit++; b.hit.add(e.id);
        if (b.sing){ spawnSing(b.x, b.y); bullets.splice(i, 1); consumed = true; break; }
        if (b.aoe){ explode(b.x, b.y, b.aoe, b.dmg, b.color); bullets.splice(i, 1); consumed = true; break; }
        damageEnemy(e, b.dmg, b.x, b.y, b.crit);
        if (b.pierce > 0) b.pierce--;
        else { bullets.splice(i, 1); consumed = true; break; }
      }
    }
    if (consumed) continue;
  }
}
function updateEbullets(dt){
  for (let i = ebullets.length - 1; i >= 0; i--){
    const b = ebullets[i];
    b.x += b.vx * dt; b.y += b.vy * dt; b.life -= dt;
    if (b.life <= 0 || b.x < -60 || b.x > W + 60 || b.y < -60 || b.y > H + 60){ ebullets.splice(i, 1); continue; }
    if (player.alive && dist2(b.x, b.y, player.x, player.y) < (b.r + player.r) * (b.r + player.r)){
      damagePlayer(b.dmg);
      spawnParticles(b.x, b.y, b.color, 4, 160, .25, 2);
      ebullets.splice(i, 1);
    }
  }
}

/* ================= SINGULARIDADES ================= */
function spawnSing(x, y){
  if (sings.length >= 3) sings.shift();
  sings.push({ x, y, t: 1.7, r: 110, tick: .25 });
  rings.push({ x, y, r: 10, maxR: 90, color: '#b06bff', life: .4, t: 0 });
  SFX.sing();
}
function updateSings(dt){
  for (let i = sings.length - 1; i >= 0; i--){
    const s = sings[i];
    s.t -= dt;
    s.tick -= dt;
    if (s.tick <= 0){
      s.tick = .25;
      for (const e of [...enemies])
        if (dist2(s.x, s.y, e.x, e.y) < s.r * s.r) damageEnemy(e, 5, e.x, e.y, false);
    }
    if (Math.random() < .6){
      const an = rand(0, TAU), rr = rand(40, s.r);
      spawnParticles(s.x + Math.cos(an) * rr, s.y + Math.sin(an) * rr, '#b06bff', 1, 40, .4, 2);
    }
    if (s.t <= 0){
      sings.splice(i, 1);
      rings.push({ x: s.x, y: s.y, r: 10, maxR: 140, color: '#b06bff', life: .45, t: 0 });
      spawnParticles(s.x, s.y, '#b06bff', 30, 340, .6, 3);
      shakeAdd(7); SFX.bigBoom();
      for (const e of [...enemies])
        if (dist2(s.x, s.y, e.x, e.y) < 130 * 130) damageEnemy(e, 40, e.x, e.y, false);
    }
  }
}

/* ---------------- DANO / PONTUAÇÃO ---------------- */
const STREAKS = { 25: 'MASSACRE INICIADO', 50: 'MÁQUINA DE GUERRA', 100: 'EXTERMÍNIO TOTAL', 200: 'FORA DE ESCALA' };
const COMBO_MARKS = { 10: 'COMBO x10 — MORTAL', 20: 'COMBO x20 — LENDÁRIO', 30: 'COMBO x30 — APOCALIPSE' };
function damageEnemy(e, dmg, x, y, crit){
  if (e.hp <= 0 || !enemies.includes(e)) return;
  e.hp -= dmg; e.flash = .08;
  spawnParticles(x, y, crit ? '#ffe27a' : '#ffffff', crit ? 5 : 3, 180, .15, 2);
  if (texts.length < 60)
    texts.push({ x: x + rand(-6, 6), y: y - 8, txt: '' + Math.round(dmg), color: crit ? '#ffe27a' : '#9fd8ff', life: .5, t: 0, vy: -60, size: crit ? 14 : 11 });
  if (crit) SFX.crit(); else SFX.hit();
  if (upN('life') > 0 && player.alive)
    player.hp = Math.min(player.maxHp, player.hp + dmg * .02 * upN('life'));
  if (e.hp <= 0) killEnemy(e);
}
function killEnemy(e){
  const idx = enemies.indexOf(e);
  if (idx >= 0) enemies.splice(idx, 1);
  if (e.type === 'bomber') bomberBoom(e);
  else explosion(e.x, e.y, e.color, e.type === 'boss' ? 3 : e.type === 'tank' ? 2 : e.elite ? 1.5 : 1);
  addKill(e);
  if (e.type === 'splitter')
    for (let i = 0; i < 2; i++) enemies.push(makeEnemy('mini', e.x + rand(-14, 14), e.y + rand(-14, 14)));
  if (e.type === 'boss'){
    bossRef = null;
    hitStopAdd(.25, .15);
    dropPickup(e.x, e.y, 'heal'); dropPickup(e.x + 34, e.y, 'weapon'); dropPickup(e.x - 34, e.y, 'shield');
  } else if (e.type === 'tank') hitStopAdd(.05, .3);
  if (e.elite || e.type === 'boss' || Math.random() < dropChance(e)) dropPickup(e.x, e.y, rollPickup());
}
function addKill(e){
  kills++;
  combo++; comboTimer = 3; comboBest = Math.max(comboBest, combo);
  const mult = (1 + Math.min(combo, 40) * .1) * greedMult();
  const pts = Math.round(e.score * mult);
  score += pts;
  texts.push({ x: e.x, y: e.y - 12, txt: '+' + pts, color: '#ffe9a3', life: .9, t: 0, vy: -40, size: 14 });
  if (STREAKS[kills]) announce(STREAKS[kills], '#ff8c1a');
  if (COMBO_MARKS[combo]){ announce(COMBO_MARKS[combo], '#ffb347'); SFX.comboUp(); }
}
function explode(x, y, radius, dmg, color){
  rings.push({ x, y, r: 6, maxR: radius, color, life: .3, t: 0 });
  spawnParticles(x, y, color, 16, 300, .4, 3);
  shakeAdd(4); SFX.boom();
  for (const e of [...enemies])
    if (dist2(x, y, e.x, e.y) < (radius + e.r) * (radius + e.r)) damageEnemy(e, dmg, e.x, e.y, false);
}
function explosion(x, y, color, scale = 1){
  spawnParticles(x, y, color, Math.round(16 * scale), 280 * scale, .5, 3);
  spawnParticles(x, y, '#ffd9a0', Math.round(8 * scale), 200 * scale, .4, 2.5);
  rings.push({ x, y, r: 4, maxR: 50 * scale, color, life: .35, t: 0 });
  shakeAdd(2.5 * scale);
  (scale >= 2 ? SFX.bigBoom : SFX.boom)();
}

/* ---------------- POWER-UPS ---------------- */
const PICKUPS = {
  heal:   { color: '#3dff8e', label: '+VIDA' },
  shield: { color: '#34e1ff', label: 'ESCUDO RECARGADO' },
  rapid:  { color: '#ffe93f', label: 'TIRO RÁPIDO' },
  nuke:   { color: '#ff3d5a', label: 'NÚCLEO DETONADO' },
  weapon_spread: { color: '#ffb347', label: 'DISPERSOR' },
  weapon_laser:  { color: '#ff4fd8', label: 'RAIO' },
  weapon_plasma: { color: '#9dff3f', label: 'PLASMA' },
  weapon_homing: { color: '#ff6b6b', label: 'MÍSSEIS' },
  weapon_sing:   { color: '#b06bff', label: 'SINGULARIDADE' },
};
function dropPickup(x, y, type){
  if (type === 'weapon') type = pick(['weapon_spread', 'weapon_laser', 'weapon_plasma', 'weapon_homing', 'weapon_sing']);
  pickups.push({ x, y, vx: rand(-40, 40), vy: rand(-40, 40), type, t: 0 });
}
function rollPickup(){
  const r = Math.random();
  if (r < .20) return 'heal';
  if (r < .36) return 'shield';
  if (r < .50) return 'rapid';
  if (r < .55) return 'nuke';
  return pick(['weapon_spread', 'weapon_laser', 'weapon_plasma', 'weapon_homing', 'weapon_sing']);
}
function dropChance(e){
  switch (e.type){
    case 'tank': return .8;
    case 'splitter': return .35;
    case 'mini': return .03;
    default: return .12;
  }
}
function updatePickups(dt){
  const magnet = 120 * (1 + .8 * upN('magnet'));
  for (let i = pickups.length - 1; i >= 0; i--){
    const p = pickups[i];
    p.t += dt;
    p.vx *= Math.exp(-2 * dt); p.vy *= Math.exp(-2 * dt);
    p.x += p.vx * dt; p.y += p.vy * dt;
    if (!player.alive) continue;
    const d2 = dist2(p.x, p.y, player.x, player.y);
    if (d2 < magnet * magnet){
      const a = angTo(p.x, p.y, player.x, player.y);
      p.vx += Math.cos(a) * 900 * dt; p.vy += Math.sin(a) * 900 * dt;
    }
    if (d2 < (player.r + 12) * (player.r + 12)){ collect(p); pickups.splice(i, 1); }
    else if (p.t > 12) pickups.splice(i, 1);
  }
}
function collect(p){
  const cfg = PICKUPS[p.type];
  if (p.type === 'heal') player.hp = Math.min(player.maxHp, player.hp + 35);
  else if (p.type === 'shield') player.shield = player.maxShield;
  else if (p.type === 'rapid') player.rapidTimer = 8;
  else if (p.type === 'nuke') nukeBlast();
  else { player.weapon = p.type.slice(7); player.weaponTimer = 14; SFX.weaponUp(); }
  if (p.type !== 'nuke' && !p.type.startsWith('weapon')) SFX.pickup();
  texts.push({ x: player.x, y: player.y - 26, txt: cfg.label, color: cfg.color, life: 1, t: 0, vy: -40, size: 15 });
}
function nukeBlast(){
  nukeT = .9; shakeAdd(18); SFX.nuke();
  rings.push({ x: player.x, y: player.y, r: 10, maxR: Math.max(W, H) * .8, color: '#ffffff', life: .6, t: 0 });
  for (const b of ebullets) spawnParticles(b.x, b.y, '#ffd27f', 2, 120, .3, 2);
  ebullets.length = 0;
  for (const e of [...enemies]) damageEnemy(e, 140, e.x, e.y, false);
}

/* ---------------- PARTÍCULAS / TEXTOS / ANÉIS ---------------- */
function spawnParticles(x, y, color, n, speed, life, size){
  for (let i = 0; i < n; i++){
    if (particles.length > 600) particles.shift();
    const a = rand(0, TAU), s = rand(speed * .3, speed);
    particles.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: rand(life * .5, life), t: 0, color, size: rand(size * .5, size) });
  }
}
function spawnPortal(x, y, color){
  spawnParticles(x, y, color, 10, 200, .4, 2.5);
  rings.push({ x, y, r: 26, maxR: 6, color, life: .35, t: 0 });
}
function updateParticles(dt){
  const dr = Math.exp(-2.2 * dt);
  for (let i = particles.length - 1; i >= 0; i--){
    const p = particles[i];
    p.t += dt;
    if (p.t >= p.life){ particles.splice(i, 1); continue; }
    p.x += p.vx * dt; p.y += p.vy * dt;
    p.vx *= dr; p.vy *= dr;
  }
}
function updateTexts(dt){
  for (let i = texts.length - 1; i >= 0; i--){
    const t = texts[i];
    t.t += dt; t.y += t.vy * dt; t.vy *= Math.exp(-2 * dt);
    if (t.t >= t.life) texts.splice(i, 1);
  }
}
function updateRings(dt){
  for (let i = rings.length - 1; i >= 0; i--){
    rings[i].t += dt;
    if (rings[i].t >= rings[i].life) rings.splice(i, 1);
  }
}

/* ---------------- ANUNCIADOR ---------------- */
let annQ = [], annT = 0;
function announce(txt, color = '#34e1ff'){ annQ.push({ txt, color }); }
function processAnnouncer(dt){
  if (annT > 0){ annT -= dt; return; }
  if (!annQ.length) return;
  const a = annQ.shift();
  announceEl.textContent = a.txt;
  announceEl.style.color = a.color;
  announceEl.style.textShadow = `0 0 26px ${a.color}`;
  announceEl.classList.remove('show');
  void announceEl.offsetWidth;
  announceEl.classList.add('show');
  annT = 2.3;
}

/* ---------------- MELHORIAS ---------------- */
const UPGRADES = {
  dmg:    { name: 'MUNIÇÃO PESADA',      desc: '+25% de dano em todas as armas',           rar: 0, max: 5, icon: '◆' },
  rate:   { name: 'GATILHO NEURAL',      desc: '+20% de cadência de tiro',                 rar: 0, max: 5, icon: '≡' },
  speed:  { name: 'PROPULSORES IÔNICOS', desc: '+12% de velocidade de voo',                rar: 0, max: 4, icon: '➤' },
  hp:     { name: 'CASCO REFORÇADO',     desc: '+30 de vida máxima e cura 30',             rar: 0, max: 5, icon: '✚' },
  greed:  { name: 'CAÇA-FORTUNAS',       desc: '+25% de pontuação por abate',              rar: 0, max: 3, icon: '¤' },
  magnet: { name: 'FEIXE TRATOR',        desc: '+80% de raio de coleta de cápsulas',       rar: 0, max: 3, icon: '⌖' },
  shield: { name: 'CAPACITOR DE ESCUDO', desc: '+25 de escudo máximo e recarga acelerada', rar: 1, max: 3, icon: '◍' },
  dash:   { name: 'PROPULSOR EXTRA',     desc: '+1 carga de impulso evasivo',              rar: 1, max: 2, icon: '⇶' },
  crit:   { name: 'MIRA CIRÚRGICA',      desc: '+10% de chance de crítico (dano 2.2x)',    rar: 1, max: 5, icon: '✛' },
  pierce: { name: 'PONTA PERFURANTE',    desc: '+1 perfuração em todas as armas',          rar: 1, max: 3, icon: '↯' },
  life:   { name: 'SIFÃO VITAL',         desc: 'Converte 2% do dano causado em vida',      rar: 2, max: 3, icon: '♥' },
  drone:  { name: 'DRONE SENTINELA',     desc: 'Aliado orbital que atira sozinho',         rar: 2, max: 2, icon: '✦' },
};
const RAR_NAME = ['COMUM', 'AVANÇADO', 'ÉPICO'];
const RAR_CSS  = ['#5df2ff', '#ffb347', '#ff4fd8'];
const REPAIR = { name: 'REPARO DE EMERGÊNCIA', desc: 'Restaura 50% da integridade do casco', rar: 0, icon: '✚', repair: true };
function applyUpgrade(key){
  upCount[key] = upN(key) + 1;
  upLog.push(UPGRADES[key].name);
  if (key === 'hp'){ player.maxHp += 30; player.hp = Math.min(player.maxHp, player.hp + 30); }
  if (key === 'shield'){ player.maxShield += 25; player.shield = player.maxShield; }
}
function buildUpgradeCards(bossWave){
  const avail = Object.keys(UPGRADES).filter(k => upN(k) < UPGRADES[k].max);
  const w = k => UPGRADES[k].rar === 0 ? (bossWave ? 3 : 5) : UPGRADES[k].rar === 1 ? 3 : (bossWave ? 4 : 1.6);
  const cards = [];
  while (cards.length < 3 && avail.length){
    let total = 0;
    for (const k of avail) total += w(k);
    let r = Math.random() * total;
    let chosen = avail[0];
    for (const k of avail){ r -= w(k); if (r <= 0){ chosen = k; break; } }
    cards.push(chosen);
    avail.splice(avail.indexOf(chosen), 1);
  }
  while (cards.length < 3) cards.push('repair');
  return cards;
}
function openUpgradeMenu(bossWave){
  state = ST.UP;
  const cards = buildUpgradeCards(bossWave);
  const wrap = document.getElementById('up-cards');
  wrap.innerHTML = '';
  for (const k of cards){
    const isRepair = k === 'repair';
    const u = isRepair ? REPAIR : UPGRADES[k];
    const el = document.createElement('div');
    el.className = 'card r' + u.rar;
    el.innerHTML = `<div class="rar">${RAR_NAME[u.rar]}</div><span class="ico">${u.icon}</span><h3>${u.name}</h3><p>${u.desc}</p>` +
      (!isRepair ? `<span class="lvl">${upN(k)}/${u.max}</span>` : '');
    el.addEventListener('click', () => {
      SFX.upgrade();
      if (isRepair) player.hp = Math.min(player.maxHp, player.hp + player.maxHp * .5);
      else applyUpgrade(k);
      hide(document.getElementById('upgrades'));
      state = ST.PLAY;
      breakTimer = 2.4;
      announce(u.name, RAR_CSS[u.rar]);
    });
    wrap.appendChild(el);
  }
  show(document.getElementById('upgrades'));
}
document.getElementById('btn-skip').addEventListener('click', () => {
  SFX.click();
  score += 500;
  hide(document.getElementById('upgrades'));
  state = ST.PLAY;
  breakTimer = 2.4;
  announce('+500 PONTOS', '#6f8db0');
});

/* ---------------- ONDAS ---------------- */
function buildWave(n){
  const q = [];
  const add = (t, c) => { for (let i = 0; i < c; i++) q.push(t); };
  add('grunt', Math.min(4 + Math.floor(n * 1.2), 14));
  if (n >= 2) add('speeder', Math.min(Math.floor(n * .8), 8));
  if (n >= 3){ add('shooter', Math.min(Math.floor((n - 1) * .7), 7)); add('bomber', Math.min(Math.floor((n - 1) * .6), 7)); }
  if (n >= 4) add('splitter', Math.min(Math.floor((n - 2) * .5), 5));
  if (n >= 5) add('tank', Math.min(Math.floor((n - 3) / 2), 4));
  for (let i = q.length - 1; i > 0; i--){ const j = randi(0, i); [q[i], q[j]] = [q[j], q[i]]; }
  return q;
}
function startWave(){
  wave++;
  if (wave % 5 === 0){
    spawnQueue = ['boss'];
    for (let i = 0; i < Math.min(2 + Math.floor(wave / 2), 6); i++) spawnQueue.push('grunt');
    spawnGap = 1.4;
    musicInt = 2;
    SFX.bossAlarm();
    announce('⚠ AMEAÇA COLOSSAL DETECTADA', '#ff2e63');
  } else {
    spawnQueue = buildWave(wave);
    spawnGap = Math.max(.35, 1.1 - wave * .05);
    musicInt = wave >= 4 ? 1 : 0;
    SFX.wave();
    announce('ONDA ' + wave, '#34e1ff');
  }
  spawnTimer = 1.2;
  waveActive = true;
  waveLabel.textContent = 'ONDA ' + wave;
}
function waveLogic(dt){
  if (waveActive){
    spawnTimer -= dt;
    if (spawnTimer <= 0 && spawnQueue.length){
      const t = spawnQueue.pop();
      const p = t === 'boss' ? { x: W / 2, y: -90 } : edgeSpawn();
      const e = makeEnemy(t, p.x, p.y);
      enemies.push(e);
      if (t === 'boss'){ bossRef = e; hitStopAdd(.12, .4); }
      spawnPortal(p.x, p.y, e.color);
      spawnTimer = spawnGap * rand(.6, 1.3);
    }
    if (!spawnQueue.length && enemies.length === 0){
      waveActive = false;
      const bonus = Math.round((200 + wave * 50) * greedMult());
      score += bonus;
      player.hp = Math.min(player.maxHp, player.hp + 15);
      announce('SETOR LIMPO  +' + bonus, '#9dff3f');
      musicInt = 0;
      openUpgradeMenu(wave % 5 === 0);
    }
  } else {
    breakTimer -= dt;
    if (breakTimer <= 0) startWave();
  }
}

/* ---------------- ENTRADA ---------------- */
const keys = {};
const mouse = { x: window.innerWidth / 2, y: window.innerHeight / 2, down: false };
window.addEventListener('keydown', e => {
  if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
  keys[e.code] = true;
  if (e.code === 'KeyM'){ initAudio(); setMuted(!muted); announce(muted ? 'SOM DESLIGADO' : 'SOM LIGADO', '#6f8db0'); }
  if ((e.code === 'KeyP' || e.code === 'Escape') && (state === ST.PLAY || state === ST.PAUSE)) togglePause();
  if (e.code === 'Enter' && (state === ST.MENU || state === ST.OVER)) startGame();
});
window.addEventListener('keyup', e => keys[e.code] = false);
window.addEventListener('blur', () => {
  for (const k in keys) keys[k] = false;
  mouse.down = false;
  if (state === ST.PLAY) togglePause();
});
window.addEventListener('mousemove', e => { mouse.x = e.clientX; mouse.y = e.clientY; });
window.addEventListener('mousedown', () => {
  if (state === ST.PLAY){ initAudio(); if (actx && actx.resume) actx.resume(); mouse.down = true; }
});
window.addEventListener('mouseup', () => mouse.down = false);
canvas.addEventListener('contextmenu', e => e.preventDefault());
function setMuted(m){ muted = m; if (masterGain) masterGain.gain.value = m ? 0 : .5; }

/* ---------------- UI / FLUXO ---------------- */
const $ = id => document.getElementById(id);
const hudEl = $('hud'), hpFill = $('hp-fill'), shFill = $('sh-fill'), dashFill = $('dash-fill'), dashTxt = $('dash-txt'),
  waveLabel = $('wave-label'), bossWrap = $('boss-wrap'), bossFill = $('boss-fill'),
  scoreEl = $('score'), hiEl = $('hi'), killcEl = $('killc'),
  comboWrap = $('combo-wrap'), comboX = $('combo-x'), comboFill = $('combo-fill'),
  weaponName = $('weapon-name'), weaponFill = $('weapon-fill'),
  announceEl = $('announce'), hurtEl = $('hurt-flash'), nukeEl = $('nuke-flash'),
  menuEl = $('menu'), pauseEl = $('pause'), goEl = $('gameover'), menuHi = $('menu-hi'), newRec = $('new-record');
const show = el => el.classList.remove('hidden');
const hide = el => el.classList.add('hidden');

const radar = $('radar'), rctx = radar.getContext('2d');
function drawRadar(){
  const S = 140, c = S / 2, sc = 62 / (Math.max(W, H) / 2);
  rctx.clearRect(0, 0, S, S);
  rctx.save();
  rctx.beginPath(); rctx.arc(c, c, S / 2 - 2, 0, TAU); rctx.clip();
  rctx.fillStyle = 'rgba(5,12,22,.85)';
  rctx.fillRect(0, 0, S, S);
  rctx.strokeStyle = 'rgba(93,242,255,.14)';
  rctx.lineWidth = 1;
  for (let r = 22; r < 70; r += 22){ rctx.beginPath(); rctx.arc(c, c, r, 0, TAU); rctx.stroke(); }
  const sw = gtime * 1.6;
  rctx.strokeStyle = 'rgba(93,242,255,.35)';
  rctx.beginPath(); rctx.moveTo(c, c);
  rctx.lineTo(c + Math.cos(sw) * 70, c + Math.sin(sw) * 70); rctx.stroke();
  for (const p of pickups){
    const px = c + (p.x - player.x) * sc, py = c + (p.y - player.y) * sc;
    rctx.fillStyle = '#3dff8e';
    rctx.fillRect(px - 1.5, py - 1.5, 3, 3);
  }
  for (const e of enemies){
    const px = c + (e.x - player.x) * sc, py = c + (e.y - player.y) * sc;
    if (px < -4 || px > S + 4 || py < -4 || py > S + 4) continue;
    if (e.type === 'boss'){
      rctx.fillStyle = '#ff2e63';
      rctx.beginPath(); rctx.arc(px, py, 4.5 + Math.sin(gtime * 8) * 1.2, 0, TAU); rctx.fill();
    } else {
      rctx.fillStyle = e.elite ? '#ffd23f' : e.color;
      rctx.beginPath(); rctx.arc(px, py, e.elite ? 3.2 : 2.2, 0, TAU); rctx.fill();
    }
  }
  rctx.save();
  rctx.translate(c, c);
  rctx.rotate(player.aim);
  rctx.fillStyle = '#eafcff';
  rctx.beginPath(); rctx.moveTo(7, 0); rctx.lineTo(-4, -4.5); rctx.lineTo(-4, 4.5); rctx.closePath(); rctx.fill();
  rctx.restore();
  rctx.restore();
}
function upsSummary(){
  const entries = Object.entries(upCount);
  if (!entries.length) return '';
  return entries.map(([k, n]) => `${UPGRADES[k].name} ×${n}`).join('  ·  ');
}
function clearField(){
  bullets.length = 0; ebullets.length = 0; enemies.length = 0; pickups.length = 0;
  particles.length = 0; texts.length = 0; rings.length = 0; sings.length = 0;
  bossRef = null;
  hide(bossWrap);
}
function resetGame(){
  clearField();
  upCount = {}; upLog = [];
  score = 0; displayScore = 0; combo = 0; comboTimer = 0; comboBest = 0;
  kills = 0; shotsFired = 0; shotsHit = 0; elapsed = 0;
  wave = 0; waveActive = false; breakTimer = 1.6; spawnQueue = []; spawnTimer = 0;
  shake = 0; slowT = 0; nukeT = 0; musicInt = 0; droneCd = 0;
  Object.assign(player, {
    x: W / 2, y: H / 2, vx: 0, vy: 0, hp: 100, maxHp: 100, shield: 50, maxShield: 50,
    weapon: 'blaster', weaponTimer: 0, rapidTimer: 0, fireCd: 0,
    dashTime: 0, dashAmmo: 1, invuln: 1, alive: true, hurtT: 0, shieldDelay: 0,
  });
  waveLabel.textContent = 'ONDA 1';
}
function startGame(){
  initAudio();
  if (actx && actx.resume) actx.resume();
  startMusic();
  SFX.click();
  resetGame();
  hide(menuEl); hide(goEl); hide(pauseEl); hide($('upgrades')); show(hudEl);
  state = ST.PLAY;
}
function togglePause(){
  if (state === ST.PLAY){
    state = ST.PAUSE;
    const s = upsSummary();
    $('pause-ups').innerHTML = s ? '<b style="color:var(--cyan)">MELHORIAS:</b><br>' + s : 'Nenhuma melhoria adquirida ainda.';
    show(pauseEl); SFX.click();
  }
  else if (state === ST.PAUSE){ state = ST.PLAY; hide(pauseEl); SFX.click(); }
}
function showMenu(){
  state = ST.MENU;
  clearField();
  hurtEl.style.opacity = 0; nukeEl.style.opacity = 0;
  hide(hudEl); hide(goEl); hide(pauseEl); hide($('upgrades')); show(menuEl);
  menuHi.textContent = hiscore.toLocaleString('pt-BR');
}
function gameOver(){
  state = ST.OVER;
  hide(hudEl);
  hurtEl.style.opacity = 0; nukeEl.style.opacity = 0;
  musicInt = 0;
  const isRec = score > hiscore;
  if (isRec){ hiscore = score; saveHi(hiscore); }
  $('st-score').textContent = score.toLocaleString('pt-BR');
  $('st-hi').textContent = hiscore.toLocaleString('pt-BR');
  $('st-waves').textContent = wave;
  $('st-kills').textContent = kills;
  $('st-combo').textContent = 'x' + comboBest;
  $('st-acc').textContent = (shotsFired ? Math.round(shotsHit / shotsFired * 100) : 0) + '%';
  const s = upsSummary();
  $('st-ups').innerHTML = s ? '<b>BUILD FINAL:</b> ' + s : '';
  newRec.classList.toggle('hidden', !isRec);
  show(goEl);
}
$('btn-start').addEventListener('click', startGame);
$('btn-retry').addEventListener('click', startGame);
$('btn-resume').addEventListener('click', togglePause);
$('btn-quit').addEventListener('click', () => { SFX.click(); showMenu(); });
$('btn-menu').addEventListener('click', () => { SFX.click(); showMenu(); });

function syncHUD(){
  hpFill.style.width = (player.hp / player.maxHp * 100) + '%';
  shFill.style.width = (player.shield / player.maxShield * 100) + '%';
  const dashMax = 1 + upN('dash');
  const frac = player.dashAmmo >= dashMax ? 1 : player.dashAmmo % 1;
  dashFill.style.width = (frac * 100) + '%';
  dashFill.classList.toggle('ready', player.dashAmmo >= 1);
  dashTxt.textContent = 'x' + Math.floor(player.dashAmmo);
  displayScore += (score - displayScore) * .2;
  if (Math.abs(score - displayScore) < 1) displayScore = score;
  scoreEl.textContent = Math.round(displayScore).toLocaleString('pt-BR');
  hiEl.textContent = 'RECORDE ' + Math.max(hiscore, score).toLocaleString('pt-BR');
  killcEl.textContent = 'ABATES ' + kills;
  comboWrap.classList.toggle('on', combo > 1);
  comboX.textContent = 'x' + (1 + Math.min(combo, 40) * .1).toFixed(1);
  comboFill.style.width = (clamp(comboTimer / 3, 0, 1) * 100) + '%';
  const w = WEAPONS[player.weapon];
  weaponName.textContent = w.name + (player.rapidTimer > 0 ? ' ⚡' : '');
  weaponName.style.color = w.color;
  weaponFill.style.width = (player.weaponTimer > 0 ? player.weaponTimer / 14 * 100 : 100) + '%';
  weaponFill.style.background = w.color;
  if (bossRef){ show(bossWrap); bossFill.style.width = (bossRef.hp / bossRef.maxHp * 100) + '%'; }
  else hide(bossWrap);
  let hurt = clamp(player.hurtT * .9, 0, .85);
  if (player.alive && player.hp < 30) hurt = Math.max(hurt, .22 + .14 * Math.sin(gtime * 6));
  hurtEl.style.opacity = hurt;
  nukeEl.style.opacity = nukeT;
  drawRadar();
}

/* ================= DESENHO ================= */
function shapePath(e){
  const r = e.r;
  ctx.beginPath();
  switch (e.type){
    case 'grunt': case 'mini':
      ctx.moveTo(r, 0); ctx.lineTo(-r * .75, r * .7); ctx.lineTo(-r * .4, 0); ctx.lineTo(-r * .75, -r * .7); break;
    case 'speeder':
      ctx.moveTo(r * 1.5, 0); ctx.lineTo(-r, r * .55); ctx.lineTo(-r * .45, 0); ctx.lineTo(-r, -r * .55); break;
    case 'shooter':
      for (let i = 0; i < 6; i++){ const an = i / 6 * TAU; ctx[i ? 'lineTo' : 'moveTo'](Math.cos(an) * r, Math.sin(an) * r); } break;
    case 'bomber':
      ctx.arc(0, 0, r * .75, 0, TAU);
      for (let i = 0; i < 6; i++){
        const an = i / 6 * TAU + e.rot;
        ctx.moveTo(Math.cos(an) * r * .75, Math.sin(an) * r * .75);
        ctx.lineTo(Math.cos(an) * r * 1.15, Math.sin(an) * r * 1.15);
      }
      break;
    case 'splitter':
      ctx.rect(-r * .75, -r * .75, r * 1.5, r * 1.5); break;
    case 'tank':
      for (let i = 0; i < 8; i++){ const an = i / 8 * TAU + TAU / 16; ctx[i ? 'lineTo' : 'moveTo'](Math.cos(an) * r, Math.sin(an) * r); } break;
    case 'boss':
      for (let i = 0; i < 18; i++){ const rr = i % 2 ? r * .72 : r, an = i / 18 * TAU; ctx[i ? 'lineTo' : 'moveTo'](Math.cos(an) * rr, Math.sin(an) * rr); } break;
  }
  ctx.closePath();
}
function drawEnemies(){
  for (const e of enemies){
    ctx.save();
    ctx.translate(e.x, e.y);
    const flash = e.flash > 0;
    const baseCol = (e.type === 'boss' && e.rage) ? '#ff8c1a' : e.color;
    const col = flash ? '#ffffff' : baseCol;
    ctx.shadowColor = baseCol; ctx.shadowBlur = e.type === 'boss' ? 26 : 12;
    if (e.elite){
      ctx.save();
      ctx.rotate(gtime * 1.5);
      ctx.strokeStyle = '#ffd23f'; ctx.lineWidth = 2;
      ctx.setLineDash([6, 6]);
      ctx.beginPath(); ctx.arc(0, 0, e.r + 7, 0, TAU); ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
    }
    if (e.type !== 'boss' && e.hp < e.maxHp){
      const w = e.r * 2, f = clamp(e.hp / e.maxHp, 0, 1);
      ctx.shadowBlur = 0;
      ctx.fillStyle = 'rgba(5,10,18,.7)'; ctx.fillRect(-w / 2, -e.r - 11, w, 4);
      ctx.fillStyle = f > .5 ? '#7dff6b' : f > .25 ? '#ffd23f' : '#ff5a4d';
      ctx.fillRect(-w / 2, -e.r - 11, w * f, 4);
      ctx.shadowBlur = 12;
    }
    if (e.type === 'boss' && e.attack === 'charge' && e.phaseT > 0){
      ctx.strokeStyle = `rgba(255,46,99,${.3 + .35 * Math.abs(Math.sin(gtime * 22))})`;
      ctx.setLineDash([10, 8]); ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(e.lockA) * 700, Math.sin(e.lockA) * 700); ctx.stroke();
      ctx.setLineDash([]);
    }
    ctx.rotate(e.type === 'bomber' ? 0 : e.rot);
    ctx.strokeStyle = col;
    ctx.fillStyle = e.type === 'bomber'
      ? (Math.sin(e.t * 10) > 0 ? '#ff3d5a' : '#ff8a9c')
      : col;
    ctx.lineWidth = 2;
    ctx.globalAlpha = flash ? 1 : .2;
    shapePath(e); ctx.fill();
    ctx.globalAlpha = 1; ctx.stroke();
    if (e.type === 'shooter'){ ctx.beginPath(); ctx.arc(0, 0, 3.5 + Math.sin(gtime * 6) * 1.2, 0, TAU); ctx.fill(); }
    if (e.type === 'tank'){ ctx.beginPath(); ctx.arc(0, 0, e.r * .5, 0, TAU); ctx.stroke(); }
    if (e.type === 'splitter'){
      ctx.beginPath();
      ctx.moveTo(-e.r * .6, 0); ctx.lineTo(e.r * .6, 0);
      ctx.moveTo(0, -e.r * .6); ctx.lineTo(0, e.r * .6); ctx.stroke();
    }
    if (e.type === 'boss'){
      ctx.globalAlpha = .4; ctx.beginPath(); ctx.arc(0, 0, e.r * .45, 0, TAU); ctx.stroke();
      ctx.globalAlpha = .75 + .25 * Math.sin(gtime * (e.rage ? 9 : 5));
      ctx.fillStyle = flash ? '#fff' : baseCol;
      ctx.beginPath(); ctx.arc(0, 0, e.r * .18, 0, TAU); ctx.fill();
      ctx.globalAlpha = 1;
    }
    ctx.restore();
  }
}
function drawPlayer(){
  if (!player.alive) return;
  ctx.save();
  ctx.translate(player.x, player.y);
  if (player.shield > 0){
    ctx.strokeStyle = `rgba(52,225,255,${.15 + .45 * player.shield / player.maxShield})`;
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(0, 0, player.r + 7 + Math.sin(gtime * 4) * 1.5, 0, TAU); ctx.stroke();
  }
  ctx.rotate(player.aim);
  if (player.invuln > 0 && Math.floor(gtime * 20) % 2 === 0) ctx.globalAlpha = .35;
  ctx.shadowColor = '#3ae0ff'; ctx.shadowBlur = 16;
  ctx.fillStyle = '#0b2d3a'; ctx.strokeStyle = '#5df2ff'; ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(16, 0); ctx.lineTo(-10, -11); ctx.lineTo(-5, 0); ctx.lineTo(-10, 11);
  ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#bffaff';
  ctx.beginPath(); ctx.arc(3, 0, 3, 0, TAU); ctx.fill();
  const fl = rand(4, 10);
  ctx.fillStyle = 'rgba(90,220,255,.85)';
  ctx.beginPath(); ctx.moveTo(-8, -4); ctx.lineTo(-8 - fl, 0); ctx.lineTo(-8, 4); ctx.closePath(); ctx.fill();
  ctx.restore();
}
function drawDrones(){
  const n = upN('drone');
  if (!n || !player.alive) return;
  for (let i = 0; i < n; i++){
    const ang = gtime * 2.2 + i * TAU / n;
    const x = player.x + Math.cos(ang) * 34;
    const y = player.y + Math.sin(ang) * 34;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(gtime * 3 + i);
    ctx.shadowColor = '#5df2ff'; ctx.shadowBlur = 10;
    ctx.fillStyle = '#0b2d3a'; ctx.strokeStyle = '#5df2ff'; ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(6, 0); ctx.lineTo(-4, -5); ctx.lineTo(-4, 5);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.restore();
  }
}
function drawBullets(){
  ctx.globalCompositeOperation = 'lighter';
  for (const b of bullets){
    ctx.save();
    ctx.translate(b.x, b.y);
    ctx.shadowColor = b.color; ctx.shadowBlur = 10;
    ctx.fillStyle = b.color;
    if (b.sing){
      ctx.beginPath(); ctx.arc(0, 0, 7 + Math.sin(gtime * 12) * 1.5, 0, TAU); ctx.fill();
      ctx.globalAlpha = .5;
      ctx.strokeStyle = b.color; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(0, 0, 12, 0, TAU); ctx.stroke();
    } else {
      ctx.rotate(Math.atan2(b.vy, b.vx));
      if (b.type === 'laser') ctx.fillRect(-14, -1.5, 22, 3);
      else { ctx.beginPath(); ctx.ellipse(0, 0, b.r * 2.2, b.r, 0, 0, TAU); ctx.fill(); }
    }
    ctx.restore();
  }
  ctx.globalCompositeOperation = 'source-over';
}
function drawEbullets(){
  for (const b of ebullets){
    ctx.shadowColor = b.color; ctx.shadowBlur = 10;
    ctx.fillStyle = b.color;
    ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, TAU); ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.arc(b.x, b.y, b.r * .45, 0, TAU); ctx.fill();
  }
  ctx.shadowBlur = 0;
}
function drawSings(){
  for (const s of sings){
    ctx.save();
    ctx.translate(s.x, s.y);
    ctx.fillStyle = '#050208';
    ctx.beginPath(); ctx.arc(0, 0, 16, 0, TAU); ctx.fill();
    ctx.strokeStyle = '#b06bff'; ctx.lineWidth = 3;
    ctx.shadowColor = '#b06bff'; ctx.shadowBlur = 18;
    for (let i = 0; i < 3; i++){
      ctx.beginPath();
      ctx.arc(0, 0, 24 + i * 8, gtime * 4 + i * 2.1, gtime * 4 + i * 2.1 + 2);
      ctx.stroke();
    }
    ctx.globalAlpha = .12;
    ctx.beginPath(); ctx.arc(0, 0, s.r, 0, TAU); ctx.stroke();
    ctx.restore();
    ctx.globalAlpha = 1;
  }
}
function drawGlyph(type){
  ctx.lineWidth = 2;
  switch (type){
    case 'heal': ctx.fillRect(-1.5, -6, 3, 12); ctx.fillRect(-6, -1.5, 12, 3); break;
    case 'shield': ctx.beginPath(); ctx.arc(0, 0, 5, 0, TAU * .75); ctx.stroke(); break;
    case 'rapid':
      ctx.beginPath(); ctx.moveTo(2, -6); ctx.lineTo(-3, 1); ctx.lineTo(1, 1); ctx.lineTo(-2, 6); ctx.stroke(); break;
    case 'nuke':
      ctx.beginPath(); ctx.arc(0, 0, 2, 0, TAU); ctx.fill();
      for (let i = 0; i < 4; i++){
        const an = i / 4 * TAU;
        ctx.beginPath(); ctx.moveTo(Math.cos(an) * 3, Math.sin(an) * 3);
        ctx.lineTo(Math.cos(an) * 6, Math.sin(an) * 6); ctx.stroke();
      }
      break;
    default:
      ctx.beginPath(); ctx.moveTo(-4, 4); ctx.lineTo(0, -4); ctx.lineTo(4, 4); ctx.stroke();
  }
}
function drawPickups(){
  for (const p of pickups){
    const cfg = PICKUPS[p.type];
    const blink = p.t > 9 ? (Math.sin(p.t * 12) > 0 ? 1 : .3) : 1;
    ctx.save();
    ctx.translate(p.x, p.y + Math.sin(p.t * 3) * 3);
    ctx.globalAlpha = blink;
    ctx.shadowColor = cfg.color; ctx.shadowBlur = 14;
    ctx.strokeStyle = cfg.color; ctx.lineWidth = 2;
    ctx.save(); ctx.rotate(p.t * 1.5); ctx.strokeRect(-8, -8, 16, 16); ctx.restore();
    ctx.fillStyle = cfg.color;
    drawGlyph(p.type);
    ctx.restore();
    const rr = 14 + (p.t % 1) * 12;
    ctx.globalAlpha = .5 * (1 - (p.t % 1)) * blink;
    ctx.strokeStyle = cfg.color;
    ctx.beginPath(); ctx.arc(p.x, p.y, rr, 0, TAU); ctx.stroke();
    ctx.globalAlpha = 1;
  }
}
function drawParticles(){
  ctx.globalCompositeOperation = 'lighter';
  for (const p of particles){
    ctx.globalAlpha = 1 - p.t / p.life;
    ctx.fillStyle = p.color;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.size * (1 - p.t / p.life) + .3, 0, TAU); ctx.fill();
  }
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'source-over';
}
function drawRings(){
  for (const r of rings){
    const k = r.t / r.life, ease = 1 - Math.pow(1 - k, 3);
    ctx.globalAlpha = (1 - k) * .8;
    ctx.strokeStyle = r.color; ctx.lineWidth = 2.5 * (1 - k) + .5;
    ctx.beginPath(); ctx.arc(r.x, r.y, r.r + (r.maxR - r.r) * ease, 0, TAU); ctx.stroke();
  }
  ctx.globalAlpha = 1;
}
function drawTexts(){
  ctx.textAlign = 'center';
  for (const t of texts){
    ctx.globalAlpha = 1 - t.t / t.life;
    ctx.font = `700 ${t.size}px Rajdhani, sans-serif`;
    ctx.fillStyle = t.color;
    ctx.fillText(t.txt, t.x, t.y);
  }
  ctx.globalAlpha = 1;
}
function drawCrosshair(){
  ctx.save();
  ctx.translate(mouse.x, mouse.y);
  ctx.rotate(gtime * 1.2);
  ctx.strokeStyle = 'rgba(140,240,255,.9)'; ctx.lineWidth = 1.6;
  for (let i = 0; i < 4; i++){
    ctx.rotate(Math.PI / 2);
    ctx.beginPath(); ctx.moveTo(12, 0); ctx.lineTo(18, 0); ctx.stroke();
  }
  ctx.beginPath(); ctx.arc(0, 0, 3, 0, TAU); ctx.stroke();
  ctx.restore();
  ctx.fillStyle = 'rgba(140,240,255,.9)';
  ctx.beginPath(); ctx.arc(mouse.x, mouse.y, 1.4, 0, TAU); ctx.fill();
}
function drawPostFX(){
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  const g = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * .35, W / 2, H / 2, Math.max(W, H) * .75);
  g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(2,6,14,.55)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
}
function render(){
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  drawBackground(gtime);
  if (shake > .05) ctx.translate(rand(-shake, shake), rand(-shake, shake));
  drawRings();
  drawSings();
  drawPickups();
  drawEnemies();
  drawEbullets();
  drawBullets();
  drawPlayer();
  drawDrones();
  drawParticles();
  drawTexts();
  if (state === ST.PLAY && player.alive) drawCrosshair();
  drawPostFX();
}

/* ================= LOOP ================= */
let last = performance.now(), starShootT = 2;
function loop(now){
  requestAnimationFrame(loop);
  let rawDt = (now - last) / 1000; last = now;
  if (rawDt > .06) rawDt = .06;
  let ts = 1;
  if (slowT > 0){ slowT -= rawDt; ts = slowScale; }
  const dt = rawDt * ts;

  if (state !== ST.PAUSE){
    gtime += rawDt;
    updateBackground(rawDt);
    updateParticles(state === ST.PLAY ? dt : rawDt);
    updateTexts(state === ST.PLAY ? dt : rawDt);
    updateRings(state === ST.PLAY ? dt : rawDt);
    processAnnouncer(rawDt);
    starShootT -= rawDt;
    if (starShootT <= 0 && state !== ST.PLAY){
      starShootT = rand(2, 5);
      particles.push({ x: rand(0, W), y: rand(0, H * .4), vx: rand(300, 500), vy: rand(80, 160), life: .7, t: 0, color: '#9fd8ff', size: 2 });
    }
  }

  if (state === ST.PLAY){
    elapsed += dt;
    shake *= Math.exp(-5 * dt); if (shake < .08) shake = 0;
    nukeT = Math.max(0, nukeT - dt * 1.8);
    comboTimer -= dt; if (comboTimer <= 0) combo = 0;

    if (!player.alive){ deathT -= dt; if (deathT <= 0){ gameOver(); render(); return; } }
    updatePlayer(dt);
    updateDrones(dt);
    updateBullets(dt);
    updateEnemies(dt);
    updateEbullets(dt);
    updateSings(dt);
    updatePickups(dt);
    waveLogic(dt);
    syncHUD();
  }
  render();
}

/* ================= BOOT ================= */
menuHi.textContent = hiscore.toLocaleString('pt-BR');
requestAnimationFrame(loop);