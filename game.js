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
    name: "סקין רובוט פלזמה",
    cost: 25,
    action: () => {
      state.skin = "plasma";
    }
  },
  {
    id: "skin-emerald",
    name: "סקין רובוט אמרלד",
    cost: 25,
    action: () => {
      state.skin = "emerald";
    }
  }
];

const player = {
  x: 70,
  y: 220,
  speed: 4.4,
  radius: 16,
  aimAngle: 0
};

const startPad = { x: 70, y: 220, radius: 34 };
const exitPad = { x: 720, y: 220, radius: 36 };

const keys = {};
const walls = [];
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

function buildLevelLayout(w, h, lvl) {
  const rand = seededRandom(lvl * 7919 + 101);
  startPad.x = Math.max(54, Math.min(95, w * 0.1));
  startPad.y = h * 0.5;

  exitPad.x = Math.min(w - 64, Math.max(w - 110, w * 0.9));
  exitPad.y = (0.25 + rand() * 0.5) * h;

  player.x = startPad.x;
  player.y = startPad.y;

  walls.length = 0;
  const wallCount = Math.min(10, 3 + (lvl % 6) + Math.floor(lvl / 4));
  const minX = startPad.x + 85;
  const maxX = exitPad.x - 95;

  for (let i = 0; i < wallCount; i++) {
    const ww = 30 + Math.floor(rand() * 58);
    const wh = 28 + Math.floor(rand() * 64);
    const wx = minX + rand() * Math.max(40, maxX - minX - ww);
    const wy = 32 + rand() * Math.max(40, h - 64 - wh);
    const h3 = 16 + Math.floor(rand() * 14);

    const candidate = { x: wx, y: wy, w: ww, h: wh, height3d: h3 };
    if (
      circleHitsWall(startPad.x, startPad.y, startPad.radius + 18, candidate) ||
      circleHitsWall(exitPad.x, exitPad.y, exitPad.radius + 18, candidate)
    ) {
      continue;
    }
    walls.push(candidate);
  }
}

function spawnBotsForLevel(w, h, lvl) {
  enemies.length = 0;
  enemyProjectiles.length = 0;

  if (lvl % 10 === 0) {
    const maxHp = 16 + lvl * 2;
    state.boss = {
      name: `בוס יחידה ${lvl}`,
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
    resolveWallCollisions(enemy);
    enemies.push(enemy);
  }
}

function configureLevel(lvl) {
  state.level = lvl;
  state.maxBattery = 100 + (lvl - 1) * 10;
  state.battery = state.maxBattery;

  if (el.canvas) {
    buildLevelLayout(el.canvas.width, el.canvas.height, lvl);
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
    buildLevelLayout(width, height, state.level);
    spawnBotsForLevel(width, height, state.level);
  }
}

function circleHitsWall(cx, cy, r, wall) {
  const closestX = Math.max(wall.x, Math.min(cx, wall.x + wall.w));
  const closestY = Math.max(wall.y, Math.min(cy, wall.y + wall.h));
  const dx = cx - closestX;
  const dy = cy - closestY;
  return dx * dx + dy * dy < r * r;
}

function resolveWallCollisions(entity) {
  for (const wall of walls) {
    if (!circleHitsWall(entity.x, entity.y, entity.radius, wall)) continue;
    const closestX = Math.max(wall.x, Math.min(entity.x, wall.x + wall.w));
    const closestY = Math.max(wall.y, Math.min(entity.y, wall.y + wall.h));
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
  resolveWallCollisions(player);

  if (moveX !== 0 || moveY !== 0) {
    player.aimAngle = Math.atan2(moveY, moveX);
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
    resolveWallCollisions(state.boss);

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
      resolveWallCollisions(e);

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
    for (const wall of walls) {
      if (circleHitsWall(p.x, p.y, 4, wall)) {
        spawnBurst(p.x, p.y, "#94a3b8", 5);
        hit = true;
        break;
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
    for (const wall of walls) {
      if (circleHitsWall(ep.x, ep.y, 4, wall)) {
        spawnBurst(ep.x, ep.y, "#64748b", 4);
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

function drawWall3D(wall) {
  if (!ctx) return;
  const h3 = wall.height3d;

  ctx.fillStyle = "rgba(2, 6, 23, 0.55)";
  ctx.fillRect(wall.x + 6, wall.y + h3 + 5, wall.w, wall.h);

  ctx.fillStyle = "#1e293b";
  ctx.fillRect(wall.x, wall.y + wall.h, wall.w, h3);

  const topGrad = ctx.createLinearGradient(wall.x, wall.y, wall.x, wall.y + wall.h);
  topGrad.addColorStop(0, "#64748b");
  topGrad.addColorStop(1, "#334155");
  ctx.fillStyle = topGrad;
  ctx.fillRect(wall.x, wall.y, wall.w, wall.h);

  ctx.strokeStyle = "#94a3b8";
  ctx.lineWidth = 1.5;
  ctx.strokeRect(wall.x, wall.y, wall.w, wall.h);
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

  const floorGrad = ctx.createLinearGradient(0, 0, 0, h);
  floorGrad.addColorStop(0, "#1e293b");
  floorGrad.addColorStop(0.5, "#0f172a");
  floorGrad.addColorStop(1, "#090d16");
  ctx.fillStyle = floorGrad;
  ctx.fillRect(0, 0, w, h);

  ctx.strokeStyle = "rgba(148, 163, 184, 0.12)";
  ctx.lineWidth = 1;
  const step = 40;
  for (let x = 0; x <= w; x += step) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, h);
    ctx.stroke();
  }
  for (let y = 0; y <= h; y += step) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(w, y);
    ctx.stroke();
  }

  drawPadCircle(startPad, "rgba(56, 189, 248, 0.16)", "#38bdf8", "התחלה");
  if (!state.boss) {
    drawPadCircle(exitPad, "rgba(34, 197, 94, 0.24)", "#22c55e", "יעד");
  }

  for (const wall of walls) {
    drawWall3D(wall);
  }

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
