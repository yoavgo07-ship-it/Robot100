const state = {
  battery: 100,
  level: 1,
  maxLevel: 1000,
  coins: 0,
  score: 0,
  energyDrainPerShot: 5,
  coinGainPerShot: 10,
  scorePerShot: 15,
  skin: "cyan",
  fireBoost: 0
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
  cyan: { primary: "#38bdf8", secondary: "#818cf8", glow: "#22d3ee" },
  plasma: { primary: "#c084fc", secondary: "#f472b6", glow: "#e879f9" },
  emerald: { primary: "#34d399", secondary: "#2dd4bf", glow: "#10b981" }
};

const shopCatalog = [
  {
    id: "charge",
    name: "טעינת סוללה (+40% אנרגיה)",
    cost: 15,
    action: () => {
      state.battery = Math.min(100, state.battery + 40);
    }
  },
  {
    id: "overdrive",
    name: "שדרוג ליבה (+5 מטבעות לירייה)",
    cost: 30,
    action: () => {
      state.coinGainPerShot += 5;
      state.fireBoost += 1;
    }
  },
  {
    id: "skin-plasma",
    name: "סקין פלזמה סגול-ניאון",
    cost: 25,
    action: () => {
      state.skin = "plasma";
    }
  },
  {
    id: "skin-emerald",
    name: "סקין אמרלד ירוק-טק",
    cost: 25,
    action: () => {
      state.skin = "emerald";
    }
  }
];

const enemies = [];
const projectiles = [];
const particles = [];
let spawnTimer = 0;

function resizeCanvas() {
  if (!el.canvas || !ctx) return;
  const rect = el.canvas.getBoundingClientRect();
  const width = Math.max(320, Math.floor(rect.width || el.canvas.width || 800));
  const height = Math.max(240, Math.floor(rect.height || el.canvas.height || 450));
  if (el.canvas.width !== width || el.canvas.height !== height) {
    el.canvas.width = width;
    el.canvas.height = height;
  }
}

function updateHud() {
  if (el.battery) el.battery.textContent = `${Math.max(0, Math.round(state.battery))}%`;
  if (el.level) el.level.textContent = `${state.level}`;
  if (el.coins) el.coins.textContent = `${state.coins}`;
}

function spawnEnemy() {
  if (!el.canvas) return;
  const w = el.canvas.width;
  const h = el.canvas.height;
  const side = Math.floor(Math.random() * 3);
  let x = w + 20;
  let y = 50 + Math.random() * Math.max(60, h - 120);

  if (side === 1) {
    x = Math.random() * w;
    y = -20;
  } else if (side === 2) {
    x = -20;
    y = 50 + Math.random() * Math.max(60, h - 120);
  }

  enemies.push({
    x,
    y,
    radius: 14 + Math.random() * 6,
    speed: 1.1 + Math.min(2.2, state.level * 0.08) + Math.random() * 0.6,
    hp: 1 + Math.floor(state.level / 4)
  });
}

function spawnBurst(x, y, color, count = 14) {
  for (let i = 0; i < count; i++) {
    const angle = (Math.PI * 2 * i) / count + Math.random() * 0.4;
    const speed = 1.5 + Math.random() * 4;
    particles.push({
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      life: 24 + Math.random() * 12,
      maxLife: 36,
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

  if (state.level < state.maxLevel && state.coins % 50 === 0) {
    state.level += 1;
  }

  const palette = skins[state.skin] || skins.cyan;
  const robotX = el.canvas.width * 0.5;
  const robotY = el.canvas.height * 0.52;

  let target = enemies[0];
  let bestDist = Infinity;
  for (const e of enemies) {
    const d = Math.hypot(e.x - robotX, e.y - robotY);
    if (d < bestDist) {
      bestDist = d;
      target = e;
    }
  }

  const angle = target
    ? Math.atan2(target.y - robotY, target.x - robotX)
    : -Math.PI / 2;

  const shotsCount = 1 + Math.min(2, Math.floor(state.fireBoost / 2));
  for (let i = 0; i < shotsCount; i++) {
    const spread = (i - (shotsCount - 1) / 2) * 0.14;
    projectiles.push({
      x: robotX + Math.cos(angle + spread) * 26,
      y: robotY + Math.sin(angle + spread) * 26,
      vx: Math.cos(angle + spread) * 8.5,
      vy: Math.sin(angle + spread) * 8.5,
      color: palette.glow,
      life: 65
    });
  }

  spawnBurst(
    robotX + Math.cos(angle) * 24,
    robotY + Math.sin(angle) * 24,
    palette.primary,
    8
  );

  updateHud();
}

function updateSimulation() {
  if (!el.canvas) return;
  resizeCanvas();
  const w = el.canvas.width;
  const h = el.canvas.height;
  const robotX = w * 0.5;
  const robotY = h * 0.52;

  spawnTimer += 1;
  const targetEnemies = Math.min(8, 2 + Math.floor(state.level / 2));
  if (enemies.length < targetEnemies && spawnTimer >= 45) {
    spawnEnemy();
    spawnTimer = 0;
  }

  for (let i = enemies.length - 1; i >= 0; i--) {
    const e = enemies[i];
    const angle = Math.atan2(robotY - e.y, robotX - e.x);
    e.x += Math.cos(angle) * e.speed;
    e.y += Math.sin(angle) * e.speed;

    if (Math.hypot(e.x - robotX, e.y - robotY) < e.radius + 22) {
      state.battery = Math.max(0, state.battery - 2);
      spawnBurst(e.x, e.y, "#fb7185", 10);
      enemies.splice(i, 1);
      updateHud();
    }
  }

  for (let i = projectiles.length - 1; i >= 0; i--) {
    const p = projectiles[i];
    p.x += p.vx;
    p.y += p.vy;
    p.life -= 1;

    let hit = false;
    for (let j = enemies.length - 1; j >= 0; j--) {
      const e = enemies[j];
      if (Math.hypot(p.x - e.x, p.y - e.y) < e.radius + 8) {
        e.hp -= 1;
        spawnBurst(p.x, p.y, p.color, 12);
        if (e.hp <= 0) {
          state.coins += 5;
          spawnBurst(e.x, e.y, "#fbbf24", 18);
          enemies.splice(j, 1);
          updateHud();
        }
        hit = true;
        break;
      }
    }

    if (hit || p.life <= 0 || p.x < -30 || p.x > w + 30 || p.y < -30 || p.y > h + 30) {
      projectiles.splice(i, 1);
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

function drawScene() {
  if (!ctx || !el.canvas) return;
  const w = el.canvas.width;
  const h = el.canvas.height;
  const palette = skins[state.skin] || skins.cyan;

  const bgGrad = ctx.createLinearGradient(0, 0, w, h);
  bgGrad.addColorStop(0, "#070b19");
  bgGrad.addColorStop(0.55, "#0f172a");
  bgGrad.addColorStop(1, "#1e1b4b");
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, w, h);

  ctx.strokeStyle = "rgba(148, 163, 184, 0.08)";
  ctx.lineWidth = 1;
  const gridSize = 36;
  for (let x = 0; x <= w; x += gridSize) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, h);
    ctx.stroke();
  }
  for (let y = 0; y <= h; y += gridSize) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(w, y);
    ctx.stroke();
  }

  const robotX = w * 0.5;
  const robotY = h * 0.52;

  ctx.save();
  ctx.shadowColor = palette.glow;
  ctx.shadowBlur = 22;

  const orbGrad = ctx.createRadialGradient(robotX, robotY, 4, robotX, robotY, 26);
  orbGrad.addColorStop(0, "#ffffff");
  orbGrad.addColorStop(0.45, palette.primary);
  orbGrad.addColorStop(1, palette.secondary);
  ctx.fillStyle = orbGrad;
  ctx.beginPath();
  ctx.arc(robotX, robotY, 22, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = palette.glow;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(robotX, robotY, 30, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  for (const e of enemies) {
    ctx.save();
    ctx.shadowColor = "#f43f5e";
    ctx.shadowBlur = 14;
    const eGrad = ctx.createRadialGradient(e.x, e.y, 2, e.x, e.y, e.radius);
    eGrad.addColorStop(0, "#fda4af");
    eGrad.addColorStop(0.6, "#f43f5e");
    eGrad.addColorStop(1, "#881337");
    ctx.fillStyle = eGrad;
    ctx.beginPath();
    ctx.arc(e.x, e.y, e.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  for (const p of projectiles) {
    ctx.save();
    ctx.shadowColor = p.color;
    ctx.shadowBlur = 14;
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.arc(p.x, p.y, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  for (const pt of particles) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
    ctx.fillStyle = pt.color;
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, 3.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  const barX = 24;
  const barY = h - 24;
  const barW = Math.max(120, w - 48);
  ctx.fillStyle = "rgba(15, 23, 42, 0.75)";
  ctx.fillRect(barX, barY, barW, 10);

  const fillW = Math.max(0, (state.battery / 100) * barW);
  const battGrad = ctx.createLinearGradient(barX, barY, barX + fillW, barY);
  battGrad.addColorStop(0, "#22d3ee");
  battGrad.addColorStop(1, "#a855f7");
  ctx.fillStyle = battGrad;
  ctx.fillRect(barX, barY, fillW, 10);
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
document.addEventListener("keydown", (event) => {
  if (event.code === "Space") {
    event.preventDefault();
    shoot();
  }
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
updateHud();
resizeCanvas();
loop();
