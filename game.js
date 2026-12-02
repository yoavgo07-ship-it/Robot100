const state = {
  screen: "home", // "home" | "playing"
  shopTab: "all", // "all" | "weapons" | "skins"
  maxBattery: 100, battery: 100, level: 1, maxLevel: 1000,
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
  pistol: { name: "פיסטול", desc: "ירי מאוזן ומדויק", cooldown: 14, spread: 0.03, pellets: 1, speed: 10.5, damage: 1, drain: 3, color: "#38bdf8" },
  mk: { name: "MK", desc: "קצב מהיר ונזק מוגבר", cooldown: 9, spread: 0.05, pellets: 1, speed: 12.5, damage: 1.5, drain: 3, color: "#facc15" },
  smg: { name: "SMG מרסס", desc: "צרורות מהירים מאוד", cooldown: 4, spread: 0.17, pellets: 1, speed: 11.5, damage: 0.9, drain: 2, color: "#f472b6" },
  ar: { name: "AR סער", desc: "עוצמת אש גבוהה ומדויקת", cooldown: 7, spread: 0.08, pellets: 1, speed: 13.5, damage: 1.8, drain: 3, color: "#34d399" },
  shotgun: { name: "רובה פיזור", desc: "4 כדורים במכה רחבה", cooldown: 20, spread: 0.34, pellets: 4, speed: 9.8, damage: 1, drain: 5, color: "#fb923c" }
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

const player = { x: 70, y: 220, speed: 4.6, radius: 17, aimAngle: 0, walkPhase: 0 };
const startPad = { x: 70, y: 220, radius: 32 };
const exitPad = { x: 720, y: 220, radius: 34 };
const keys = {}, obstacles = [], fallingTiles = [], camels = [], cars = [], zooAnimals = [], enemies = [], projectiles = [], enemyProjectiles = [], particles = [];

let homeButtons = [];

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

function buildThemeWorld(w, h, lvl) {
  const rand = seededRandom(lvl * 104729 + 313);
  const diff = getDifficulty(lvl);
  state.theme = themes[(lvl - 1) % themes.length];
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

  for (let i = 0; i < diff.obsCount; i++) {
    const bw = state.theme === "mall" ? 72 + Math.floor(rand() * 38) : 52 + Math.floor(rand() * 40);
    const bh = state.theme === "mall" ? 48 + Math.floor(rand() * 26) : 44 + Math.floor(rand() * 38);
    const bx = minX + ((i + 0.25) / Math.max(1, diff.obsCount)) * Math.max(40, maxX - minX - bw);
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
  const diff = getDifficulty(lvl);

  if (lvl % 10 === 0) {
    const maxHp = 18 + lvl * 2.5;
    state.boss = {
      x: w * 0.72, y: h * 0.5,
      vy: 1.9 + Math.min(2.8, lvl * 0.035),
      radius: 34, hp: maxHp, maxHp,
      shootCooldown: Math.max(24, Math.round(48 * diff.cooldownFactor))
    };
    return;
  }

  state.boss = null;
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

function configureLevel(lvl) {
  state.level = Math.max(1, Math.min(state.maxLevel, lvl));
  state.maxBattery = 100 + (state.level - 1) * 10;
  state.battery = state.maxBattery;
  state.deathAnim = null;
  state.fireCooldown = 0;
  projectiles.length = 0;
  enemyProjectiles.length = 0;
  particles.length = 0;
  if (el.canvas) {
    buildThemeWorld(el.canvas.width, el.canvas.height, state.level);
    spawnBotsForLevel(el.canvas.width, el.canvas.height, state.level);
  }
  updateHud();
}

function startGameFromHome() {
  state.screen = "playing";
  state.pointerDown = false;
  if (el.shopPanel) {
    el.shopPanel.classList.add("hidden");
    el.shopPanel.style.display = "none";
  }
  configureLevel(state.level || 1);
}

function openShopWithTab(tab) {
  state.shopTab = tab || "all";
  renderShop();
  if (el.shopPanel) {
    el.shopPanel.classList.remove("hidden");
    el.shopPanel.style.display = "block";
  }
}

function triggerLossAndResetLevel() {
  if (state.deathAnim || state.screen !== "playing") return;
  const palette = skins[state.skin] || skins.cyber;
  spawnBurst(player.x, player.y, palette.body, 28);
  spawnBurst(player.x, player.y, "#f43f5e", 22);
  state.deathAnim = { x: player.x, y: player.y, timer: 95, maxTimer: 95, failedLevel: state.level };
  updateHud();
}

function applyDamage(amount) {
  if (state.deathAnim || state.screen !== "playing") return;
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
  if (state.level >= state.maxLevel || state.deathAnim) return;
  state.coins += 20;
  state.score += 50;
  configureLevel(state.level + 1);
}

function updateHud() {
  if (el.battery) el.battery.textContent = `${Math.max(0, Math.round(state.battery))}/${state.maxBattery}`;
  if (el.level) el.level.textContent = `${state.level}`;
  if (el.coins) el.coins.textContent = `${state.coins}`;
}

function fireEnemyShot(fromX, fromY, angle, speed = 4.0, color = "#fb7185") {
  enemyProjectiles.push({ x: fromX + Math.cos(angle) * 18, y: fromY + Math.sin(angle) * 18, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, color, life: 140 });
}

function spawnBurst(x, y, color, count = 12) {
  for (let i = 0; i < count; i++) {
    const angle = (Math.PI * 2 * i) / count + Math.random() * 0.4;
    const speed = 1.5 + Math.random() * 3.8;
    particles.push({ x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, life: 22 + Math.random() * 14, maxLife: 36, color });
  }
}

function shoot() {
  if (!el.canvas || state.screen !== "playing" || state.deathAnim) return;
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
  if (state.battery <= 0) triggerLossAndResetLevel();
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

  if (state.screen !== "playing") return;

  if (state.deathAnim) {
    state.deathAnim.timer -= 1;
    if (state.deathAnim.timer <= 0) configureLevel(state.deathAnim.failedLevel);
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

  if (!state.boss && Math.hypot(player.x - exitPad.x, player.y - exitPad.y) <= exitPad.radius + player.radius * 0.5) {
    advanceLevel(); return;
  }

  const diff = getDifficulty(state.level);
  if (state.boss) {
    state.boss.y += state.boss.vy;
    if (state.boss.y < state.boss.radius + 42 || state.boss.y > h - state.boss.radius - 35) state.boss.vy *= -1;
    const pushAngle = Math.atan2(player.y - state.boss.y, player.x - state.boss.x);
    state.boss.x = Math.min(Math.max(w * 0.4, state.boss.x + Math.cos(pushAngle) * 0.45), w - state.boss.radius - 25);
    resolveBoxCollisions(state.boss);
    if (--state.boss.shootCooldown <= 0) {
      const aimToPlayer = Math.atan2(player.y - state.boss.y, player.x - state.boss.x);
      fireEnemyShot(state.boss.x, state.boss.y, aimToPlayer - 0.22, 4.6 + diff.botSpeedBoost * 0.4, "#f59e0b");
      fireEnemyShot(state.boss.x, state.boss.y, aimToPlayer, 5.1 + diff.botSpeedBoost * 0.4, "#fb7185");
      fireEnemyShot(state.boss.x, state.boss.y, aimToPlayer + 0.22, 4.6 + diff.botSpeedBoost * 0.4, "#f59e0b");
      state.boss.shootCooldown = Math.max(22, Math.round(52 * diff.cooldownFactor));
    }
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
          if (camels[c].hp <= 0) { state.coins += 10; spawnBurst(camels[c].x, camels[c].y, "#f59e0b", 14); camels.splice(c, 1); updateHud(); }
          else spawnBurst(p.x, p.y, "#fbbf24", 8);
          hit = true; break;
        }
      }
    }
    if (!hit && state.boss && Math.hypot(p.x - state.boss.x, p.y - state.boss.y) < state.boss.radius + 6) {
      hit = true;
      state.boss.hp -= p.dmg;
      if (state.boss.hp <= 0) {
        state.coins += 65; state.score += 200;
        spawnBurst(state.boss.x, state.boss.y, "#fbbf24", 32);
        state.boss = null; updateHud(); advanceLevel(); return;
      } else spawnBurst(p.x, p.y, "#fbbf24", 10);
    }
    if (!hit && !state.boss) {
      for (let j = enemies.length - 1; j >= 0; j--) {
        if (Math.hypot(p.x - enemies[j].x, p.y - enemies[j].y) < enemies[j].radius + 7) {
          enemies[j].hp -= p.dmg;
          if (enemies[j].hp <= 0) { state.coins += 8; spawnBurst(enemies[j].x, enemies[j].y, "#fbbf24", 15); enemies.splice(j, 1); updateHud(); }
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
  const text = `שלב ${state.level} • ${themeNamesHe[state.theme] || "רחוב עירוני"} • ${wpName}`;
  ctx.save();
  ctx.font = "600 12px sans-serif";
  const boxW = ctx.measureText(text).width + 20, boxH = 22, x = (w - boxW) * 0.5, y = 10;
  ctx.fillStyle = "rgba(15, 23, 42, 0.62)"; ctx.strokeStyle = "rgba(255, 255, 255, 0.2)"; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.roundRect(x, y, boxW, boxH, 10); ctx.fill(); ctx.stroke();
  ctx.fillStyle = "#f8fafc"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
  ctx.fillText(text, w * 0.5, y + boxH * 0.5 + 0.5);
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
  ctx.fillText(`מאפס את שלב ${state.deathAnim.failedLevel}...`, w * 0.5, h * 0.56);
  ctx.restore();
}

function drawRiderHomeScreen(w, h) {
  if (!ctx) return;
  drawArenaGround(w, h);

  ctx.save();
  ctx.fillStyle = "rgba(2, 6, 23, 0.58)";
  ctx.fillRect(0, 0, w, h);

  const pulse = Math.sin(state.tick * 0.05) * 4;
  const palette = skins[state.skin] || skins.cyber;
  drawCuteRobot(w * 0.5, h * 0.27 + pulse * 0.4, 24, Math.sin(state.tick * 0.03) * 0.35, palette, pulse * 0.4);

  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = "900 38px sans-serif";
  ctx.strokeStyle = "rgba(2, 6, 23, 0.9)";
  ctx.lineWidth = 6;
  ctx.strokeText("RIDER ARENA", w * 0.5, h * 0.43);
  ctx.fillStyle = "#f8fafc";
  ctx.fillText("RIDER ARENA", w * 0.5, h * 0.43);

  ctx.font = "600 13px sans-serif";
  ctx.fillStyle = "#cbd5e1";
  ctx.fillText(`מטבעות: ${state.coins}  •  נשק: ${(weapons[state.weapon] && weapons[state.weapon].name) || "פיסטול"}  •  סקין: ${palette.name}`, w * 0.5, h * 0.5);

  const btnW = Math.min(240, w * 0.68);
  const btnH = 42;
  const startY = h * 0.57;
  const gap = 50;

  homeButtons = [
    { id: "start", label: "התחל משחק", x: (w - btnW) * 0.5, y: startY, w: btnW, h: btnH, bg: "#0284c7", border: "#7dd3fc" },
    { id: "weapons", label: "חנות נשקים", x: (w - btnW) * 0.5, y: startY + gap, w: btnW, h: btnH, bg: "#7e22ce", border: "#e879f9" },
    { id: "skins", label: "חנות סקינים", x: (w - btnW) * 0.5, y: startY + gap * 2, w: btnW, h: btnH, bg: "#047857", border: "#6ee7b7" }
  ];

  for (const b of homeButtons) {
    ctx.fillStyle = "rgba(2, 6, 23, 0.55)";
    ctx.beginPath(); ctx.roundRect(b.x + 2, b.y + 4, b.w, b.h, 12); ctx.fill();

    ctx.fillStyle = b.bg;
    ctx.strokeStyle = b.border;
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.roundRect(b.x, b.y, b.w, b.h, 12); ctx.fill(); ctx.stroke();

    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 16px sans-serif";
    ctx.fillText(b.label, b.x + b.w * 0.5, b.y + b.h * 0.5 + 1);
  }

  ctx.restore();
}

function drawScene() {
  if (!ctx || !el.canvas) return;
  const w = el.canvas.width, h = el.canvas.height;
  if (state.screen === "home") {
    drawRiderHomeScreen(w, h);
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
  if (!state.boss) drawPad(exitPad, "rgba(34, 197, 94, 0.24)", "#22c55e", "יעד");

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
    drawCuteRobot(state.boss.x, state.boss.y, state.boss.radius, ang, { body: "#f59e0b", shade: "#881337", visor: "#fef08a", accent: "#fb7185" }, Math.sin(Date.now() * 0.008) * 3);
    const hpW = Math.min(260, w * 0.55), hpX = (w - hpW) * 0.5;
    ctx.fillStyle = "rgba(15, 23, 42, 0.85)"; ctx.fillRect(hpX, 36, hpW, 10);
    ctx.fillStyle = "#f43f5e"; ctx.fillRect(hpX, 36, hpW * Math.max(0, state.boss.hp / state.boss.maxHp), 10);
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
  drawDeathOverlay(w, h);

  const barX = 24, barY = h - 18, barW = Math.max(120, w - 48);
  ctx.fillStyle = "rgba(15, 23, 42, 0.8)"; ctx.fillRect(barX, barY, barW, 8);
  ctx.fillStyle = "#22c55e"; ctx.fillRect(barX, barY, barW * Math.max(0, Math.min(1, state.battery / Math.max(1, state.maxBattery))), 8);
}

function createSkinPreviewCanvas(skinKey) {
  const mini = document.createElement("canvas");
  mini.width = 48;
  mini.height = 48;
  mini.style.borderRadius = "8px";
  mini.style.background = "#0f172a";
  mini.style.flexShrink = "0";
  const mctx = mini.getContext("2d");
  const pal = skins[skinKey] || skins.cyber;
  drawCuteRobotToContext(mctx, 24, 30, 11, 0, pal, 0);
  return mini;
}

function renderShop() {
  if (!el.shopItems) return;
  el.shopItems.innerHTML = "";
  el.shopItems.style.display = "grid";
  el.shopItems.style.gridTemplateColumns = "repeat(auto-fit, minmax(195px, 1fr))";
  el.shopItems.style.gap = "8px";

  const filtered = shopCatalog.filter((item) => {
    if (state.shopTab === "weapons") return item.type === "weapon";
    if (state.shopTab === "skins") return item.type === "skin";
    return true;
  });

  filtered.forEach((item) => {
    const card = document.createElement("div");
    card.style.display = "flex";
    card.style.alignItems = "center";
    card.style.gap = "8px";
    card.style.padding = "8px";
    card.style.borderRadius = "10px";
    card.style.background = "rgba(15, 23, 42, 0.82)";
    card.style.border = "1px solid rgba(148, 163, 184, 0.25)";

    const btn = document.createElement("button");
    btn.type = "button";
    btn.style.flex = "1";
    btn.style.textAlign = "right";

    if (item.type === "weapon") {
      const wp = weapons[item.id];
      const owned = state.ownedWeapons.includes(item.id);
      const active = state.weapon === item.id;
      btn.textContent = active ? `${wp.name} (בשימוש)` : owned ? `${wp.name} — בחר` : `${wp.name} — ${item.cost} מטבעות`;
      btn.addEventListener("click", () => {
        if (owned) { state.weapon = item.id; updateHud(); renderShop(); return; }
        if (state.coins < item.cost) { alert("אין מספיק מטבעות!"); return; }
        state.coins -= item.cost; state.ownedWeapons.push(item.id); state.weapon = item.id;
        updateHud(); renderShop();
      });
    } else if (item.type === "skin") {
      const sk = skins[item.id];
      card.appendChild(createSkinPreviewCanvas(item.id));
      const owned = state.ownedSkins.includes(item.id);
      const active = state.skin === item.id;
      btn.textContent = active ? `${sk.name} (נבחר)` : owned ? `${sk.name} — הפעל` : `${sk.name} — ${item.cost} מטבעות`;
      btn.addEventListener("click", () => {
        if (owned) { state.skin = item.id; updateHud(); renderShop(); return; }
        if (state.coins < item.cost) { alert("אין מספיק מטבעות!"); return; }
        state.coins -= item.cost; state.ownedSkins.push(item.id); state.skin = item.id;
        updateHud(); renderShop();
      });
    } else {
      btn.textContent = `${item.name} — ${item.cost} מטבעות`;
      btn.addEventListener("click", () => {
        if (state.coins < item.cost) { alert("אין מספיק מטבעות!"); return; }
        state.coins -= item.cost; item.apply(); updateHud(); renderShop();
      });
    }

    card.appendChild(btn);
    el.shopItems.appendChild(card);
  });
}

function handleHomePointerDown(px, py) {
  for (const b of homeButtons) {
    if (px >= b.x && px <= b.x + b.w && py >= b.y && py <= b.y + b.h) {
      if (b.id === "start") startGameFromHome();
      else if (b.id === "weapons") openShopWithTab("weapons");
      else if (b.id === "skins") openShopWithTab("skins");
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
if (el.canvas) {
  el.canvas.style.touchAction = "none";
  el.canvas.addEventListener("mousemove", (event) => updateAimFromClientXY(event.clientX, event.clientY));
  el.canvas.addEventListener("mousedown", (event) => {
    if (event.button !== 0) return;
    const pt = updateAimFromClientXY(event.clientX, event.clientY);
    if (state.screen === "home") {
      if (pt) handleHomePointerDown(pt.px, pt.py);
      return;
    }
    state.pointerDown = true;
    shoot();
  });
  window.addEventListener("mouseup", () => { state.pointerDown = false; });

  el.canvas.addEventListener("touchstart", (event) => {
    event.preventDefault();
    const t = event.changedTouches[0];
    if (!t) return;
    const pt = updateAimFromClientXY(t.clientX, t.clientY);
    if (state.screen === "home") {
      if (pt) handleHomePointerDown(pt.px, pt.py);
      return;
    }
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
  if (state.screen === "home" && (event.code === "Enter" || event.code === "Space")) {
    event.preventDefault();
    startGameFromHome();
    return;
  }
  if (event.code === "Space") { event.preventDefault(); shoot(); }
});
document.addEventListener("keyup", (event) => { keys[event.code] = false; });
if (el.shopBtn && el.shopPanel) {
  el.shopBtn.addEventListener("click", () => openShopWithTab("all"));
}
if (el.closeShopBtn && el.shopPanel) {
  el.closeShopBtn.addEventListener("click", () => { el.shopPanel.classList.add("hidden"); el.shopPanel.style.display = "none"; });
}

window.addEventListener("resize", resizeCanvas);
configureLevel(1);
resizeCanvas();
loop();
