const state = {
  maxBattery: 100,
  battery: 100,
  level: 1,
  maxLevel: 1000,
  coins: 0,
  score: 0,
  energyDrainPerShot: 3,
  coinGainPerShot: 8,
  scorePerShot: 15,
  skin: "cyan",
  fireBoost: 0,
  theme: "street",
  boss: null
};

const el = {
  battery: document.getElementById("battery"),
  level: document.getElementById("level"),
  coins: document.getElementById("coins"),
  shootBtn: document.getElementById("shootBtn"),
  shopBtn: document.getElementById("shopBtn"),
  shopPanel: document.getElementById("shopPanel"),
  closeShopBtn: document.getElementById("closeShopBtn"),
  shopItems: document.getElementById("shopItems"),
  canvas: document.getElementById("gameCanvas")
};

const ctx = el.canvas ? el.canvas.getContext("2d") : null;

const themes = ["street", "zoo", "mall", "antarctica", "desert"];

const skins = {
  cyan: { top: "#38bdf8", side: "#0284c7", glow: "#22d3ee" },
  plasma: { top: "#c084fc", side: "#9333ea", glow: "#e879f9" },
  emerald: { top: "#34d399", side: "#059669", glow: "#10b981" }
};

const shopCatalog = [
  {
    id: "charge",
    name: "טעינת סוללה (+50% מקסימום)",
    cost: 15,
    action: () => {
      state.battery = Math.min(state.maxBattery, state.battery + Math.round(state.maxBattery * 0.5));
    }
  },
  {
    id: "overdrive",
    name: "שדרוג נשק (+5 מטבעות ופיצול ירי)",
    cost: 30,
    action: () => {
      state.coinGainPerShot += 5;
      state.fireBoost += 1;
    }
  },
  {
    id: "skin-plasma",
    name: "סקין פלזמה",
    cost: 25,
    action: () => {
      state.skin = "plasma";
    }
  },
  {
    id: "skin-emerald",
    name: "סקין אמרלד",
    cost: 25,
    action: () => {
      state.skin = "emerald";
    }
  }
];

const player = {
  x: 70,
  y: 220,
  speed: 4.5,
  radius: 16,
  aimAngle: 0
};

const startPad = { x: 70, y: 220, radius: 34 };
const exitPad = { x: 720, y: 220, radius: 36 };

const keys = {};
const obstacles = [];
const fallingTiles = [];
const camels = [];
const enemies = [];
const projectiles = [];
const enemyProjectiles = [];
const particles = [];

function seededRandom(seed) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function circleHitsBox(cx, cy, r, box) {
  const closestX = Math.max(box.x, Math.min(cx, box.x + box.w));
  const closestY = Math.max(box.y, Math.min(cy, box.y + box.h));
  const dx = cx - closestX;
  const dy = cy - closestY;
  return dx * dx + dy * dy < r * r;
}

function resolveBoxCollisions(entity) {
  for (const box of obstacles) {
    if (!circleHitsBox(entity.x, entity.y, entity.radius, box)) continue;
    const closestX = Math.max(box.x, Math.min(entity.x, box.x + box.w));
    const closestY = Math.max(box.y, Math.min(entity.y, box.y + box.h));
    const dx = entity.x - closestX;
    const dy = entity.y - closestY;
    const dist = Math.hypot(dx, dy);

    if (dist > 0.0001) {
      const overlap = entity.radius - dist;
      entity.x += (dx / dist) * overlap;
      entity.y += (dy / dist) * overlap;
    } else {
      entity.x += entity.radius;
    }
  }
}

function buildThemeWorld(w, h, lvl) {
  const rand = seededRandom(lvl * 104729 + 313);
  state.theme = themes[(lvl - 1) % themes.length];

  startPad.x = Math.max(54, Math.min(95, w * 0.1));
  startPad.y = h * 0.5;
  exitPad.x = Math.min(w - 64, Math.max(w - 110, w * 0.9));
  exitPad.y = (0.25 + rand() * 0.5) * h;

  player.x = startPad.x;
  player.y = startPad.y;

  obstacles.length = 0;
  fallingTiles.length = 0;
  camels.length = 0;

  const minX = startPad.x + 88;
  const maxX = exitPad.x - 98;
  const count = Math.min(9, 3 + (lvl % 5) + Math.floor(lvl / 4));

  for (let i = 0; i < count; i++) {
    const bw = 38 + Math.floor(rand() * 56);
    const bh = 36 + Math.floor(rand() * 58);
    const bx = minX + rand() * Math.max(40, maxX - minX - bw);
    const by = 34 + rand() * Math.max(40, h - 68 - bh);
    const height3d = 18 + Math.floor(rand() * 14);

    const kind =
      state.theme === "zoo"
        ? i % 2 === 0
          ? "enclosure"
          : "habitat"
        : state.theme === "mall"
          ? "shop"
          : state.theme === "antarctica"
            ? "icewall"
            : state.theme === "desert"
              ? "tent"
              : "building";

    const box = {
      x: bx,
      y: by,
      w: bw,
      h: bh,
      height3d,
      kind,
      litSeed: Math.floor(rand() * 999)
    };

    if (
      circleHitsBox(startPad.x, startPad.y, startPad.radius + 20, box) ||
      circleHitsBox(exitPad.x, exitPad.y, exitPad.radius + 20, box)
    ) {
      continue;
    }
    obstacles.push(box);
  }

  if (state.theme === "antarctica") {
    const tileCount = Math.min(6, 2 + Math.floor(lvl / 2));
    for (let t = 0; t < tileCount; t++) {
      const tw = 46;
      const th = 46;
      const tx = minX + 20 + rand() * Math.max(30, maxX - minX - tw - 40);
      const ty = 42 + rand() * Math.max(30, h - 84 - th);
      if (
        Math.hypot(tx + tw * 0.5 - startPad.x, ty + th * 0.5 - startPad.y) < 65 ||
        Math.hypot(tx + tw * 0.5 - exitPad.x, ty + th * 0.5 - exitPad.y) < 65
      ) {
        continue;
      }
      fallingTiles.push({
        x: tx,
        y: ty,
        w: tw,
        h: th,
        state: "solid", // solid -> cracking -> fallen -> reforming
        timer: 0
      });
    }
  }

  if (state.theme === "desert") {
    const camelCount = Math.min(5, 2 + Math.floor(lvl / 3));
    for (let c = 0; c < camelCount; c++) {
      camels.push({
        x: minX + 40 + rand() * Math.max(40, maxX - minX - 80),
        y: 55 + rand() * Math.max(40, h - 110),
        radius: 17,
        vx: (rand() > 0.5 ? 1 : -1) * (1.1 + rand() * 0.8),
        vy: (rand() > 0.5 ? 1 : -1) * (0.9 + rand() * 0.7),
        hp: 2
      });
    }
  }
}

function spawnBotsForLevel(w, h, lvl) {
  enemies.length = 0;
  enemyProjectiles.length = 0;

  if (lvl % 10 === 0) {
    const maxHp = 16 + lvl * 2;
    state.boss = {
      name: `בוס זירה ${lvl}`,
      x: w * 0.72,
      y: h * 0.5,
      vx: 0,
      vy: 1.8 + Math.min(2.4, lvl * 0.03),
      radius: 34,
      hp: maxHp,
      maxHp,
      shootCooldown: 48
    };
    return;
  }

  state.boss = null;
  const botCount = Math.min(14, 2 + lvl + (lvl % 3));
  const types = ["aimed", "burst", "rapid"];

  for (let i = 0; i < botCount; i++) {
    const botType = types[(lvl + i) % types.length];
    const bx = Math.min(w - 130, Math.max(w * 0.35, w * 0.35 + ((i + 1) / (botCount + 1)) * (w * 0.5)));
    const by = 45 + ((i * 73 + lvl * 29) % Math.max(60, h - 90));

    const enemy = {
      type: botType,
      x: bx,
      y: by,
      radius: botType === "rapid" ? 13 : 16,
      speed: botType === "rapid" ? 1.85 + Math.min(1.6, lvl * 0.04) : 1.05 + Math.min(1.5, lvl * 0.04),
      hp: botType === "burst" ? 2 + Math.floor(lvl / 4) : 1 + Math.floor(lvl / 6),
      shootCooldown: 55 + ((i * 19) % 45)
    };
    resolveBoxCollisions(enemy);
    enemies.push(enemy);
  }
}

function configureLevel(lvl) {
  state.level = lvl;
  state.maxBattery = 100 + (lvl - 1) * 10;
  state.battery = state.maxBattery;

  if (el.canvas) {
    buildThemeWorld(el.canvas.width, el.canvas.height, lvl);
    spawnBotsForLevel(el.canvas.width, el.canvas.height, lvl);
  }
  updateHud();
}

function resizeCanvas() {
  if (!el.canvas || !ctx) return;
  const rect = el.canvas.getBoundingClientRect();
  const width = Math.max(320, Math.floor(rect.width || el.canvas.width || 800));
  const height = Math.max(240, Math.floor(rect.height || el.canvas.height || 450));
  if (el.canvas.width !== width || el.canvas.height !== height) {
    el.canvas.width = width;
    el.canvas.height = height;
    buildThemeWorld(width, height, state.level);
    spawnBotsForLevel(width, height, state.level);
  }
}

function advanceLevel() {
  if (state.level >= state.maxLevel) return;
  state.coins += 15;
  state.score += 50;
  configureLevel(state.level + 1);
}

function updateHud() {
  if (el.battery) el.battery.textContent = `${Math.max(0, Math.round(state.battery))}/${state.maxBattery}`;
  if (el.level) el.level.textContent = `${state.level}`;
  if (el.coins) el.coins.textContent = `${state.coins}`;
}

function fireEnemyShot(fromX, fromY, angle, speed = 4.0, color = "#fb7185") {
  enemyProjectiles.push({
    x: fromX + Math.cos(angle) * 18,
    y: fromY + Math.sin(angle) * 18,
    vx: Math.cos(angle) * speed,
    vy: Math.sin(angle) * speed,
    color,
    life: 140
  });
}

function spawnBurst(x, y, color, count = 12) {
  for (let i = 0; i < count; i++) {
    const angle = (Math.PI * 2 * i) / count + Math.random() * 0.4;
    const speed = 1.5 + Math.random() * 3.8;
    particles.push({
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      life: 20 + Math.random() * 12,
      maxLife: 32,
      color
    });
  }
}

function shoot() {
  if (!el.canvas) return;
  if (state.battery <= 0) {
    alert("הסוללה נגמרה! פתח את החנות וטען אנרגיה.");
    return;
  }

  state.battery = Math.max(0, state.battery - state.energyDrainPerShot);
  state.coins += state.coinGainPerShot;
  state.score += state.scorePerShot;

  const palette = skins[state.skin] || skins.cyan;
  const shotsCount = 1 + Math.min(2, Math.floor(state.fireBoost / 2));

  for (let i = 0; i < shotsCount; i++) {
    const spread = (i - (shotsCount - 1) / 2) * 0.14;
    const angle = player.aimAngle + spread;
    projectiles.push({
      x: player.x + Math.cos(angle) * (player.radius + 8),
      y: player.y + Math.sin(angle) * (player.radius + 8),
      vx: Math.cos(angle) * 9.5,
      vy: Math.sin(angle) * 9.5,
      color: palette.glow,
      life: 75
    });
  }

  spawnBurst(
    player.x + Math.cos(player.aimAngle) * (player.radius + 6),
    player.y + Math.sin(player.aimAngle) * (player.radius + 6),
    palette.top,
    6
  );

  updateHud();
}

function updateSimulation() {
  if (!el.canvas) return;
  resizeCanvas();
  const w = el.canvas.width;
  const h = el.canvas.height;

  let moveX = 0;
  let moveY = 0;
  if (keys["ArrowLeft"] || keys["KeyA"]) moveX -= 1;
  if (keys["ArrowRight"] || keys["KeyD"]) moveX += 1;
  if (keys["ArrowUp"] || keys["KeyW"]) moveY -= 1;
  if (keys["ArrowDown"] || keys["KeyS"]) moveY += 1;

  if (moveX !== 0 && moveY !== 0) {
    const inv = 1 / Math.SQRT2;
    moveX *= inv;
    moveY *= inv;
  }

  player.x = Math.min(Math.max(player.radius + 10, player.x + moveX * player.speed), w - player.radius - 10);
  player.y = Math.min(Math.max(player.radius + 10, player.y + moveY * player.speed), h - player.radius - 10);
  resolveBoxCollisions(player);

  if (moveX !== 0 || moveY !== 0) {
    player.aimAngle = Math.atan2(moveY, moveX);
  }

  for (const tile of fallingTiles) {
    const onTile =
      player.x > tile.x && player.x < tile.x + tile.w && player.y > tile.y && player.y < tile.y + tile.h;

    if (tile.state === "solid" && onTile) {
      tile.state = "cracking";
      tile.timer = 26;
    } else if (tile.state === "cracking") {
      tile.timer -= 1;
      if (tile.timer <= 0) {
        tile.state = "fallen";
        tile.timer = 150;
        spawnBurst(tile.x + tile.w * 0.5, tile.y + tile.h * 0.5, "#bae6fd", 14);
        if (onTile) {
          state.battery = Math.max(0, state.battery - 10);
          player.x = startPad.x;
          player.y = startPad.y;
          updateHud();
        }
      }
    } else if (tile.state === "fallen") {
      tile.timer -= 1;
      if (tile.timer <= 0) {
        tile.state = "solid";
      }
    }
  }

  for (let c = camels.length - 1; c >= 0; c--) {
    const cam = camels[c];
    cam.x += cam.vx;
    cam.y += cam.vy;
    if (cam.x < 90 || cam.x > w - 110) cam.vx *= -1;
    if (cam.y < 35 || cam.y > h - 35) cam.vy *= -1;
    resolveBoxCollisions(cam);

    if (Math.hypot(cam.x - player.x, cam.y - player.y) < cam.radius + player.radius) {
      state.battery = Math.max(0, state.battery - 10);
      spawnBurst(cam.x, cam.y, "#f59e0b", 10);
      const away = Math.atan2(player.y - cam.y, player.x - cam.x);
      player.x += Math.cos(away) * 24;
      player.y += Math.sin(away) * 24;
      updateHud();
    }
  }

  if (!state.boss && Math.hypot(player.x - exitPad.x, player.y - exitPad.y) <= exitPad.radius + player.radius * 0.5) {
    advanceLevel();
    return;
  }

  if (state.boss) {
    state.boss.y += state.boss.vy;
    if (state.boss.y < state.boss.radius + 35 || state.boss.y > h - state.boss.radius - 35) {
      state.boss.vy *= -1;
    }
    const pushAngle = Math.atan2(player.y - state.boss.y, player.x - state.boss.x);
    state.boss.x += Math.cos(pushAngle) * 0.45;
    state.boss.x = Math.min(Math.max(w * 0.4, state.boss.x), w - state.boss.radius - 25);
    resolveBoxCollisions(state.boss);

    state.boss.shootCooldown -= 1;
    if (state.boss.shootCooldown <= 0) {
      const aimToPlayer = Math.atan2(player.y - state.boss.y, player.x - state.boss.x);
      fireEnemyShot(state.boss.x, state.boss.y, aimToPlayer - 0.22, 4.6, "#f59e0b");
      fireEnemyShot(state.boss.x, state.boss.y, aimToPlayer, 5.1, "#fb7185");
      fireEnemyShot(state.boss.x, state.boss.y, aimToPlayer + 0.22, 4.6, "#f59e0b");
      state.boss.shootCooldown = Math.max(26, 56 - Math.floor(state.level * 0.4));
    }
  } else {
    for (let i = enemies.length - 1; i >= 0; i--) {
      const e = enemies[i];
      const angleToPlayer = Math.atan2(player.y - e.y, player.x - e.x);
      e.x += Math.cos(angleToPlayer) * e.speed;
      e.y += Math.sin(angleToPlayer) * e.speed;
      resolveBoxCollisions(e);

      e.shootCooldown -= 1;
      if (e.shootCooldown <= 0) {
        if (e.type === "burst") {
          fireEnemyShot(e.x, e.y, angleToPlayer - 0.14, 3.8, "#f59e0b");
          fireEnemyShot(e.x, e.y, angleToPlayer + 0.14, 3.8, "#f59e0b");
          e.shootCooldown = 92;
        } else if (e.type === "rapid") {
          fireEnemyShot(e.x, e.y, angleToPlayer, 4.7, "#f43f5e");
          e.shootCooldown = 54;
        } else {
          fireEnemyShot(e.x, e.y, angleToPlayer, 4.0, "#fb7185");
          e.shootCooldown = 76;
        }
      }

      if (Math.hypot(e.x - player.x, e.y - player.y) < e.radius + player.radius) {
        state.battery = Math.max(0, state.battery - 10);
        spawnBurst(e.x, e.y, "#fb7185", 10);
        enemies.splice(i, 1);
        updateHud();
      }
    }
  }

  for (let i = projectiles.length - 1; i >= 0; i--) {
    const p = projectiles[i];
    p.x += p.vx;
    p.y += p.vy;
    p.life -= 1;

    let hit = false;
    for (const box of obstacles) {
      if (circleHitsBox(p.x, p.y, 4, box)) {
        spawnBurst(p.x, p.y, "#cbd5e1", 5);
        hit = true;
        break;
      }
    }

    if (!hit) {
      for (let c = camels.length - 1; c >= 0; c--) {
        const cam = camels[c];
        if (Math.hypot(p.x - cam.x, p.y - cam.y) < cam.radius + 6) {
          cam.hp -= 1;
          spawnBurst(p.x, p.y, "#fbbf24", 8);
          if (cam.hp <= 0) {
            state.coins += 8;
            spawnBurst(cam.x, cam.y, "#f59e0b", 14);
            camels.splice(c, 1);
            updateHud();
          }
          hit = true;
          break;
        }
      }
    }

    if (!hit && state.boss && Math.hypot(p.x - state.boss.x, p.y - state.boss.y) < state.boss.radius + 6) {
      state.boss.hp -= 1;
      spawnBurst(p.x, p.y, "#fbbf24", 10);
      hit = true;
      if (state.boss.hp <= 0) {
        state.coins += 50;
        state.score += 200;
        spawnBurst(state.boss.x, state.boss.y, "#fbbf24", 32);
        state.boss = null;
        updateHud();
        advanceLevel();
      }
    }

    if (!hit && !state.boss) {
      for (let j = enemies.length - 1; j >= 0; j--) {
        const e = enemies[j];
        if (Math.hypot(p.x - e.x, p.y - e.y) < e.radius + 7) {
          e.hp -= 1;
          spawnBurst(p.x, p.y, p.color, 9);
          if (e.hp <= 0) {
            state.coins += 6;
            spawnBurst(e.x, e.y, "#fbbf24", 15);
            enemies.splice(j, 1);
            updateHud();
          }
          hit = true;
          break;
        }
      }
    }

    if (hit || p.life <= 0 || p.x < -20 || p.x > w + 20 || p.y < -20 || p.y > h + 20) {
      projectiles.splice(i, 1);
    }
  }

  for (let i = enemyProjectiles.length - 1; i >= 0; i--) {
    const ep = enemyProjectiles[i];
    ep.x += ep.vx;
    ep.y += ep.vy;
    ep.life -= 1;

    let blocked = false;
    for (const box of obstacles) {
      if (circleHitsBox(ep.x, ep.y, 4, box)) {
        spawnBurst(ep.x, ep.y, "#94a3b8", 4);
        blocked = true;
        break;
      }
    }

    if (!blocked && Math.hypot(ep.x - player.x, ep.y - player.y) < player.radius + 4) {
      state.battery = Math.max(0, state.battery - 10);
      spawnBurst(ep.x, ep.y, "#f43f5e", 12);
      blocked = true;
      updateHud();
    }

    if (blocked || ep.life <= 0 || ep.x < -20 || ep.x > w + 20 || ep.y < -20 || ep.y > h + 20) {
      enemyProjectiles.splice(i, 1);
    }
  }

  for (let i = particles.length - 1; i >= 0; i--) {
    const pt = particles[i];
    pt.x += pt.vx;
    pt.y += pt.vy;
    pt.vx *= 0.96;
    pt.vy *= 0.96;
    pt.life -= 1;
    if (pt.life <= 0) {
      particles.splice(i, 1);
    }
  }
}

function drawArenaGround(w, h) {
  if (!ctx) return;
  const g = ctx.createLinearGradient(0, 0, 0, h);

  if (state.theme === "zoo") {
    g.addColorStop(0, "#14532d");
    g.addColorStop(1, "#052e16");
  } else if (state.theme === "mall") {
    g.addColorStop(0, "#312e81");
    g.addColorStop(1, "#1e1b4b");
  } else if (state.theme === "antarctica") {
    g.addColorStop(0, "#0c4a6e");
    g.addColorStop(1, "#082f49");
  } else if (state.theme === "desert") {
    g.addColorStop(0, "#78350f");
    g.addColorStop(1, "#451a03");
  } else {
    g.addColorStop(0, "#1e293b");
    g.addColorStop(1, "#090d16");
  }

  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);

  ctx.strokeStyle = "rgba(255, 255, 255, 0.07)";
  ctx.lineWidth = 1;
  for (let x = 0; x <= w; x += 40) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, h);
    ctx.stroke();
  }
  for (let y = 0; y <= h; y += 40) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(w, y);
    ctx.stroke();
  }
}

function drawObstacle25D(box) {
  if (!ctx) return;
  const h3 = box.height3d;

  ctx.fillStyle = "rgba(2, 6, 23, 0.58)";
  ctx.fillRect(box.x + 7, box.y + h3 + 5, box.w, box.h);

  let sideColor = "#1e293b";
  let topColor = "#475569";
  let borderColor = "#94a3b8";

  if (box.kind === "enclosure" || box.kind === "habitat") {
    sideColor = "#14532d";
    topColor = box.kind === "habitat" ? "#15803d" : "#22c55e";
    borderColor = "#86efac";
  } else if (box.kind === "shop") {
    sideColor = "#4c1d95";
    topColor = "#7c3aed";
    borderColor = "#ddd6fe";
  } else if (box.kind === "icewall") {
    sideColor = "#0369a1";
    topColor = "#38bdf8";
    borderColor = "#e0f2fe";
  } else if (box.kind === "tent") {
    sideColor = "#92400e";
    topColor = "#d97706";
    borderColor = "#fde68a";
  }

  ctx.fillStyle = sideColor;
  ctx.fillRect(box.x, box.y + box.h, box.w, h3);

  ctx.fillStyle = topColor;
  ctx.fillRect(box.x, box.y, box.w, box.h);

  ctx.strokeStyle = borderColor;
  ctx.lineWidth = 1.5;
  ctx.strokeRect(box.x, box.y, box.w, box.h);
}

function drawFallingTiles() {
  if (!ctx) return;
  for (const tile of fallingTiles) {
    if (tile.state === "fallen") {
      ctx.save();
      ctx.strokeStyle = "rgba(186, 230, 253, 0.35)";
      ctx.setLineDash([5, 5]);
      ctx.strokeRect(tile.x, tile.y, tile.w, tile.h);
      ctx.restore();
      continue;
    }

    ctx.save();
    ctx.fillStyle = tile.state === "cracking" ? "rgba(251, 113, 133, 0.55)" : "rgba(125, 211, 252, 0.38)";
    ctx.fillRect(tile.x, tile.y, tile.w, tile.h);
    ctx.strokeStyle = tile.state === "cracking" ? "#fb7185" : "#bae6fd";
    ctx.lineWidth = 1.5;
    ctx.strokeRect(tile.x, tile.y, tile.w, tile.h);
    ctx.restore();
  }
}

function drawCamels() {
  if (!ctx) return;
  for (const cam of camels) {
    ctx.save();
    ctx.fillStyle = "rgba(2, 6, 23, 0.5)";
    ctx.beginPath();
    ctx.ellipse(cam.x, cam.y + 6, cam.radius, cam.radius * 0.55, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#d97706";
    ctx.strokeStyle = "#fde68a";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(cam.x, cam.y - 6, cam.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "#fffbeb";
    ctx.font = "bold 10px sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("גמל", cam.x, cam.y - 6);
    ctx.restore();
  }
}

function drawPadCircle(pad, fillColor, strokeColor, label) {
  if (!ctx) return;
  ctx.save();
  ctx.fillStyle = fillColor;
  ctx.strokeStyle = strokeColor;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(pad.x, pad.y, pad.radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = "#f8fafc";
  ctx.font = "bold 11px sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(label, pad.x, pad.y);
  ctx.restore();
}

function drawRobot25D(x, y, radius, aimAngle, palette, isEnemy = false) {
  if (!ctx) return;
  const lift = 8;

  ctx.fillStyle = "rgba(2, 6, 23, 0.55)";
  ctx.beginPath();
  ctx.ellipse(x, y + 6, radius * 0.95, radius * 0.55, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  ctx.shadowColor = palette.glow;
  ctx.shadowBlur = isEnemy ? 12 : 18;

  ctx.fillStyle = palette.side;
  ctx.beginPath();
  ctx.arc(x, y - lift + 5, radius, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = palette.top;
  ctx.beginPath();
  ctx.arc(x, y - lift, radius * 0.92, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = "#f8fafc";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(x, y - lift);
  ctx.lineTo(x + Math.cos(aimAngle) * (radius + 9), y - lift + Math.sin(aimAngle) * (radius + 9));
  ctx.stroke();

  ctx.restore();
}

function drawScene() {
  if (!ctx || !el.canvas) return;
  const w = el.canvas.width;
  const h = el.canvas.height;
  const palette = skins[state.skin] || skins.cyan;

  drawArenaGround(w, h);
  drawFallingTiles();
  drawPadCircle(startPad, "rgba(56, 189, 248, 0.16)", "#38bdf8", "התחלה");
  if (!state.boss) {
    drawPadCircle(exitPad, "rgba(34, 197, 94, 0.24)", "#22c55e", "יעד");
  }

  for (const box of obstacles) {
    drawObstacle25D(box);
  }

  drawCamels();

  for (const e of enemies) {
    const ang = Math.atan2(player.y - e.y, player.x - e.x);
    const botPalette =
      e.type === "burst"
        ? { top: "#fbbf24", side: "#b45309", glow: "#f59e0b" }
        : e.type === "rapid"
          ? { top: "#f472b6", side: "#be185d", glow: "#ec4899" }
          : { top: "#fb7185", side: "#be123c", glow: "#f43f5e" };
    drawRobot25D(e.x, e.y, e.radius, ang, botPalette, true);
  }

  if (state.boss) {
    const ang = Math.atan2(player.y - state.boss.y, player.x - state.boss.x);
    drawRobot25D(
      state.boss.x,
      state.boss.y,
      state.boss.radius,
      ang,
      { top: "#f59e0b", side: "#9f1239", glow: "#fb7185" },
      true
    );

    const hpW = Math.min(260, w * 0.55);
    const hpX = (w - hpW) * 0.5;
    const hpY = 14;
    ctx.fillStyle = "rgba(15, 23, 42, 0.85)";
    ctx.fillRect(hpX, hpY, hpW, 11);
    ctx.fillStyle = "#f43f5e";
    ctx.fillRect(hpX, hpY, hpW * Math.max(0, state.boss.hp / state.boss.maxHp), 11);
  }

  drawRobot25D(player.x, player.y, player.radius, player.aimAngle, palette, false);

  for (const p of projectiles) {
    ctx.save();
    ctx.shadowColor = p.color;
    ctx.shadowBlur = 12;
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.arc(p.x, p.y - 6, 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  for (const ep of enemyProjectiles) {
    ctx.save();
    ctx.shadowColor = ep.color;
    ctx.shadowBlur = 12;
    ctx.fillStyle = ep.color;
    ctx.beginPath();
    ctx.arc(ep.x, ep.y - 6, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  for (const pt of particles) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
    ctx.fillStyle = pt.color;
    ctx.beginPath();
    ctx.arc(pt.x, pt.y - 6, 3.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  const barX = 24;
  const barY = h - 18;
  const barW = Math.max(120, w - 48);
  ctx.fillStyle = "rgba(15, 23, 42, 0.8)";
  ctx.fillRect(barX, barY, barW, 8);
  ctx.fillStyle = "#22c55e";
  ctx.fillRect(barX, barY, barW * Math.max(0, Math.min(1, state.battery / Math.max(1, state.maxBattery))), 8);
}

function renderShop() {
  if (!el.shopItems) return;
  el.shopItems.innerHTML = "";
  shopCatalog.forEach((item) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.textContent = `${item.name} — ${item.cost} כסף`;
    btn.addEventListener("click", () => {
      if (state.coins < item.cost) {
        alert("אין מספיק כסף!");
        return;
      }
      state.coins -= item.cost;
      item.action();
      updateHud();
      renderShop();
    });
    el.shopItems.appendChild(btn);
  });
}

function loop() {
  updateSimulation();
  drawScene();
  requestAnimationFrame(loop);
}

if (el.shootBtn) el.shootBtn.addEventListener("click", shoot);

if (el.canvas) {
  el.canvas.addEventListener("mousemove", (event) => {
    const rect = el.canvas.getBoundingClientRect();
    const mx = event.clientX - rect.left;
    const my = event.clientY - rect.top;
    player.aimAngle = Math.atan2(my - (player.y - 8), mx - player.x);
  });
}

document.addEventListener("keydown", (event) => {
  keys[event.code] = true;
  if (event.code === "Space") {
    event.preventDefault();
    shoot();
  }
});

document.addEventListener("keyup", (event) => {
  keys[event.code] = false;
});

if (el.shopBtn && el.shopPanel) {
  el.shopBtn.addEventListener("click", () => {
    renderShop();
    el.shopPanel.classList.remove("hidden");
    el.shopPanel.style.display = "block";
  });
}
if (el.closeShopBtn && el.shopPanel) {
  el.closeShopBtn.addEventListener("click", () => {
    el.shopPanel.classList.add("hidden");
    el.shopPanel.style.display = "none";
  });
}

window.addEventListener("resize", resizeCanvas);
configureLevel(1);
resizeCanvas();
loop();
