const STORAGE_KEY = "robot100_save_v1";

const state = {
  screen: "home", // "home" | "playing"
  mode: "normal", // "normal" | "secret"
  paused: false,
  shopModalOpen: false,
  shopTab: "all", // "all" | "weapons" | "skins"
  maxBattery: 100, battery: 100,
  level: 1, maxLevel: 1000,
  secretLevel: 1, maxSecretLevel: 20,
  coins: 0, score: 0, coinGainPerShot: 5,
  scorePerShot: 15, skin: "cyber", weapon: "pistol",
  ownedWeapons: ["pistol"], ownedSkins: ["cyber"],
  theme: "street", boss: null, deathAnim: null, fireCooldown: 0,
  pointerDown: false, tick: 0
};

const el = {
  battery: document.getElementById("battery"), level: document.getElementById("level"),
  coins: document.getElementById("coins"), shootBtn: document.getElementById("shootBtn"),
  shopBtn: document.getElementById("shopBtn"), shopPanel: document.getElementById("shopPanel"),
  closeShopBtn: document.getElementById("closeShopBtn"), shopItems: document.getElementById("shopItems"),
  canvas: document.getElementById("gameCanvas")
};

const ctx = el.canvas ? el.canvas.getContext("2d") : null;
const themes = ["street", "zoo", "mall", "antarctica", "desert"];
const themeNamesHe = {
  street: "רחוב עירוני", zoo: "גן חיות", mall: "קניון", antarctica: "אנטארקטיקה", desert: "מדבר"
};

const skins = {
  cyber: { name: "סייבר כחול", body: "#38bdf8", shade: "#0284c7", visor: "#e0f2fe", accent: "#22d3ee", stripe: "#7dd3fc" },
  neon: { name: "ניאון סגול", body: "#c084fc", shade: "#7e22ce", visor: "#fae8ff", accent: "#e879f9", stripe: "#f0abfc" },
  tactical: { name: "אמרלד צבאי", body: "#34d399", shade: "#047857", visor: "#d1fae5", accent: "#10b981", stripe: "#6ee7b7" },
  crimson: { name: "קרימזון אדום", body: "#fb7185", shade: "#be123c", visor: "#ffe4e6", accent: "#f43f5e", stripe: "#fda4af" },
  solar: { name: "זהב מלכותי", body: "#fbbf24", shade: "#b45309", visor: "#fef9c3", accent: "#f97316", stripe: "#fde047" }
};

const weapons = {
  pistol: { name: "פיסטול", cooldown: 14, spread: 0.03, pellets: 1, speed: 10.5, damage: 1, drain: 3, color: "#38bdf8" },
  mk: { name: "MK", cooldown: 9, spread: 0.05, pellets: 1, speed: 12.5, damage: 1.5, drain: 3, color: "#facc15" },
  smg: { name: "SMG מרסס", cooldown: 4, spread: 0.17, pellets: 1, speed: 11.5, damage: 0.9, drain: 2, color: "#f472b6" },
  ar: { name: "AR סער", cooldown: 7, spread: 0.08, pellets: 1, speed: 13.5, damage: 1.8, drain: 3, color: "#34d399" },
  shotgun: { name: "רובה פיזור", cooldown: 20, spread: 0.34, pellets: 4, speed: 9.8, damage: 1, drain: 5, color: "#fb923c" }
};

const shopCatalog = [
  { type: "heal", id: "charge", name: "טעינת סוללה (+60%)", cost: 35, apply: () => { state.battery = Math.min(state.maxBattery, state.battery + Math.round(state.maxBattery * 0.6)); } },
  { type: "weapon", id: "mk", name: "MK", cost: 85 },
  { type: "weapon", id: "smg", name: "SMG מרסס", cost: 130 },
  { type: "weapon", id: "ar", name: "AR סער", cost: 190 },
  { type: "weapon", id: "shotgun", name: "רובה פיזור", cost: 240 },
  { type: "skin", id: "neon", name: "ניאון סגול", cost: 70 },
  { type: "skin", id: "tactical", name: "אמרלד צבאי", cost: 110 },
  { type: "skin", id: "crimson", name: "קרימזון אדום", cost: 150 },
  { type: "skin", id: "solar", name: "זהב מלכותי", cost: 220 }
];

const bossTemplates = [
  { title: "שומר השער", body: "#f43f5e", shade: "#881337", visor: "#ffe4e6", accent: "#fb7185", stripe: "#fda4af", pattern: "aimed" },
  { title: "טורף הברזל", body: "#f97316", shade: "#7c2d12", visor: "#ffedd5", accent: "#fb923c", stripe: "#fdba74", pattern: "twin" },
  { title: "מכונת הסערה", body: "#eab308", shade: "#713f12", visor: "#fef9c3", accent: "#facc15", stripe: "#fde047", pattern: "spread" },
  { title: "ענק הניאון", body: "#a855f7", shade: "#4c1d95", visor: "#f3e8ff", accent: "#c084fc", stripe: "#d8b4fe", pattern: "spiral" },
  { title: "קוטל המתכת", body: "#10b981", shade: "#064e3b", visor: "#d1fae5", accent: "#34d399", stripe: "#6ee7b7", pattern: "rapid" }
];

const player = { x: 70, y: 220, speed: 4.6, radius: 17, aimAngle: 0, walkPhase: 0 };
const startPad = { x: 70, y: 220, radius: 32 };
const exitPad = { x: 720, y: 220, radius: 34 };
const keys = {}, obstacles = [], fallingTiles = [], camels = [], cars = [], zooAnimals = [], enemies = [], projectiles = [], enemyProjectiles = [], particles = [];

let homeButtons = [];
let pauseHudButtons = [];
let shopOverlayHits = [];

function saveProgress() {
  try {
    const payload = {
      coins: state.coins,
      score: state.score,
      level: state.level,
      secretLevel: state.secretLevel,
      skin: state.skin,
      weapon: state.weapon,
      ownedWeapons: state.ownedWeapons,
      ownedSkins: state.ownedSkins
    };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
  } catch (err) {
    // מתעלם אם אחסון הדפדפן חסום
  }
}

function loadProgress() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return;
    const data = JSON.parse(raw);
    if (typeof data.coins === "number" && Number.isFinite(data.coins)) state.coins = Math.max(0, data.coins);
    if (typeof data.score === "number" && Number.isFinite(data.score)) state.score = Math.max(0, data.score);
    if (typeof data.level === "number" && Number.isFinite(data.level)) state.level = Math.max(1, Math.min(state.maxLevel, Math.floor(data.level)));
    if (typeof data.secretLevel === "number" && Number.isFinite(data.secretLevel)) state.secretLevel = Math.max(1, Math.min(state.maxSecretLevel, Math.floor(data.secretLevel)));
    if (typeof data.skin === "string" && skins[data.skin]) state.skin = data.skin;
    if (typeof data.weapon === "string" && weapons[data.weapon]) state.weapon = data.weapon;
    if (Array.isArray(data.ownedWeapons)) {
      const validW = data.ownedWeapons.filter((w) => weapons[w]);
      if (validW.length > 0) {
        if (!validW.includes("pistol")) validW.unshift("pistol");
        state.ownedWeapons = validW;
      }
    }
    if (Array.isArray(data.ownedSkins)) {
      const validS = data.ownedSkins.filter((s) => skins[s]);
      if (validS.length > 0) {
        if (!validS.includes("cyber")) validS.unshift("cyber");
        state.ownedSkins = validS;
      }
    }
  } catch (err) {
    // מתעלם אם הנתונים השמורים אינם תקינים
  }
}

function seededRandom(seed) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
}

function circleHitsBox(cx, cy, r, box) {
  const dx = cx - Math.max(box.x, Math.min(cx, box.x + box.w));
  const dy = cy - Math.max(box.y, Math.min(cy, box.y + box.h));
  return dx * dx + dy * dy < r * r;
}

function resolveBoxCollisions(entity) {
  for (const box of obstacles) {
    if (!circleHitsBox(entity.x, entity.y, entity.radius, box)) continue;
    const dx = entity.x - Math.max(box.x, Math.min(entity.x, box.x + box.w));
    const dy = entity.y - Math.max(box.y, Math.min(entity.y, box.y + box.h));
    const dist = Math.hypot(dx, dy);
    if (dist > 0.0001) {
      const overlap = entity.radius - dist;
      entity.x += (dx / dist) * overlap;
      entity.y += (dy / dist) * overlap;
    } else entity.x += entity.radius;
  }
}

function getDifficulty(lvl) {
  return {
    botCount: Math.min(18, 2 + Math.floor(lvl * 1.1)),
    botSpeedBoost: Math.min(2.2, (lvl - 1) * 0.045),
    botHpBoost: Math.floor((lvl - 1) / 3),
    cooldownFactor: Math.max(0.52, 1 - (lvl - 1) * 0.015),
    obsCount: Math.min(7, 3 + Math.floor(lvl * 0.4)),
    carSpeed: 1.8 + Math.min(2.6, lvl * 0.05),
    camelSpeed: 1.1 + Math.min(2.1, lvl * 0.04)
  };
}

function createSecretBoss(w, h, sLvl) {
  const tpl = bossTemplates[(sLvl - 1) % bossTemplates.length];
  const tier = Math.floor((sLvl - 1) / bossTemplates.length);
  const maxHp = Math.round(28 + sLvl * 14 + tier * 25);
  return {
    name: `${tpl.title} #${sLvl}`,
    x: w * 0.72,
    y: h * 0.5,
    vx: 1.3 + Math.min(2.2, sLvl * 0.09),
    vy: (1.7 + Math.min(3.2, sLvl * 0.12)) * (sLvl % 2 === 0 ? -1 : 1),
    radius: Math.min(44, 32 + Math.floor(sLvl * 0.4)),
    hp: maxHp,
    maxHp,
    shootCooldown: Math.max(16, 46 - sLvl * 1.4),
    shotSpeed: 4.3 + Math.min(3.5, sLvl * 0.16),
    palette: {
      body: tpl.body,
      shade: tpl.shade,
      visor: tpl.visor,
      accent: tpl.accent,
      stripe: tpl.stripe
    },
    pattern: tpl.pattern,
    angleOffset: 0
  };
}

function buildThemeWorld(w, h, lvl) {
  const rand = seededRandom(lvl * 104729 + 313 + (state.mode === "secret" ? 99991 : 0));
  const diff = getDifficulty(state.mode === "secret" ? lvl * 2 : lvl);
  state.theme = state.mode === "secret"
    ? themes[(lvl + 1) % themes.length]
    : themes[(lvl - 1) % themes.length];

  startPad.x = Math.max(64, Math.min(104, w * 0.11));
  startPad.y = h * 0.5;
  exitPad.x = Math.min(w - 72, Math.max(w - 118, w * 0.89));
  exitPad.y = (0.28 + rand() * 0.44) * h;
  player.x = startPad.x;
  player.y = startPad.y;

  obstacles.length = 0;
  fallingTiles.length = 0;
  camels.length = 0;
  cars.length = 0;
  zooAnimals.length = 0;

  const minX = startPad.x + 100;
  const maxX = exitPad.x - 110;
  const storeLabels = ["אופנה", "ספורט", "טכנולוגיה"];
  const foodLabels = ["פיצה", "המבורגר", "קפה"];
  const obsLimit = state.mode === "secret" ? Math.min(5, 2 + Math.floor(lvl / 5)) : diff.obsCount;

  for (let i = 0; i < obsLimit; i++) {
    const bw = state.theme === "mall" ? 72 + Math.floor(rand() * 38) : 52 + Math.floor(rand() * 40);
    const bh = state.theme === "mall" ? 48 + Math.floor(rand() * 26) : 44 + Math.floor(rand() * 38);
    const bx = minX + ((i + 0.25) / Math.max(1, obsLimit)) * Math.max(40, maxX - minX - bw);
    const by = 52 + rand() * Math.max(36, h - 98 - bh);
    const isFood = i % 2 === 1;
    const kind =
      state.theme === "zoo" ? (i % 2 === 0 ? "cage" : "habitat") :
      state.theme === "mall" ? (isFood ? "restaurant" : "store") :
      state.theme === "antarctica" ? "icewall" :
      state.theme === "desert" ? "tent" : "building";

    const box = {
      x: bx, y: by, w: bw, h: bh,
      height3d: 18 + Math.floor(rand() * 11),
      kind,
      seed: Math.floor(rand() * 999),
      label: state.theme === "mall"
        ? (isFood ? foodLabels[i % foodLabels.length] : storeLabels[i % storeLabels.length])
        : ""
    };

    if (!circleHitsBox(startPad.x, startPad.y, startPad.radius + 28, box) && !circleHitsBox(exitPad.x, exitPad.y, exitPad.radius + 28, box)) {
      obstacles.push(box);
      if (state.theme === "zoo") {
        zooAnimals.push({
          box,
          species: i % 3 === 0 ? "lion" : i % 3 === 1 ? "zebra" : "elephant",
          offsetX: 0, offsetY: 0,
          phase: rand() * 6.28,
          dir: rand() > 0.5 ? 1 : -1
        });
      }
    }
  }

  if (state.theme === "street") {
    const carColors = ["#ef4444", "#3b82f6", "#f59e0b", "#10b981"];
    const carCount = Math.min(4, 2 + Math.floor(lvl / 4));
    for (let c = 0; c < carCount; c++) {
      const dir = c % 2 === 0 ? 1 : -1;
      const laneY = dir > 0 ? h * 0.32 + c * 15 : h * 0.68 - c * 15;
      cars.push({
        x: minX + 30 + rand() * Math.max(40, maxX - minX - 60),
        y: Math.min(h - 42, Math.max(52, laneY)),
        w: 44, h: 22, radius: 15,
        vx: dir * (diff.carSpeed + rand() * 0.8),
        color: carColors[c % carColors.length]
      });
    }
  }

  if (state.theme === "antarctica") {
    const tileCount = Math.min(6, 2 + Math.floor(lvl * 0.5));
    for (let t = 0; t < tileCount; t++) {
      const tx = minX + 20 + rand() * Math.max(30, maxX - minX - 86);
      const ty = 54 + rand() * Math.max(30, h - 144);
      if (Math.hypot(tx + 23 - startPad.x, ty + 23 - startPad.y) >= 72 && Math.hypot(tx + 23 - exitPad.x, ty + 23 - exitPad.y) >= 72) {
        fallingTiles.push({ x: tx, y: ty, w: 46, h: 46, state: "solid", timer: 0 });
      }
    }
  }

  if (state.theme === "desert") {
    const camelCount = Math.min(5, 2 + Math.floor(lvl * 0.4));
    for (let c = 0; c < camelCount; c++) {
      camels.push({
        x: minX + 40 + rand() * Math.max(40, maxX - minX - 80),
        y: 62 + rand() * Math.max(40, h - 124),
        radius: 18,
        vx: (rand() > 0.5 ? 1 : -1) * (diff.camelSpeed + rand() * 0.6),
        vy: (rand() > 0.5 ? 1 : -1) * (0.9 + rand() * 0.6),
        hp: 2 + Math.floor(lvl / 8),
        step: rand() * 6
      });
    }
  }
}

function spawnBotsForLevel(w, h, lvl) {
  enemies.length = 0;
  enemyProjectiles.length = 0;
  state.boss = null;

  if (state.mode === "secret") {
    state.boss = createSecretBoss(w, h, lvl);
    return;
  }

  const diff = getDifficulty(lvl);
  const types = ["aimed", "burst", "rapid"];
  for (let i = 0; i < diff.botCount; i++) {
    const botType = types[(lvl + i) % types.length];
    const bx = Math.min(w - 135, Math.max(w * 0.36, w * 0.36 + ((i + 1) / (diff.botCount + 1)) * (w * 0.46)));
    const by = 56 + ((i * 73 + lvl * 29) % Math.max(60, h - 108));
    const baseSpeed = botType === "rapid" ? 1.85 : 1.05;
    const enemy = {
      type: botType, x: bx, y: by,
      radius: botType === "rapid" ? 14 : 16,
      speed: baseSpeed + diff.botSpeedBoost,
      hp: (botType === "burst" ? 2 : 1) + diff.botHpBoost,
      shootCooldown: Math.max(28, Math.round((55 + ((i * 19) % 45)) * diff.cooldownFactor)),
      phase: i * 1.1
    };
    resolveBoxCollisions(enemy);
    enemies.push(enemy);
  }
}

function configureLevel(lvl, modeOverride) {
  if (modeOverride) state.mode = modeOverride;
  if (state.mode === "secret") {
    state.secretLevel = Math.max(1, Math.min(state.maxSecretLevel, lvl));
    state.maxBattery = 120 + (state.secretLevel - 1) * 12;
  } else {
    state.level = Math.max(1, Math.min(state.maxLevel, lvl));
    state.maxBattery = 100 + (state.level - 1) * 10;
  }
  const activeLvl = state.mode === "secret" ? state.secretLevel : state.level;
  state.battery = state.maxBattery;
  state.deathAnim = null;
  state.fireCooldown = 0;
  state.paused = false;
  projectiles.length = 0;
  enemyProjectiles.length = 0;
  particles.length = 0;
  if (el.canvas) {
    buildThemeWorld(el.canvas.width, el.canvas.height, activeLvl);
    spawnBotsForLevel(el.canvas.width, el.canvas.height, activeLvl);
  }
  updateHud();
  saveProgress();
}

function startGameFromHome(mode = "normal") {
  state.screen = "playing";
  state.mode = mode;
  state.shopModalOpen = false;
  state.pointerDown = false;
  state.paused = false;
  if (el.shopPanel) {
    el.shopPanel.classList.add("hidden");
    el.shopPanel.style.display = "none";
  }
  if (mode === "secret") {
    configureLevel(state.secretLevel || 1, "secret");
  } else {
    configureLevel(state.level || 1, "normal");
  }
}

function openShopWithTab(tab) {
  state.shopTab = tab || "all";
  state.shopModalOpen = true;
  state.pointerDown = false;
  renderShop();
  if (el.shopPanel) {
    el.shopPanel.classList.remove("hidden");
    el.shopPanel.style.display = "block";
  }
}

function closeShopModal() {
  state.shopModalOpen = false;
  if (el.shopPanel) {
    el.shopPanel.classList.add("hidden");
    el.shopPanel.style.display = "none";
  }
}

function triggerLossAndResetLevel() {
  if (state.deathAnim || state.screen !== "playing") return;
  const palette = skins[state.skin] || skins.cyber;
  spawnBurst(player.x, player.y, palette.body, 28);
  spawnBurst(player.x, player.y, "#f43f5e", 22);
  const failedLvl = state.mode === "secret" ? state.secretLevel : state.level;
  state.deathAnim = { x: player.x, y: player.y, timer: 95, maxTimer: 95, failedLevel };
  updateHud();
}

function applyDamage(amount) {
  if (state.deathAnim || state.screen !== "playing" || state.paused) return;
  state.battery = Math.max(0, state.battery - amount);
  updateHud();
  if (state.battery <= 0) triggerLossAndResetLevel();
}

function resizeCanvas() {
  if (!el.canvas || !ctx) return;
  const rect = el.canvas.getBoundingClientRect();
  const width = Math.max(320, Math.floor(rect.width || el.canvas.width || 800));
  const height = Math.max(240, Math.floor(rect.height || el.canvas.height || 450));
  if (el.canvas.width !== width || el.canvas.height !== height) {
    el.canvas.width = width;
    el.canvas.height = height;
    startPad.x = Math.max(64, Math.min(104, width * 0.11));
    startPad.y = height * 0.5;
    exitPad.x = Math.min(width - 72, Math.max(width - 118, width * 0.89));
    exitPad.y = Math.min(height - 48, Math.max(48, exitPad.y));
    player.x = Math.min(width - player.radius - 12, Math.max(player.radius + 12, player.x));
    player.y = Math.min(height - player.radius - 12, Math.max(player.radius + 12, player.y));
  }
}

function advanceLevel() {
  if (state.deathAnim) return;
  if (state.mode === "secret") {
    state.coins += 45;
    state.score += 250;
    if (state.secretLevel >= state.maxSecretLevel) {
      state.secretLevel = 1;
      state.screen = "home";
      updateHud();
      saveProgress();
      return;
    }
    configureLevel(state.secretLevel + 1, "secret");
    return;
  }
  if (state.level >= state.maxLevel) return;
  state.coins += 20;
  state.score += 50;
  configureLevel(state.level + 1, "normal");
}

function updateHud() {
  const shownLvl = state.mode === "secret" ? `סודי ${state.secretLevel}/${state.maxSecretLevel}` : `${state.level}`;
  if (el.battery) el.battery.textContent = `${Math.max(0, Math.round(state.battery))}/${state.maxBattery}`;
  if (el.level) el.level.textContent = shownLvl;
  if (el.coins) el.coins.textContent = `${state.coins}`;
}

function fireEnemyShot(fromX, fromY, angle, speed = 4.0, color = "#fb7185") {
  enemyProjectiles.push({ x: fromX + Math.cos(angle) * 18, y: fromY + Math.sin(angle) * 18, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, color, life: 150 });
}

function spawnBurst(x, y, color, count = 12) {
  for (let i = 0; i < count; i++) {
    const angle = (Math.PI * 2 * i) / count + Math.random() * 0.4;
    const speed = 1.5 + Math.random() * 3.8;
    particles.push({ x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, life: 22 + Math.random() * 14, maxLife: 36, color });
  }
}

function shoot() {
  if (!el.canvas || state.screen !== "playing" || state.paused || state.shopModalOpen || state.deathAnim) return;
  if (state.fireCooldown > 0) return;
  if (state.battery <= 0) { triggerLossAndResetLevel(); return; }

  const wp = weapons[state.weapon] || weapons.pistol;
  state.fireCooldown = wp.cooldown;
  state.battery = Math.max(0, state.battery - wp.drain);
  state.coins += state.coinGainPerShot;
  state.score += state.scorePerShot;

  for (let i = 0; i < wp.pellets; i++) {
    const offset = wp.pellets === 1
      ? (Math.random() - 0.5) * wp.spread
      : (i - (wp.pellets - 1) * 0.5) * (wp.spread / Math.max(1, wp.pellets - 1)) + (Math.random() - 0.5) * 0.04;
    const angle = player.aimAngle + offset;
    projectiles.push({
      x: player.x + Math.cos(angle) * (player.radius + 8),
      y: player.y + Math.sin(angle) * (player.radius + 8),
      vx: Math.cos(angle) * wp.speed,
      vy: Math.sin(angle) * wp.speed,
      dmg: wp.damage,
      color: wp.color,
      life: 75
    });
  }

  spawnBurst(player.x + Math.cos(player.aimAngle) * (player.radius + 6), player.y + Math.sin(player.aimAngle) * (player.radius + 6), wp.color, 6);
  updateHud();
  saveProgress();
  if (state.battery <= 0) triggerLossAndResetLevel();
}

function updateBossAi(w, h) {
  const b = state.boss;
  if (!b) return;

  b.x += b.vx;
  b.y += b.vy;
  if (b.x < w * 0.42) { b.x = w * 0.42; b.vx = Math.abs(b.vx); }
  if (b.x > w - b.radius - 26) { b.x = w - b.radius - 26; b.vx = -Math.abs(b.vx); }
  if (b.y < b.radius + 46) { b.y = b.radius + 46; b.vy = Math.abs(b.vy); }
  if (b.y > h - b.radius - 36) { b.y = h - b.radius - 36; b.vy = -Math.abs(b.vy); }
  resolveBoxCollisions(b);

  b.angleOffset += 0.25;
  if (--b.shootCooldown <= 0) {
    const aim = Math.atan2(player.y - b.y, player.x - b.x);
    if (b.pattern === "twin") {
      fireEnemyShot(b.x, b.y, aim - 0.16, b.shotSpeed, b.palette.accent);
      fireEnemyShot(b.x, b.y, aim + 0.16, b.shotSpeed, b.palette.accent);
      b.shootCooldown = Math.max(18, 42 - state.secretLevel);
    } else if (b.pattern === "spread") {
      for (let k = -2; k <= 2; k++) {
        fireEnemyShot(b.x, b.y, aim + k * 0.18, b.shotSpeed * 0.95, b.palette.accent);
      }
      b.shootCooldown = Math.max(22, 48 - state.secretLevel);
    } else if (b.pattern === "spiral") {
      for (let k = 0; k < 4; k++) {
        fireEnemyShot(b.x, b.y, b.angleOffset + (k * Math.PI) / 2, b.shotSpeed * 0.9, b.palette.accent);
      }
      b.shootCooldown = Math.max(15, 34 - state.secretLevel);
    } else if (b.pattern === "rapid") {
      fireEnemyShot(b.x, b.y, aim, b.shotSpeed * 1.15, "#f43f5e");
      b.shootCooldown = Math.max(12, 26 - Math.floor(state.secretLevel * 0.6));
    } else {
      fireEnemyShot(b.x, b.y, aim - 0.2, b.shotSpeed, b.palette.accent);
      fireEnemyShot(b.x, b.y, aim, b.shotSpeed * 1.05, "#fb7185");
      fireEnemyShot(b.x, b.y, aim + 0.2, b.shotSpeed, b.palette.accent);
      b.shootCooldown = Math.max(18, 44 - state.secretLevel);
    }
  }

  if (Math.hypot(b.x - player.x, b.y - player.y) < b.radius + player.radius) {
    const away = Math.atan2(player.y - b.y, player.x - b.x);
    player.x = Math.min(w - player.radius - 12, Math.max(player.radius + 12, player.x + Math.cos(away) * 28));
    player.y = Math.min(h - player.radius - 12, Math.max(player.radius + 12, player.y + Math.sin(away) * 28));
    applyDamage(10);
  }
}

function updateSimulation() {
  if (!el.canvas) return;
  resizeCanvas();
  state.tick += 1;
  const w = el.canvas.width, h = el.canvas.height;
  if (state.fireCooldown > 0) state.fireCooldown -= 1;

  for (let i = particles.length - 1; i >= 0; i--) {
    const pt = particles[i];
    pt.x += pt.vx; pt.y += pt.vy; pt.vx *= 0.96; pt.vy *= 0.96;
    if (--pt.life <= 0) particles.splice(i, 1);
  }

  if (state.screen !== "playing" || state.paused || state.shopModalOpen) return;

  if (state.deathAnim) {
    state.deathAnim.timer -= 1;
    if (state.deathAnim.timer <= 0) configureLevel(state.deathAnim.failedLevel, state.mode);
    return;
  }

  if (state.pointerDown) shoot();

  for (const an of zooAnimals) {
    an.phase += 0.04;
    an.offsetX = Math.sin(an.phase) * Math.max(4, an.box.w * 0.22);
    an.dir = Math.cos(an.phase) >= 0 ? 1 : -1;
  }

  let moveX = 0, moveY = 0;
  if (keys["ArrowLeft"] || keys["KeyA"]) moveX -= 1;
  if (keys["ArrowRight"] || keys["KeyD"]) moveX += 1;
  if (keys["ArrowUp"] || keys["KeyW"]) moveY -= 1;
  if (keys["ArrowDown"] || keys["KeyS"]) moveY += 1;

  const mag = Math.hypot(moveX, moveY);
  if (mag > 1) { moveX /= mag; moveY /= mag; }

  const moving = mag > 0.08;
  if (moving) player.walkPhase += 0.24;

  player.x = Math.min(Math.max(player.radius + 10, player.x + moveX * player.speed), w - player.radius - 10);
  player.y = Math.min(Math.max(player.radius + 10, player.y + moveY * player.speed), h - player.radius - 10);
  resolveBoxCollisions(player);

  for (const car of cars) {
    car.x += car.vx;
    if (car.x < 95) { car.x = 95; car.vx = Math.abs(car.vx); }
    if (car.x > w - 115) { car.x = w - 115; car.vx = -Math.abs(car.vx); }
    const box = { x: car.x - car.w * 0.5, y: car.y - car.h * 0.5, w: car.w, h: car.h };
    if (circleHitsBox(player.x, player.y, player.radius, box)) {
      player.y += (player.y < car.y ? -1 : 1) * 22;
      spawnBurst(player.x, player.y, car.color, 10);
      applyDamage(10);
      if (state.deathAnim) return;
    }
  }

  for (const tile of fallingTiles) {
    const onTile = player.x > tile.x && player.x < tile.x + tile.w && player.y > tile.y && player.y < tile.y + tile.h;
    if (tile.state === "solid" && onTile) { tile.state = "cracking"; tile.timer = 26; }
    else if (tile.state === "cracking" && --tile.timer <= 0) {
      tile.state = "fallen"; tile.timer = 150;
      spawnBurst(tile.x + tile.w * 0.5, tile.y + tile.h * 0.5, "#bae6fd", 14);
      if (onTile) { player.x = startPad.x; player.y = startPad.y; applyDamage(10); if (state.deathAnim) return; }
    } else if (tile.state === "fallen" && --tile.timer <= 0) tile.state = "solid";
  }

  for (let c = camels.length - 1; c >= 0; c--) {
    const cam = camels[c];
    cam.x += cam.vx; cam.y += cam.vy; cam.step += 0.16;
    if (cam.x < 90 || cam.x > w - 110) cam.vx *= -1;
    if (cam.y < 42 || cam.y > h - 42) cam.vy *= -1;
    resolveBoxCollisions(cam);
    if (Math.hypot(cam.x - player.x, cam.y - player.y) < cam.radius + player.radius) {
      spawnBurst(cam.x, cam.y, "#f59e0b", 10);
      const away = Math.atan2(player.y - cam.y, player.x - cam.x);
      player.x += Math.cos(away) * 24; player.y += Math.sin(away) * 24;
      applyDamage(10);
      if (state.deathAnim) return;
    }
  }

  if (state.mode === "normal" && !state.boss && Math.hypot(player.x - exitPad.x, player.y - exitPad.y) <= exitPad.radius + player.radius * 0.5) {
    advanceLevel(); return;
  }

  const diff = getDifficulty(state.level);
  if (state.boss) {
    updateBossAi(w, h);
    if (state.deathAnim) return;
  } else {
    for (let i = enemies.length - 1; i >= 0; i--) {
      const e = enemies[i];
      const ang = Math.atan2(player.y - e.y, player.x - e.x);
      e.x += Math.cos(ang) * e.speed; e.y += Math.sin(ang) * e.speed; e.phase += 0.18;
      resolveBoxCollisions(e);
      if (--e.shootCooldown <= 0) {
        const shotSpd = 4.0 + diff.botSpeedBoost * 0.45;
        if (e.type === "burst") {
          fireEnemyShot(e.x, e.y, ang - 0.14, shotSpd, "#f59e0b");
          fireEnemyShot(e.x, e.y, ang + 0.14, shotSpd, "#f59e0b");
          e.shootCooldown = Math.max(42, Math.round(92 * diff.cooldownFactor));
        } else if (e.type === "rapid") {
          fireEnemyShot(e.x, e.y, ang, shotSpd + 0.7, "#f43f5e");
          e.shootCooldown = Math.max(26, Math.round(54 * diff.cooldownFactor));
        } else {
          fireEnemyShot(e.x, e.y, ang, shotSpd, "#fb7185");
          e.shootCooldown = Math.max(36, Math.round(76 * diff.cooldownFactor));
        }
      }
      if (Math.hypot(e.x - player.x, e.y - player.y) < e.radius + player.radius) {
        spawnBurst(e.x, e.y, "#fb7185", 10);
        enemies.splice(i, 1);
        applyDamage(10);
        if (state.deathAnim) return;
      }
    }
  }

  for (let i = projectiles.length - 1; i >= 0; i--) {
    const p = projectiles[i];
    p.x += p.vx; p.y += p.vy; p.life -= 1;
    let hit = obstacles.some((b) => circleHitsBox(p.x, p.y, 4, b));
    if (hit) spawnBurst(p.x, p.y, "#cbd5e1", 5);
    if (!hit) {
      for (let c = camels.length - 1; c >= 0; c--) {
        if (Math.hypot(p.x - camels[c].x, p.y - camels[c].y) < camels[c].radius + 6) {
          camels[c].hp -= p.dmg;
          if (camels[c].hp <= 0) { state.coins += 10; spawnBurst(camels[c].x, camels[c].y, "#f59e0b", 14); camels.splice(c, 1); updateHud(); saveProgress(); }
          else spawnBurst(p.x, p.y, "#fbbf24", 8);
          hit = true; break;
        }
      }
    }
    if (!hit && state.boss && Math.hypot(p.x - state.boss.x, p.y - state.boss.y) < state.boss.radius + 6) {
      hit = true;
      state.boss.hp -= p.dmg;
      if (state.boss.hp <= 0) {
        spawnBurst(state.boss.x, state.boss.y, "#fbbf24", 36);
        state.boss = null;
        advanceLevel();
        return;
      } else spawnBurst(p.x, p.y, "#fbbf24", 10);
    }
    if (!hit && !state.boss) {
      for (let j = enemies.length - 1; j >= 0; j--) {
        if (Math.hypot(p.x - enemies[j].x, p.y - enemies[j].y) < enemies[j].radius + 7) {
          enemies[j].hp -= p.dmg;
          if (enemies[j].hp <= 0) { state.coins += 8; spawnBurst(enemies[j].x, enemies[j].y, "#fbbf24", 15); enemies.splice(j, 1); updateHud(); saveProgress(); }
          else spawnBurst(p.x, p.y, p.color, 9);
          hit = true; break;
        }
      }
    }
    if (hit || p.life <= 0 || p.x < -20 || p.x > w + 20 || p.y < -20 || p.y > h + 20) projectiles.splice(i, 1);
  }

  for (let i = enemyProjectiles.length - 1; i >= 0; i--) {
    const ep = enemyProjectiles[i];
    ep.x += ep.vx; ep.y += ep.vy; ep.life -= 1;
    let blocked = obstacles.some((b) => circleHitsBox(ep.x, ep.y, 4, b));
    if (blocked) spawnBurst(ep.x, ep.y, "#94a3b8", 4);
    if (!blocked && Math.hypot(ep.x - player.x, ep.y - player.y) < player.radius + 4) {
      spawnBurst(ep.x, ep.y, "#f43f5e", 12);
      blocked = true;
      applyDamage(10);
      if (state.deathAnim) { enemyProjectiles.splice(i, 1); return; }
    }
    if (blocked || ep.life <= 0 || ep.x < -20 || ep.x > w + 20 || ep.y < -20 || ep.y > h + 20) enemyProjectiles.splice(i, 1);
  }
}

function drawArenaGround(w, h) {
  if (!ctx) return;
  ctx.save();
  if (state.theme === "street") {
    const roadGrad = ctx.createLinearGradient(0, 0, 0, h);
    roadGrad.addColorStop(0, "#1e293b"); roadGrad.addColorStop(0.5, "#273344"); roadGrad.addColorStop(1, "#182232");
    ctx.fillStyle = roadGrad; ctx.fillRect(0, 0, w, h);

    ctx.fillStyle = "#475569"; ctx.fillRect(0, 0, w, 22); ctx.fillRect(0, h - 22, w, 22);
    ctx.fillStyle = "#94a3b8"; ctx.fillRect(0, 20, w, 3); ctx.fillRect(0, h - 23, w, 3);

    ctx.fillStyle = "rgba(248, 250, 252, 0.25)";
    for (let y = 30; y < h - 32; y += 14) {
      ctx.fillRect(108, y, 18, 6);
      ctx.fillRect(w - 126, y, 18, 6);
    }
    ctx.strokeStyle = "#facc15"; ctx.lineWidth = 3; ctx.setLineDash([24, 16]);
    ctx.beginPath(); ctx.moveTo(0, h * 0.5); ctx.lineTo(w, h * 0.5); ctx.stroke();
  } else if (state.theme === "zoo") {
    const grassGrad = ctx.createLinearGradient(0, 0, 0, h);
    grassGrad.addColorStop(0, "#15803d"); grassGrad.addColorStop(0.5, "#166534"); grassGrad.addColorStop(1, "#14532d");
    ctx.fillStyle = grassGrad; ctx.fillRect(0, 0, w, h);

    ctx.fillStyle = "rgba(134, 239, 172, 0.14)";
    ctx.beginPath(); ctx.ellipse(w * 0.28, h * 0.24, 85, 36, -0.1, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(w * 0.72, h * 0.76, 95, 38, 0.12, 0, Math.PI * 2); ctx.fill();

    ctx.strokeStyle = "#b45309"; ctx.lineWidth = 22; ctx.lineCap = "round";
    ctx.beginPath(); ctx.moveTo(15, h * 0.5); ctx.quadraticCurveTo(w * 0.5, h * 0.35, w - 15, h * 0.52); ctx.stroke();
    ctx.strokeStyle = "#eab308"; ctx.lineWidth = 14;
    ctx.beginPath(); ctx.moveTo(15, h * 0.5); ctx.quadraticCurveTo(w * 0.5, h * 0.35, w - 15, h * 0.52); ctx.stroke();

    const bushCoords = [[w * 0.2, 16], [w * 0.5, 16], [w * 0.8, 16], [w * 0.25, h - 16], [w * 0.75, h - 16]];
    for (const [bx, by] of bushCoords) {
      ctx.fillStyle = "#064e3b"; ctx.beginPath(); ctx.arc(bx, by, 13, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#22c55e"; ctx.beginPath(); ctx.arc(bx - 2, by - 2, 9, 0, Math.PI * 2); ctx.fill();
    }
  } else if (state.theme === "mall") {
    const mallGrad = ctx.createLinearGradient(0, 0, w, h);
    mallGrad.addColorStop(0, "#1e1b4b"); mallGrad.addColorStop(0.5, "#2e1065"); mallGrad.addColorStop(1, "#172554");
    ctx.fillStyle = mallGrad; ctx.fillRect(0, 0, w, h);

    const floorGrad = ctx.createLinearGradient(0, 24, 0, h - 24);
    floorGrad.addColorStop(0, "rgba(226, 232, 240, 0.12)");
    floorGrad.addColorStop(0.5, "rgba(248, 250, 252, 0.06)");
    floorGrad.addColorStop(1, "rgba(148, 163, 184, 0.12)");
    ctx.fillStyle = floorGrad; ctx.fillRect(14, 24, w - 28, h - 48);

    ctx.strokeStyle = "rgba(226, 232, 240, 0.18)"; ctx.lineWidth = 1;
    for (let x = 24; x < w - 20; x += 44) { ctx.beginPath(); ctx.moveTo(x, 24); ctx.lineTo(x, h - 24); ctx.stroke(); }
    for (let y = 24; y < h - 20; y += 44) { ctx.beginPath(); ctx.moveTo(14, y); ctx.lineTo(w - 14, y); ctx.stroke(); }
  } else if (state.theme === "antarctica") {
    const iceBg = ctx.createLinearGradient(0, 0, 0, h);
    iceBg.addColorStop(0, "#7dd3fc"); iceBg.addColorStop(0.5, "#0284c7"); iceBg.addColorStop(1, "#0c4a6e");
    ctx.fillStyle = iceBg; ctx.fillRect(0, 0, w, h);

    ctx.fillStyle = "rgba(240, 249, 255, 0.18)";
    ctx.beginPath(); ctx.ellipse(w * 0.35, h * 0.32, 110, 42, -0.15, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(w * 0.68, h * 0.68, 120, 45, 0.15, 0, Math.PI * 2); ctx.fill();

    ctx.strokeStyle = "rgba(255, 255, 255, 0.35)"; ctx.lineWidth = 1.6;
    for (let x = 40; x < w; x += 90) {
      ctx.beginPath(); ctx.moveTo(x, 12); ctx.lineTo(x + 25, h * 0.48); ctx.lineTo(x + 8, h - 12); ctx.stroke();
    }
  } else if (state.theme === "desert") {
    const sandGrad = ctx.createLinearGradient(0, 0, 0, h);
    sandGrad.addColorStop(0, "#f59e0b"); sandGrad.addColorStop(0.5, "#d97706"); sandGrad.addColorStop(1, "#92400e");
    ctx.fillStyle = sandGrad; ctx.fillRect(0, 0, w, h);

    ctx.fillStyle = "rgba(254, 243, 199, 0.16)";
    ctx.beginPath(); ctx.ellipse(w * 0.3, h * 0.25, 130, 38, -0.08, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "rgba(120, 53, 15, 0.22)";
    ctx.beginPath(); ctx.ellipse(w * 0.65, h * 0.78, 145, 42, 0.08, 0, Math.PI * 2); ctx.fill();

    ctx.strokeStyle = "rgba(254, 249, 195, 0.26)"; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(0, h * 0.32); ctx.quadraticCurveTo(w * 0.5, h * 0.2, w, h * 0.34); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, h * 0.7); ctx.quadraticCurveTo(w * 0.5, h * 0.84, w, h * 0.68); ctx.stroke();
  }
  ctx.restore();
}

function drawZooEnclosure(box) {
  if (!ctx) return;
  const h3 = box.height3d;
  ctx.save();
  ctx.fillStyle = "rgba(2, 6, 23, 0.48)";
  ctx.beginPath(); ctx.roundRect(box.x + 5, box.y + h3 + 4, box.w, box.h, 8); ctx.fill();
  ctx.fillStyle = box.kind === "habitat" ? "#ca8a04" : "#15803d";
  ctx.beginPath(); ctx.roundRect(box.x, box.y, box.w, box.h, 8); ctx.fill();
  ctx.fillStyle = "#451a03"; ctx.fillRect(box.x, box.y + box.h - 3, box.w, 6);
  ctx.strokeStyle = "#f8fafc"; ctx.lineWidth = 2;
  ctx.strokeRect(box.x + 2, box.y + 2, box.w - 4, box.h - 4);
  for (let gx = box.x + 10; gx < box.x + box.w - 6; gx += 10) {
    ctx.beginPath(); ctx.moveTo(gx, box.y + 2); ctx.lineTo(gx, box.y + box.h - 2); ctx.stroke();
  }
  ctx.restore();
}

function drawZooAnimalReal(an) {
  if (!ctx) return;
  const ax = an.box.x + an.box.w * 0.5 + an.offsetX;
  const ay = an.box.y + an.box.h * 0.58 + an.offsetY * 0.2;
  const d = an.dir, leg = Math.sin(an.phase * 2) * 3;
  ctx.save(); ctx.translate(ax, ay);
  ctx.fillStyle = "rgba(2, 6, 23, 0.38)";
  ctx.beginPath(); ctx.ellipse(0, 7, 11, 4, 0, 0, Math.PI * 2); ctx.fill();

  if (an.species === "lion") {
    ctx.strokeStyle = "#92400e"; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.moveTo(-5, 2); ctx.lineTo(-5 + leg, 7); ctx.moveTo(5, 2); ctx.lineTo(5 - leg, 7); ctx.stroke();
    ctx.fillStyle = "#d97706"; ctx.beginPath(); ctx.ellipse(-d * 1, 0, 9.5, 5.5, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#78350f"; ctx.beginPath(); ctx.arc(d * 7, -2, 7.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#f59e0b"; ctx.beginPath(); ctx.arc(d * 7, -2, 5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#0f172a"; ctx.beginPath(); ctx.arc(d * 9, -3, 1.4, 0, Math.PI * 2); ctx.fill();
  } else if (an.species === "zebra") {
    ctx.strokeStyle = "#0f172a"; ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.moveTo(-5, 2); ctx.lineTo(-5 - leg, 7); ctx.moveTo(5, 2); ctx.lineTo(5 + leg, 7); ctx.stroke();
    ctx.fillStyle = "#f8fafc"; ctx.strokeStyle = "#0f172a"; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.ellipse(0, 0, 9.5, 5.5, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-3, -5); ctx.lineTo(-3, 5); ctx.moveTo(1, -5); ctx.lineTo(1, 5); ctx.stroke();
    ctx.fillStyle = "#f8fafc"; ctx.beginPath(); ctx.ellipse(d * 8, -4, 5, 3.8, d * 0.3, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  } else {
    ctx.strokeStyle = "#475569"; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(-5, 2); ctx.lineTo(-5 + leg, 7); ctx.moveTo(5, 2); ctx.lineTo(5 - leg, 7); ctx.stroke();
    ctx.fillStyle = "#94a3b8"; ctx.strokeStyle = "#334155"; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.ellipse(-d * 1, 0, 10.5, 7, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = "#94a3b8"; ctx.beginPath(); ctx.arc(d * 7.5, -2, 5.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(d * 11.5, -2); ctx.quadraticCurveTo(d * 15, 2, d * 13, 6.5); ctx.stroke();
  }
  ctx.restore();
}

function drawMallUnit(box) {
  if (!ctx) return;
  const h3 = box.height3d, isFood = box.kind === "restaurant";
  ctx.save();
  ctx.fillStyle = "rgba(2, 6, 23, 0.52)";
  ctx.beginPath(); ctx.roundRect(box.x + 5, box.y + h3 + 5, box.w, box.h, 6); ctx.fill();
  ctx.fillStyle = isFood ? "#7c2d12" : "#1e1b4b"; ctx.fillRect(box.x, box.y + box.h, box.w, h3);
  ctx.fillStyle = isFood ? "#fef3c7" : "#e0e7ff"; ctx.strokeStyle = isFood ? "#f59e0b" : "#a5b4fc"; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.roundRect(box.x, box.y, box.w, box.h, 7); ctx.fill(); ctx.stroke();
  ctx.fillStyle = isFood ? "#ea580c" : "#6d28d9";
  ctx.beginPath(); ctx.roundRect(box.x + 4, box.y + 4, box.w - 8, 15, 4); ctx.fill();
  ctx.fillStyle = "#ffffff"; ctx.font = "bold 10px sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
  ctx.fillText(box.label || (isFood ? "אוכל" : "חנות"), box.x + box.w * 0.5, box.y + 11.5);

  const dispY = box.y + 23, dispH = Math.max(10, box.h - 28);
  if (isFood) {
    const t1 = box.x + box.w * 0.32, t2 = box.x + box.w * 0.68, ty = dispY + dispH * 0.55;
    ctx.fillStyle = "#ffffff"; ctx.strokeStyle = "#92400e"; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.arc(t1, ty, 6, 0, Math.PI * 2); ctx.arc(t2, ty, 6, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  } else {
    ctx.fillStyle = "#0f172a"; ctx.fillRect(box.x + 8, dispY, box.w - 16, dispH);
    const itemColors = ["#f43f5e", "#38bdf8", "#fbbf24", "#34d399"];
    for (let k = 0; k < 4; k++) {
      ctx.fillStyle = itemColors[k % itemColors.length];
      ctx.fillRect(box.x + 12 + k * ((box.w - 28) / 4), dispY + 3, 6, Math.max(5, dispH - 6));
    }
  }
  ctx.restore();
}

function drawCar(car) {
  if (!ctx) return;
  const dir = car.vx >= 0 ? 1 : -1;
  ctx.save(); ctx.translate(car.x, car.y);
  ctx.fillStyle = "rgba(2, 6, 23, 0.48)";
  ctx.beginPath(); ctx.roundRect(-car.w * 0.5 + 3, -car.h * 0.5 + 6, car.w, car.h, 6); ctx.fill();
  ctx.fillStyle = car.color; ctx.strokeStyle = "#f8fafc"; ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.roundRect(-car.w * 0.5, -car.h * 0.5 - 3, car.w, car.h, 6); ctx.fill(); ctx.stroke();
  ctx.fillStyle = "#0f172a";
  ctx.beginPath(); ctx.roundRect(-car.w * 0.22, -car.h * 0.34, car.w * 0.46, car.h * 0.68, 3); ctx.fill();
  ctx.fillStyle = "#fef08a";
  const headX = dir > 0 ? car.w * 0.5 - 2 : -car.w * 0.5 - 2;
  ctx.beginPath(); ctx.arc(headX, -5, 2.5, 0, Math.PI * 2); ctx.arc(headX, 5, 2.5, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

function drawTentReal(box) {
  if (!ctx) return;
  const cx = box.x + box.w * 0.5, cy = box.y + box.h * 0.5, topY = box.y + 4, botY = box.y + box.h;
  ctx.save();
  ctx.fillStyle = "rgba(2, 6, 23, 0.45)";
  ctx.beginPath(); ctx.ellipse(cx + 5, botY + 4, box.w * 0.54, 9, 0, 0, Math.PI * 2); ctx.fill();
  const leftGrad = ctx.createLinearGradient(box.x, topY, cx, botY);
  leftGrad.addColorStop(0, "#fbbf24"); leftGrad.addColorStop(1, "#b45309");
  ctx.fillStyle = leftGrad;
  ctx.beginPath(); ctx.moveTo(cx, topY); ctx.lineTo(box.x + 3, botY); ctx.lineTo(cx, botY - 4); ctx.closePath(); ctx.fill();
  const rightGrad = ctx.createLinearGradient(cx, topY, box.x + box.w, botY);
  rightGrad.addColorStop(0, "#f59e0b"); rightGrad.addColorStop(1, "#78350f");
  ctx.fillStyle = rightGrad;
  ctx.beginPath(); ctx.moveTo(cx, topY); ctx.lineTo(box.x + box.w - 3, botY); ctx.lineTo(cx, botY - 4); ctx.closePath(); ctx.fill();
  ctx.fillStyle = "#291204";
  ctx.beginPath(); ctx.moveTo(cx, cy + 2); ctx.lineTo(cx - 8, botY - 2); ctx.lineTo(cx + 8, botY - 2); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = "#fef3c7"; ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.moveTo(cx, topY); ctx.lineTo(cx, botY - 4); ctx.stroke();
  ctx.restore();
}

function drawIceBlockReal(box) {
  if (!ctx) return;
  const h3 = box.height3d;
  ctx.save();
  ctx.fillStyle = "rgba(2, 6, 23, 0.45)";
  ctx.beginPath(); ctx.roundRect(box.x + 6, box.y + h3 + 5, box.w, box.h, 8); ctx.fill();
  const sideGrad = ctx.createLinearGradient(box.x, box.y + box.h, box.x, box.y + box.h + h3);
  sideGrad.addColorStop(0, "#0284c7"); sideGrad.addColorStop(1, "#0c4a6e");
  ctx.fillStyle = sideGrad;
  ctx.beginPath(); ctx.roundRect(box.x, box.y + box.h - 4, box.w, h3 + 4, 6); ctx.fill();
  const iceGrad = ctx.createLinearGradient(box.x, box.y, box.x + box.w, box.y + box.h);
  iceGrad.addColorStop(0, "#e0f2fe"); iceGrad.addColorStop(0.5, "#7dd3fc"); iceGrad.addColorStop(1, "#38bdf8");
  ctx.fillStyle = iceGrad;
  ctx.beginPath(); ctx.roundRect(box.x, box.y, box.w, box.h, 9); ctx.fill();
  ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 1.8; ctx.stroke();
  ctx.strokeStyle = "rgba(255, 255, 255, 0.85)"; ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.moveTo(box.x + 8, box.y + 8); ctx.lineTo(box.x + box.w * 0.45, box.y + box.h * 0.48); ctx.lineTo(box.x + box.w * 0.35, box.y + box.h - 8); ctx.stroke();
  ctx.restore();
}

function drawObstacleIllustrated(box) {
  if (!ctx) return;
  if (box.kind === "cage" || box.kind === "habitat") { drawZooEnclosure(box); return; }
  if (box.kind === "store" || box.kind === "restaurant") { drawMallUnit(box); return; }
  if (box.kind === "tent") { drawTentReal(box); return; }
  if (box.kind === "icewall") { drawIceBlockReal(box); return; }

  const h3 = box.height3d;
  ctx.fillStyle = "rgba(2, 6, 23, 0.55)";
  ctx.beginPath(); ctx.roundRect(box.x + 6, box.y + h3 + 5, box.w, box.h, 6); ctx.fill();
  ctx.fillStyle = "#1e293b"; ctx.fillRect(box.x, box.y + box.h, box.w, h3);
  ctx.fillStyle = "#475569";
  ctx.beginPath(); ctx.roundRect(box.x, box.y, box.w, box.h, 5); ctx.fill();
  ctx.strokeStyle = "#cbd5e1"; ctx.lineWidth = 1.5; ctx.stroke();
  const cols = Math.max(2, Math.floor((box.w - 10) / 13)), rows = Math.max(2, Math.floor((box.h - 10) / 13));
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      ctx.fillStyle = ((box.seed + r * 7 + c * 13) % 3) === 0 ? "#fde68a" : "#0f172a";
      ctx.fillRect(box.x + 6 + c * 12, box.y + 6 + r * 12, 7, 7);
    }
  }
}

function drawCuteRobotToContext(targetCtx, x, y, radius, aimAngle, palette, bob = 0) {
  if (!targetCtx) return;
  const lift = 8 + bob;
  targetCtx.fillStyle = "rgba(2, 6, 23, 0.52)";
  targetCtx.beginPath(); targetCtx.ellipse(x, y + 7, radius * 0.9, radius * 0.5, 0, 0, Math.PI * 2); targetCtx.fill();

  targetCtx.save(); targetCtx.translate(x, y - lift);
  targetCtx.strokeStyle = palette.shade; targetCtx.lineWidth = 3;
  targetCtx.beginPath(); targetCtx.moveTo(0, -radius * 0.75); targetCtx.lineTo(0, -radius - 8); targetCtx.stroke();
  targetCtx.fillStyle = palette.accent; targetCtx.beginPath(); targetCtx.arc(0, -radius - 10, 4.5, 0, Math.PI * 2); targetCtx.fill();

  targetCtx.fillStyle = palette.shade;
  targetCtx.beginPath(); targetCtx.roundRect(-radius * 1.15, -4, radius * 2.3, 9, 4); targetCtx.fill();

  targetCtx.fillStyle = palette.body; targetCtx.strokeStyle = "#f8fafc"; targetCtx.lineWidth = 2;
  targetCtx.beginPath(); targetCtx.arc(0, 0, radius * 0.88, 0, Math.PI * 2); targetCtx.fill(); targetCtx.stroke();

  if (palette.stripe) {
    targetCtx.strokeStyle = palette.stripe; targetCtx.lineWidth = 2;
    targetCtx.beginPath(); targetCtx.moveTo(-radius * 0.45, radius * 0.42); targetCtx.lineTo(radius * 0.45, radius * 0.42); targetCtx.stroke();
  }

  const lookX = Math.cos(aimAngle) * 5, lookY = Math.sin(aimAngle) * 4;
  targetCtx.fillStyle = "#0f172a";
  targetCtx.beginPath(); targetCtx.roundRect(-radius * 0.58 + lookX * 0.4, -radius * 0.34 + lookY * 0.4, radius * 1.16, radius * 0.58, 6); targetCtx.fill();

  targetCtx.fillStyle = palette.visor;
  targetCtx.beginPath(); targetCtx.arc(-5 + lookX, -2 + lookY, 3.3, 0, Math.PI * 2); targetCtx.arc(5 + lookX, -2 + lookY, 3.3, 0, Math.PI * 2); targetCtx.fill();

  targetCtx.strokeStyle = "#f8fafc"; targetCtx.lineWidth = 4; targetCtx.lineCap = "round";
  targetCtx.beginPath(); targetCtx.moveTo(Math.cos(aimAngle) * (radius * 0.65), Math.sin(aimAngle) * (radius * 0.65)); targetCtx.lineTo(Math.cos(aimAngle) * (radius + 10), Math.sin(aimAngle) * (radius + 10)); targetCtx.stroke();
  targetCtx.restore();
}

function drawCuteRobot(x, y, radius, aimAngle, palette, bob = 0) {
  drawCuteRobotToContext(ctx, x, y, radius, aimAngle, palette, bob);
}

function drawCamelReal(cam) {
  if (!ctx) return;
  const dir = cam.vx >= 0 ? 1 : -1, leg1 = Math.sin(cam.step) * 4.5, leg2 = Math.cos(cam.step) * 4.5;
  ctx.save(); ctx.translate(cam.x, cam.y);
  ctx.fillStyle = "rgba(2, 6, 23, 0.45)";
  ctx.beginPath(); ctx.ellipse(0, 9, 16, 5, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = "#78350f"; ctx.lineWidth = 3; ctx.lineCap = "round";
  ctx.beginPath(); ctx.moveTo(-8, 2); ctx.lineTo(-9 + leg1, 9); ctx.moveTo(-3, 2); ctx.lineTo(-2 - leg1, 9); ctx.moveTo(4, 2); ctx.lineTo(4 + leg2, 9); ctx.moveTo(9, 2); ctx.lineTo(10 - leg2, 9); ctx.stroke();
  ctx.fillStyle = "#c26d1f"; ctx.strokeStyle = "#fef3c7"; ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.ellipse(0, -2, 12.5, 6.5, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.fillStyle = "#b45309"; ctx.beginPath(); ctx.arc(-dir * 2, -7, 6.5, Math.PI, 0); ctx.fill(); ctx.stroke();
  ctx.strokeStyle = "#c26d1f"; ctx.lineWidth = 6.5;
  ctx.beginPath(); ctx.moveTo(dir * 9, -2); ctx.lineTo(dir * 13, -12); ctx.stroke();
  ctx.fillStyle = "#d97706"; ctx.strokeStyle = "#fef3c7"; ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.ellipse(dir * 15, -13, 6.5, 4.2, dir * 0.25, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.restore();
}

function drawEntranceGate() {
  if (!ctx) return;
  const place = themeNamesHe[state.theme] || "רחוב עירוני";
  const signText = `כניסה • ${place}`;
  ctx.save();
  ctx.fillStyle = "rgba(56, 189, 248, 0.14)";
  ctx.strokeStyle = "#38bdf8";
  ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.arc(startPad.x, startPad.y, startPad.radius, 0, Math.PI * 2); ctx.fill(); ctx.stroke();

  ctx.font = "bold 11px sans-serif";
  const boxW = ctx.measureText(signText).width + 16;
  const boxH = 20;
  const sx = startPad.x - boxW * 0.5;
  const sy = startPad.y - startPad.radius - 26;
  ctx.fillStyle = "rgba(15, 23, 42, 0.85)";
  ctx.strokeStyle = "#93c5fd";
  ctx.lineWidth = 1.2;
  ctx.beginPath(); ctx.roundRect(sx, sy, boxW, boxH, 7); ctx.fill(); ctx.stroke();
  ctx.fillStyle = "#f8fafc"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
  ctx.fillText(signText, startPad.x, sy + boxH * 0.5 + 0.5);
  ctx.restore();
}

function drawPad(pad, fillColor, strokeColor, label) {
  if (!ctx) return;
  ctx.save();
  ctx.fillStyle = fillColor; ctx.strokeStyle = strokeColor; ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.arc(pad.x, pad.y, pad.radius, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.fillStyle = "#f8fafc"; ctx.font = "bold 11px sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
  ctx.fillText(label, pad.x, pad.y);
  ctx.restore();
}

function drawLevelLocationBadge(w) {
  if (!ctx) return;
  const wpName = (weapons[state.weapon] && weapons[state.weapon].name) || "פיסטול";
  const text = state.mode === "secret"
    ? `שלב סודי ${state.secretLevel}/${state.maxSecretLevel} • ${themeNamesHe[state.theme] || "רחוב עירוני"} • ${wpName}`
    : `שלב ${state.level} • ${themeNamesHe[state.theme] || "רחוב עירוני"} • ${wpName}`;
  ctx.save();
  ctx.font = "600 12px sans-serif";
  const boxW = ctx.measureText(text).width + 20, boxH = 22, x = (w - boxW) * 0.5, y = 10;
  ctx.fillStyle = "rgba(15, 23, 42, 0.65)"; ctx.strokeStyle = "rgba(255, 255, 255, 0.22)"; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.roundRect(x, y, boxW, boxH, 10); ctx.fill(); ctx.stroke();
  ctx.fillStyle = "#f8fafc"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
  ctx.fillText(text, w * 0.5, y + boxH * 0.5 + 0.5);
  ctx.restore();
}

function drawSidePauseButton(w, h) {
  if (!ctx) return;
  const bw = 38, bh = 38;
  const bx = w - bw - 12;
  const by = Math.max(44, h * 0.5 - bh * 0.5);
  pauseHudButtons = [{ id: "togglePause", x: bx, y: by, w: bw, h: bh }];

  ctx.save();
  ctx.fillStyle = state.paused ? "rgba(245, 158, 11, 0.9)" : "rgba(15, 23, 42, 0.78)";
  ctx.strokeStyle = state.paused ? "#fef08a" : "rgba(248, 250, 252, 0.45)";
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.roundRect(bx, by, bw, bh, 10); ctx.fill(); ctx.stroke();

  ctx.fillStyle = "#ffffff";
  if (state.paused) {
    ctx.beginPath();
    ctx.moveTo(bx + 14, by + 11);
    ctx.lineTo(bx + 28, by + 19);
    ctx.lineTo(bx + 14, by + 27);
    ctx.closePath();
    ctx.fill();
  } else {
    ctx.fillRect(bx + 12, by + 11, 4.5, 16);
    ctx.fillRect(bx + 21.5, by + 11, 4.5, 16);
  }
  ctx.restore();
}

function drawPauseModal(w, h) {
  if (!ctx || !state.paused || state.shopModalOpen) return;
  ctx.save();
  ctx.fillStyle = "rgba(2, 6, 23, 0.68)";
  ctx.fillRect(0, 0, w, h);

  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = "#ffffff";
  ctx.font = "900 30px sans-serif";
  ctx.fillText("המשחק מושהה", w * 0.5, h * 0.36);

  const btnW = Math.min(210, w * 0.62);
  const btnH = 38;
  const resumeBtn = { id: "resume", label: "המשך משחק", x: (w - btnW) * 0.5, y: h * 0.47, w: btnW, h: btnH, bg: "#0284c7", border: "#7dd3fc" };
  const homeBtn = { id: "toHome", label: "מסך בית", x: (w - btnW) * 0.5, y: h * 0.47 + 48, w: btnW, h: btnH, bg: "#334155", border: "#cbd5e1" };
  pauseHudButtons.push(resumeBtn, homeBtn);

  for (const b of [resumeBtn, homeBtn]) {
    ctx.fillStyle = b.bg;
    ctx.strokeStyle = b.border;
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.roundRect(b.x, b.y, b.w, b.h, 10); ctx.fill(); ctx.stroke();
    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 15px sans-serif";
    ctx.fillText(b.label, b.x + b.w * 0.5, b.y + b.h * 0.5 + 1);
  }
  ctx.restore();
}

function drawDeathOverlay(w, h) {
  if (!ctx || !state.deathAnim) return;
  const progress = 1 - Math.max(0, state.deathAnim.timer / state.deathAnim.maxTimer);
  ctx.save();
  ctx.strokeStyle = `rgba(244, 63, 94, ${Math.max(0, 1 - progress)})`; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.arc(state.deathAnim.x, state.deathAnim.y - 6, 14 + progress * 75, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = "rgba(15, 23, 42, 0.55)"; ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = "#fecdd3"; ctx.strokeStyle = "#e11d48"; ctx.lineWidth = 4;
  ctx.font = "bold 40px sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
  ctx.strokeText("הפסדת", w * 0.5, h * 0.45); ctx.fillText("הפסדת", w * 0.5, h * 0.45);
  ctx.fillStyle = "#f8fafc"; ctx.font = "600 16px sans-serif";
  const prefix = state.mode === "secret" ? "שלב סודי" : "שלב";
  ctx.fillText(`מאפס את ${prefix} ${state.deathAnim.failedLevel}...`, w * 0.5, h * 0.56);
  ctx.restore();
}

function drawOnCanvasShopModal(w, h) {
  if (!ctx || !state.shopModalOpen) return;
  shopOverlayHits = [];
  ctx.save();
  ctx.fillStyle = "rgba(2, 6, 23, 0.78)";
  ctx.fillRect(0, 0, w, h);

  const mw = Math.min(w - 28, 560);
  const mh = Math.min(h - 28, 360);
  const mx = (w - mw) * 0.5;
  const my = (h - mh) * 0.5;

  ctx.fillStyle = "#0f172a";
  ctx.strokeStyle = "#ef4444";
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.roundRect(mx, my, mw, mh, 14); ctx.fill(); ctx.stroke();

  const title = state.shopTab === "weapons" ? "חנות נשקים" : state.shopTab === "skins" ? "חנות סקינים" : "חנות";
  ctx.fillStyle = "#ffffff";
  ctx.font = "bold 18px sans-serif";
  ctx.textAlign = "right";
  ctx.textBaseline = "middle";
  ctx.fillText(`${title}  •  מטבעות: ${state.coins}`, mx + mw - 16, my + 24);

  const closeBox = { id: "closeShop", x: mx + 12, y: my + 10, w: 32, h: 28 };
  shopOverlayHits.push(closeBox);
  ctx.fillStyle = "#be123c";
  ctx.beginPath(); ctx.roundRect(closeBox.x, closeBox.y, closeBox.w, closeBox.h, 7); ctx.fill();
  ctx.fillStyle = "#ffffff";
  ctx.font = "bold 14px sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("✕", closeBox.x + closeBox.w * 0.5, closeBox.y + closeBox.h * 0.5 + 1);

  const items = shopCatalog.filter((it) => {
    if (state.shopTab === "weapons") return it.type === "weapon";
    if (state.shopTab === "skins") return it.type === "skin";
    return true;
  });

  const cols = mw >= 440 ? 2 : 1;
  const gap = 8;
  const startY = my + 50;
  const usableH = mh - 62;
  const rows = Math.max(1, Math.ceil(items.length / cols));
  const rowH = Math.min(54, Math.max(36, Math.floor((usableH - gap * (rows - 1)) / rows)));
  const cardW = (mw - 24 - gap * (cols - 1)) / cols;

  items.forEach((item, idx) => {
    const col = idx % cols;
    const row = Math.floor(idx / cols);
    const cx = mx + 12 + col * (cardW + gap);
    const cy = startY + row * (rowH + gap);
    if (cy + rowH > my + mh - 8) return;

    ctx.fillStyle = "rgba(30, 41, 59, 0.9)";
    ctx.strokeStyle = "rgba(148, 163, 184, 0.35)";
    ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.roundRect(cx, cy, cardW, rowH, 8); ctx.fill(); ctx.stroke();

    let label = `${item.name} — ${item.cost}`;
    if (item.type === "weapon") {
      const wp = weapons[item.id];
      const owned = state.ownedWeapons.includes(item.id);
      const active = state.weapon === item.id;
      label = active ? `${wp.name} (נבחר)` : owned ? `${wp.name} • בחר` : `${wp.name} • ${item.cost}🪙`;
    } else if (item.type === "skin") {
      const sk = skins[item.id];
      drawCuteRobotToContext(ctx, cx + 22, cy + rowH * 0.5 + 4, 9, 0, sk, 0);
      const owned = state.ownedSkins.includes(item.id);
      const active = state.skin === item.id;
      label = active ? `${sk.name} (נבחר)` : owned ? `${sk.name} • הפעל` : `${sk.name} • ${item.cost}🪙`;
    }

    ctx.fillStyle = "#f8fafc";
    ctx.font = "bold 12px sans-serif";
    ctx.textAlign = "right";
    ctx.fillText(label, cx + cardW - 10, cy + rowH * 0.5 + 0.5);

    shopOverlayHits.push({ id: "buyItem", item, x: cx, y: cy, w: cardW, h: rowH });
  });

  ctx.restore();
}

function drawRiderHomeScreen(w, h) {
  if (!ctx) return;

  const bgGrad = ctx.createLinearGradient(0, 0, 0, h);
  bgGrad.addColorStop(0, "#1c070b");
  bgGrad.addColorStop(0.55, "#2a0b12");
  bgGrad.addColorStop(1, "#090d16");
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, w, h);

  ctx.save();
  const glow = ctx.createRadialGradient(w * 0.5, h * 0.24, 10, w * 0.5, h * 0.24, Math.max(w, h) * 0.45);
  glow.addColorStop(0, "rgba(239, 68, 68, 0.36)");
  glow.addColorStop(1, "rgba(239, 68, 68, 0)");
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, w, h);

  ctx.strokeStyle = "rgba(248, 113, 113, 0.14)";
  ctx.lineWidth = 1;
  const scrollY = (state.tick * 1.2) % 28;
  for (let y = h * 0.58 + scrollY; y < h; y += 28) {
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke();
  }
  for (let x = 0; x <= w; x += 56) {
    ctx.beginPath(); ctx.moveTo(x, h * 0.58); ctx.lineTo(w * 0.5 + (x - w * 0.5) * 1.45, h); ctx.stroke();
  }

  const pulse = Math.sin(state.tick * 0.05) * 4;
  const palette = skins[state.skin] || skins.cyber;
  drawCuteRobot(w * 0.5, h * 0.16 + pulse * 0.35, 20, Math.sin(state.tick * 0.03) * 0.35, palette, pulse * 0.35);

  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = "900 38px sans-serif";
  ctx.shadowColor = "#ef4444";
  ctx.shadowBlur = 18;
  ctx.strokeStyle = "#450a0a";
  ctx.lineWidth = 5;
  ctx.strokeText("Rοbot100", w * 0.5, h * 0.3);
  ctx.fillStyle = "#ff2a2a";
  ctx.fillText("Rοbot100", w * 0.5, h * 0.3);
  ctx.shadowBlur = 0;

  const btnW = Math.min(240, w * 0.68);
  const btnH = 38;
  const startY = h * 0.41;
  const gap = 45;

  homeButtons = [
    { id: "start", label: "התחל משחק", x: (w - btnW) * 0.5, y: startY, w: btnW, h: btnH, bg: "#dc2626", border: "#fca5a5" },
    { id: "weapons", label: "חנות נשקים", x: (w - btnW) * 0.5, y: startY + gap, w: btnW, h: btnH, bg: "#7e22ce", border: "#e879f9" },
    { id: "skins", label: "חנות סקינים", x: (w - btnW) * 0.5, y: startY + gap * 2, w: btnW, h: btnH, bg: "#047857", border: "#6ee7b7" },
    { id: "secret", label: "שלב סודי", x: (w - btnW) * 0.5, y: startY + gap * 3, w: btnW, h: btnH, bg: "#b45309", border: "#fde047" }
  ];

  for (const b of homeButtons) {
    ctx.fillStyle = "rgba(2, 6, 23, 0.55)";
    ctx.beginPath(); ctx.roundRect(b.x + 2, b.y + 4, b.w, b.h, 11); ctx.fill();

    ctx.fillStyle = b.bg;
    ctx.strokeStyle = b.border;
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.roundRect(b.x, b.y, b.w, b.h, 11); ctx.fill(); ctx.stroke();

    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 15px sans-serif";
    ctx.fillText(b.label, b.x + b.w * 0.5, b.y + b.h * 0.5 + 1);
  }

  ctx.restore();
}

function drawScene() {
  if (!ctx || !el.canvas) return;
  const w = el.canvas.width, h = el.canvas.height;
  if (state.screen === "home") {
    drawRiderHomeScreen(w, h);
    drawOnCanvasShopModal(w, h);
    return;
  }

  const palette = skins[state.skin] || skins.cyber;
  drawArenaGround(w, h);

  for (const tile of fallingTiles) {
    if (tile.state === "fallen") {
      ctx.save(); ctx.strokeStyle = "rgba(240, 249, 255, 0.5)"; ctx.setLineDash([5, 5]); ctx.strokeRect(tile.x, tile.y, tile.w, tile.h); ctx.restore();
    } else {
      ctx.save();
      const g = ctx.createLinearGradient(tile.x, tile.y, tile.x + tile.w, tile.y + tile.h);
      if (tile.state === "cracking") { g.addColorStop(0, "rgba(254, 205, 211, 0.78)"); g.addColorStop(1, "rgba(244, 63, 94, 0.58)"); }
      else { g.addColorStop(0, "rgba(224, 242, 254, 0.72)"); g.addColorStop(1, "rgba(125, 211, 252, 0.45)"); }
      ctx.fillStyle = g; ctx.strokeStyle = tile.state === "cracking" ? "#fda4af" : "#ffffff"; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.roundRect(tile.x, tile.y, tile.w, tile.h, 6); ctx.fill(); ctx.stroke();
      ctx.restore();
    }
  }

  drawEntranceGate();
  if (state.mode === "normal" && !state.boss) drawPad(exitPad, "rgba(34, 197, 94, 0.24)", "#22c55e", "יעד");

  for (const box of obstacles) drawObstacleIllustrated(box);
  for (const an of zooAnimals) drawZooAnimalReal(an);
  for (const car of cars) drawCar(car);
  for (const cam of camels) drawCamelReal(cam);

  for (const e of enemies) {
    const ang = Math.atan2(player.y - e.y, player.x - e.x);
    const botPalette =
      e.type === "burst" ? { body: "#fbbf24", shade: "#b45309", visor: "#fef9c3", accent: "#f59e0b" } :
      e.type === "rapid" ? { body: "#f472b6", shade: "#be185d", visor: "#fce7f3", accent: "#ec4899" } :
      { body: "#fb7185", shade: "#be123c", visor: "#ffe4e6", accent: "#f43f5e" };
    drawCuteRobot(e.x, e.y, e.radius, ang, botPalette, Math.sin(e.phase) * 2);
  }

  if (state.boss) {
    const ang = Math.atan2(player.y - state.boss.y, player.x - state.boss.x);
    drawCuteRobot(state.boss.x, state.boss.y, state.boss.radius, ang, state.boss.palette, Math.sin(Date.now() * 0.008) * 3);
    const hpW = Math.min(280, w * 0.58), hpX = (w - hpW) * 0.5;
    ctx.fillStyle = "rgba(15, 23, 42, 0.88)"; ctx.fillRect(hpX, 36, hpW, 11);
    ctx.fillStyle = "#f43f5e"; ctx.fillRect(hpX, 36, hpW * Math.max(0, state.boss.hp / state.boss.maxHp), 11);
    ctx.fillStyle = "#ffffff"; ctx.font = "bold 10px sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.fillText(`${state.boss.name} (${Math.max(0, Math.ceil(state.boss.hp))}/${state.boss.maxHp})`, w * 0.5, 41.5);
  }

  if (!state.deathAnim) {
    drawCuteRobot(player.x, player.y, player.radius, player.aimAngle, palette, Math.sin(player.walkPhase) * 2.2);
  }

  for (const p of projectiles) {
    ctx.save(); ctx.shadowColor = p.color; ctx.shadowBlur = 12; ctx.fillStyle = "#ffffff";
    ctx.beginPath(); ctx.arc(p.x, p.y - 6, 4.5, 0, Math.PI * 2); ctx.fill(); ctx.restore();
  }
  for (const ep of enemyProjectiles) {
    ctx.save(); ctx.shadowColor = ep.color; ctx.shadowBlur = 12; ctx.fillStyle = ep.color;
    ctx.beginPath(); ctx.arc(ep.x, ep.y - 6, 5, 0, Math.PI * 2); ctx.fill(); ctx.restore();
  }
  for (const pt of particles) {
    ctx.save(); ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife); ctx.fillStyle = pt.color;
    ctx.beginPath(); ctx.arc(pt.x, pt.y - 6, 3.5, 0, Math.PI * 2); ctx.fill(); ctx.restore();
  }

  drawLevelLocationBadge(w);
  drawSidePauseButton(w, h);
  drawPauseModal(w, h);
  drawOnCanvasShopModal(w, h);
  drawDeathOverlay(w, h);

  const barX = 24, barY = h - 18, barW = Math.max(120, w - 48);
  ctx.fillStyle = "rgba(15, 23, 42, 0.8)"; ctx.fillRect(barX, barY, barW, 8);
  ctx.fillStyle = "#22c55e"; ctx.fillRect(barX, barY, barW * Math.max(0, Math.min(1, state.battery / Math.max(1, state.maxBattery))), 8);
}

function handleShopBuyItem(item) {
  if (!item) return;
  if (item.type === "weapon") {
    if (state.ownedWeapons.includes(item.id)) { state.weapon = item.id; updateHud(); saveProgress(); return; }
    if (state.coins < item.cost) { alert("אין מספיק מטבעות!"); return; }
    state.coins -= item.cost; state.ownedWeapons.push(item.id); state.weapon = item.id;
    updateHud();
    saveProgress();
  } else if (item.type === "skin") {
    if (state.ownedSkins.includes(item.id)) { state.skin = item.id; updateHud(); saveProgress(); return; }
    if (state.coins < item.cost) { alert("אין מספיק מטבעות!"); return; }
    state.coins -= item.cost; state.ownedSkins.push(item.id); state.skin = item.id;
    updateHud();
    saveProgress();
  } else {
    if (state.coins < item.cost) { alert("אין מספיק מטבעות!"); return; }
    state.coins -= item.cost; item.apply();
    updateHud();
    saveProgress();
  }
}

function renderShop() {
  if (!el.shopItems) return;
  el.shopItems.innerHTML = "";
  const filtered = shopCatalog.filter((it) => {
    if (state.shopTab === "weapons") return it.type === "weapon";
    if (state.shopTab === "skins") return it.type === "skin";
    return true;
  });
  filtered.forEach((item) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.textContent = `${item.name} — ${item.cost} מטבעות`;
    btn.addEventListener("click", () => { handleShopBuyItem(item); renderShop(); });
    el.shopItems.appendChild(btn);
  });
}

function handleShopOverlayClick(px, py) {
  for (const hBox of shopOverlayHits) {
    if (px >= hBox.x && px <= hBox.x + hBox.w && py >= hBox.y && py <= hBox.y + hBox.h) {
      if (hBox.id === "closeShop") closeShopModal();
      else if (hBox.id === "buyItem") handleShopBuyItem(hBox.item);
      return true;
    }
  }
  return true;
}

function handlePauseClick(px, py) {
  for (const b of pauseHudButtons) {
    if (px >= b.x && px <= b.x + b.w && py >= b.y && py <= b.y + b.h) {
      if (b.id === "togglePause" || b.id === "resume") state.paused = !state.paused && b.id === "togglePause";
      else if (b.id === "toHome") {
        state.paused = false;
        state.screen = "home";
        updateHud();
        saveProgress();
      }
      return true;
    }
  }
  return false;
}

function handleHomePointerDown(px, py) {
  for (const b of homeButtons) {
    if (px >= b.x && px <= b.x + b.w && py >= b.y && py <= b.y + b.h) {
      if (b.id === "start") startGameFromHome("normal");
      else if (b.id === "weapons") openShopWithTab("weapons");
      else if (b.id === "skins") openShopWithTab("skins");
      else if (b.id === "secret") startGameFromHome("secret");
      return true;
    }
  }
  return false;
}

function updateAimFromClientXY(clientX, clientY) {
  if (!el.canvas) return;
  const rect = el.canvas.getBoundingClientRect();
  const px = clientX - rect.left;
  const py = clientY - rect.top;
  player.aimAngle = Math.atan2(py - (player.y - 8), px - player.x);
  return { px, py };
}

function loop() {
  try {
    updateSimulation();
    drawScene();
  } catch (err) {
    // מונע עצירת לולאת המשחק במקרה של שגיאת פריים
  }
  requestAnimationFrame(loop);
}

if (el.shootBtn) el.shootBtn.style.display = "none";
if (el.shopPanel) {
  el.shopPanel.classList.add("hidden");
  el.shopPanel.style.display = "none";
}

if (el.canvas) {
  el.canvas.style.touchAction = "none";
  el.canvas.addEventListener("mousemove", (event) => updateAimFromClientXY(event.clientX, event.clientY));
  el.canvas.addEventListener("mousedown", (event) => {
    if (event.button !== 0) return;
    const pt = updateAimFromClientXY(event.clientX, event.clientY);
    if (!pt) return;
    if (state.shopModalOpen) { handleShopOverlayClick(pt.px, pt.py); return; }
    if (state.screen === "home") { handleHomePointerDown(pt.px, pt.py); return; }
    if (handlePauseClick(pt.px, pt.py)) return;
    if (state.paused) return;
    state.pointerDown = true;
    shoot();
  });
  window.addEventListener("mouseup", () => { state.pointerDown = false; });

  el.canvas.addEventListener("touchstart", (event) => {
    event.preventDefault();
    const t = event.changedTouches[0];
    if (!t) return;
    const pt = updateAimFromClientXY(t.clientX, t.clientY);
    if (!pt) return;
    if (state.shopModalOpen) { handleShopOverlayClick(pt.px, pt.py); return; }
    if (state.screen === "home") { handleHomePointerDown(pt.px, pt.py); return; }
    if (handlePauseClick(pt.px, pt.py)) return;
    if (state.paused) return;
    state.pointerDown = true;
    shoot();
  }, { passive: false });

  el.canvas.addEventListener("touchmove", (event) => {
    event.preventDefault();
    const t = event.changedTouches[0];
    if (!t) return;
    updateAimFromClientXY(t.clientX, t.clientY);
  }, { passive: false });

  const stopTouchFire = () => { state.pointerDown = false; };
  el.canvas.addEventListener("touchend", stopTouchFire, { passive: false });
  el.canvas.addEventListener("touchcancel", stopTouchFire, { passive: false });
}

document.addEventListener("keydown", (event) => {
  keys[event.code] = true;
  if (state.shopModalOpen && event.code === "Escape") {
    closeShopModal();
    return;
  }
  if (state.screen === "home" && !state.shopModalOpen && (event.code === "Enter" || event.code === "Space")) {
    event.preventDefault();
    startGameFromHome("normal");
    return;
  }
  if (state.screen === "playing" && (event.code === "Escape" || event.code === "KeyP")) {
    state.paused = !state.paused;
    return;
  }
  if (event.code === "Space") { event.preventDefault(); shoot(); }
});
document.addEventListener("keyup", (event) => { keys[event.code] = false; });
if (el.shopBtn) {
  el.shopBtn.addEventListener("click", () => openShopWithTab("all"));
}
if (el.closeShopBtn) {
  el.closeShopBtn.addEventListener("click", closeShopModal);
}

window.addEventListener("resize", resizeCanvas);
loadProgress();
configureLevel(state.level, "normal");
resizeCanvas();
loop();
