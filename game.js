// Nilai utama yang enak diubah untuk mencoba feel permainan.
const CONFIG = {
  worldWidth: 5200,
  worldHeight: 3800,
  playerSpeed: 235,
  dodgeSpeed: 510,
  dodgeDuration: 0.28,
  dodgeCost: 28,
  attackCost: 20,
  attackDamage: 42,
  attackRange: 78,
  playerMaxHealth: 100,
  playerMaxStamina: 100,
  staminaRegen: 28,
  enemyMaxHealth: 84,
  enemyDamage: 17,
  enemyNoticeRange: 330,
  enemyAttackRange: 88,
};

const canvas = document.querySelector("#game");
const ctx = canvas.getContext("2d");
const healthFill = document.querySelector("#health-fill");
const staminaFill = document.querySelector("#stamina-fill");
const healthText = document.querySelector("#health-text");
const staminaText = document.querySelector("#stamina-text");
const soulsText = document.querySelector("#souls-text");
const prompt = document.querySelector("#prompt");
const toast = document.querySelector("#toast");
const deathScreen = document.querySelector("#death-screen");
const areaName = document.querySelector("#area-name-text");

const keys = new Set();
const bonfires = [
  { x: 850, y: 820, radius: 34, name: "Perkemahan Tepi Hutan" },
  { x: 1880, y: 570, radius: 34, name: "Perapian Pemburu" },
  { x: 3080, y: 1390, radius: 34, name: "Pos Jembatan Tua" },
  { x: 4300, y: 930, radius: 34, name: "Halaman Reruntuhan" },
  { x: 4090, y: 2820, radius: 34, name: "Tebing Berlumut" },
  { x: 1240, y: 3040, radius: 34, name: "Rawa yang Sunyi" },
];
let activeBonfire = bonfires[0];
const player = {
  x: 850, y: 740, radius: 17,
  facingX: 0, facingY: -1,
  health: CONFIG.playerMaxHealth,
  stamina: CONFIG.playerMaxStamina,
  souls: 0,
  attackCooldown: 0,
  attackTimer: 0,
  attackHit: new Set(),
  dodgeTimer: 0,
  dodgeX: 0,
  dodgeY: -1,
  invulnerable: 0,
  dead: false,
};

const enemySpawns = [
  { x: 530, y: 540, name: "Pengembara Abu", health: CONFIG.enemyMaxHealth },
  { x: 1330, y: 1110, name: "Pengembara Abu", health: CONFIG.enemyMaxHealth },
  { x: 2100, y: 1050, name: "Penjaga Jalur", health: CONFIG.enemyMaxHealth },
  { x: 2720, y: 800, name: "Penjaga Jembatan", health: CONFIG.enemyMaxHealth + 36, boss: true },
  { x: 3340, y: 1560, name: "Pengembara Abu", health: CONFIG.enemyMaxHealth },
  { x: 4050, y: 1390, name: "Ksatria Reruntuhan", health: CONFIG.enemyMaxHealth + 36, boss: true },
  { x: 3620, y: 2440, name: "Pengembara Abu", health: CONFIG.enemyMaxHealth },
  { x: 2890, y: 2990, name: "Penjaga Rawa", health: CONFIG.enemyMaxHealth + 36, boss: true },
  { x: 1770, y: 2730, name: "Pengembara Abu", health: CONFIG.enemyMaxHealth },
  { x: 870, y: 2130, name: "Pengembara Abu", health: CONFIG.enemyMaxHealth },
];

const trail = [
  { x: 850, y: 820 }, { x: 1180, y: 930 }, { x: 1580, y: 860 },
  { x: 2040, y: 1040 }, { x: 2500, y: 1060 }, { x: 2950, y: 1270 },
  { x: 3370, y: 1640 }, { x: 3920, y: 1590 }, { x: 4300, y: 1200 },
  { x: 4530, y: 1760 }, { x: 4220, y: 2220 }, { x: 3730, y: 2510 },
  { x: 3220, y: 2470 }, { x: 2780, y: 2700 }, { x: 2280, y: 3020 },
  { x: 1700, y: 3270 }, { x: 1240, y: 3040 }, { x: 910, y: 2630 },
  { x: 850, y: 2050 }, { x: 850, y: 820 },
];
const creek = [
  { x: 2640, y: 0 }, { x: 2800, y: 430 }, { x: 2540, y: 850 },
  { x: 2600, y: 1190 }, { x: 2840, y: 1530 }, { x: 2710, y: 1930 },
  { x: 2650, y: 2290 }, { x: 2920, y: 2660 }, { x: 2810, y: 3110 },
  { x: 2980, y: 3800 },
];

function createEnemies() {
  return enemySpawns.map((spawn, index) => ({
    ...spawn,
    spawnX: spawn.x,
    spawnY: spawn.y,
    radius: spawn.boss ? 21 : 17,
    maxHealth: spawn.health,
    alive: true,
    state: "idle",
    timer: 0,
    attackCooldown: 0.5 + index * 0.35,
    hitFlash: 0,
  }));
}

let enemies = createEnemies();
let viewportWidth = 1;
let viewportHeight = 1;
let cameraX = 0;
let cameraY = 0;
let lastTime = 0;
let toastTimer = 0;
let hitStop = 0;
let elapsed = 0;
let particles = [];
let currentRegion = "";

function seededRandom(seed) {
  let value = seed >>> 0;
  return () => {
    value = (value * 1664525 + 1013904223) >>> 0;
    return value / 4294967296;
  };
}

function distanceToPath(x, y, points) {
  let nearest = Infinity;
  for (let i = 0; i < points.length - 1; i++) {
    const a = points[i], b = points[i + 1];
    const vx = b.x - a.x, vy = b.y - a.y;
    const t = clamp(((x - a.x) * vx + (y - a.y) * vy) / (vx * vx + vy * vy), 0, 1);
    nearest = Math.min(nearest, Math.hypot(x - (a.x + vx * t), y - (a.y + vy * t)));
  }
  return nearest;
}

function createScenery() {
  const random = seededRandom(47391);
  const trees = [];
  let attempts = 0;
  while (trees.length < 620 && attempts < 5000) {
    attempts++;
    const x = 70 + random() * (CONFIG.worldWidth - 140);
    const y = 70 + random() * (CONFIG.worldHeight - 140);
    if (distanceToPath(x, y, trail) < 105 || distanceToPath(x, y, creek) < 86) continue;
    if (bonfires.some((fire) => Math.hypot(x - fire.x, y - fire.y) < 112)) continue;
    trees.push({ x, y, size: 20 + random() * 18, hue: random(), lean: (random() - 0.5) * 7 });
  }
  const details = Array.from({ length: 1500 }, () => ({
    x: random() * CONFIG.worldWidth,
    y: random() * CONFIG.worldHeight,
    size: 1 + random() * 3,
    type: random(),
    angle: random() * Math.PI,
  }));
  return { trees, details };
}

const scenery = createScenery();

function getRegion(x, y) {
  if (y < 1250 && x < 1900) return "Rimba Arang";
  if (y < 1550 && x < 3600) return "Lembah Sungai";
  if (y < 1850 && x >= 3600) return "Reruntuhan Kerajaan";
  if (y < 2700 && x < 2100) return "Jalur Pemburu";
  if (y < 2700 && x < 3600) return "Jembatan Tua";
  if (y < 2700) return "Dataran Kelabu";
  if (x < 2200) return "Rawa Terlupakan";
  if (x < 3700) return "Tebing Lumut";
  return "Hutan Sunyi";
}

function resizeCanvas() {
  const rect = canvas.getBoundingClientRect();
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  viewportWidth = rect.width;
  viewportHeight = rect.height;
  canvas.width = Math.round(rect.width * dpr);
  canvas.height = Math.round(rect.height * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
new ResizeObserver(resizeCanvas).observe(canvas);

function distance(a, b) { return Math.hypot(a.x - b.x, a.y - b.y); }
function clamp(value, min, max) { return Math.max(min, Math.min(max, value)); }

function showToast(message) {
  toast.textContent = message;
  toast.classList.add("visible");
  toastTimer = 2;
}

function updateHud() {
  const hp = Math.max(0, player.health);
  healthFill.style.width = `${(hp / CONFIG.playerMaxHealth) * 100}%`;
  staminaFill.style.width = `${(player.stamina / CONFIG.playerMaxStamina) * 100}%`;
  healthText.textContent = `${Math.ceil(hp)} / ${CONFIG.playerMaxHealth}`;
  staminaText.textContent = `${Math.floor(player.stamina)} / ${CONFIG.playerMaxStamina}`;
  soulsText.textContent = String(player.souls);
}

function setFacing(x, y) {
  if (Math.hypot(x, y) < 0.01) return;
  const length = Math.hypot(x, y);
  player.facingX = x / length;
  player.facingY = y / length;
}

function moveActor(actor, dx, dy, radius) {
  actor.x = clamp(actor.x + dx, 38 + radius, CONFIG.worldWidth - 38 - radius);
  actor.y = clamp(actor.y + dy, 38 + radius, CONFIG.worldHeight - 38 - radius);
}

function startAttack() {
  if (player.dead || player.attackCooldown > 0 || player.dodgeTimer > 0) return;
  if (player.stamina < CONFIG.attackCost) {
    showToast("Stamina tidak cukup");
    return;
  }
  player.stamina -= CONFIG.attackCost;
  player.attackCooldown = 0.48;
  player.attackTimer = 0.2;
  player.attackHit = new Set();
  for (const enemy of enemies) {
    if (!enemy.alive) continue;
    const dx = enemy.x - player.x;
    const dy = enemy.y - player.y;
    const dist = Math.hypot(dx, dy);
    const dot = dist === 0 ? 1 : (dx * player.facingX + dy * player.facingY) / dist;
    if (dist <= CONFIG.attackRange + enemy.radius && dot > 0.12) {
      enemy.health -= CONFIG.attackDamage;
      enemy.hitFlash = 0.13;
      enemy.state = "stagger";
      enemy.timer = 0.22;
      const push = enemy.boss ? 13 : 24;
      moveActor(enemy, (dx / (dist || 1)) * push, (dy / (dist || 1)) * push, enemy.radius);
      player.attackHit.add(enemy);
      particles.push({ x: enemy.x, y: enemy.y, life: 0.2, maxLife: 0.2, color: "#e4be83", count: 5 });
      hitStop = 0.045;
      if (enemy.health <= 0) {
        enemy.alive = false;
        player.souls += enemy.boss ? 120 : 60;
        showToast(`${enemy.name} tumbang · +${enemy.boss ? 120 : 60} jiwa`);
      }
    }
  }
  updateHud();
}

function startDodge() {
  if (player.dead || player.dodgeTimer > 0 || player.stamina < CONFIG.dodgeCost) {
    if (!player.dead && player.stamina < CONFIG.dodgeCost) showToast("Stamina tidak cukup");
    return;
  }
  player.stamina -= CONFIG.dodgeCost;
  player.dodgeTimer = CONFIG.dodgeDuration;
  player.invulnerable = CONFIG.dodgeDuration + 0.08;
  let dx = Number(keys.has("d") || keys.has("arrowright")) - Number(keys.has("a") || keys.has("arrowleft"));
  let dy = Number(keys.has("s") || keys.has("arrowdown")) - Number(keys.has("w") || keys.has("arrowup"));
  if (dx === 0 && dy === 0) { dx = player.facingX; dy = player.facingY; }
  const length = Math.hypot(dx, dy) || 1;
  player.dodgeX = dx / length;
  player.dodgeY = dy / length;
  setFacing(dx, dy);
}

function useBonfire() {
  if (player.dead) return;
  const fire = bonfires.reduce((nearest, candidate) =>
    distance(player, candidate) < distance(player, nearest) ? candidate : nearest, bonfires[0]);
  if (distance(player, fire) > 100) return;
  activeBonfire = fire;
  player.health = CONFIG.playerMaxHealth;
  player.stamina = CONFIG.playerMaxStamina;
  player.x = fire.x;
  player.y = fire.y - 62;
  enemies = createEnemies();
  particles = [];
  showToast("Api unggun menyala kembali · musuh terbangun");
  updateHud();
}

function die() {
  player.dead = true;
  deathScreen.hidden = false;
  showToast("Jiwamu kembali ke api unggun");
}

function respawn() {
  player.dead = false;
  deathScreen.hidden = true;
  player.health = CONFIG.playerMaxHealth;
  player.stamina = CONFIG.playerMaxStamina;
  player.x = activeBonfire.x;
  player.y = activeBonfire.y - 62;
  player.invulnerable = 1;
  player.attackCooldown = 0;
  player.attackTimer = 0;
  enemies = createEnemies();
  updateHud();
  showToast("Kamu kembali dari api unggun");
}

window.addEventListener("keydown", (event) => {
  const key = event.key.toLowerCase();
  if ([" ", "arrowup", "arrowdown", "arrowleft", "arrowright"].includes(key)) event.preventDefault();
  keys.add(key);
  if (event.repeat) return;
  if (key === "j" || key === " ") startAttack();
  if (key === "shift") startDodge();
  if (key === "e") useBonfire();
  if (key === "enter" && player.dead) respawn();
});
window.addEventListener("keyup", (event) => keys.delete(event.key.toLowerCase()));
window.addEventListener("blur", () => keys.clear());
document.querySelector("#respawn-button").addEventListener("click", respawn);

function update(dt) {
  elapsed += dt;
  if (toastTimer > 0) {
    toastTimer -= dt;
    if (toastTimer <= 0) toast.classList.remove("visible");
  }
  if (player.dead) return;

  player.attackCooldown = Math.max(0, player.attackCooldown - dt);
  player.attackTimer = Math.max(0, player.attackTimer - dt);
  player.dodgeTimer = Math.max(0, player.dodgeTimer - dt);
  player.invulnerable = Math.max(0, player.invulnerable - dt);
  player.stamina = Math.min(CONFIG.playerMaxStamina, player.stamina + CONFIG.staminaRegen * dt);

  let dx = Number(keys.has("d") || keys.has("arrowright")) - Number(keys.has("a") || keys.has("arrowleft"));
  let dy = Number(keys.has("s") || keys.has("arrowdown")) - Number(keys.has("w") || keys.has("arrowup"));
  const length = Math.hypot(dx, dy);
  if (length > 0) {
    dx /= length;
    dy /= length;
    if (player.dodgeTimer <= 0) setFacing(dx, dy);
    const speed = player.dodgeTimer > 0 ? CONFIG.dodgeSpeed : CONFIG.playerSpeed;
    const moveX = player.dodgeTimer > 0 ? player.dodgeX : dx;
    const moveY = player.dodgeTimer > 0 ? player.dodgeY : dy;
    moveActor(player, moveX * speed * dt, moveY * speed * dt, player.radius);
  } else if (player.dodgeTimer > 0) {
    moveActor(player, player.dodgeX * CONFIG.dodgeSpeed * dt, player.dodgeY * CONFIG.dodgeSpeed * dt, player.radius);
  }

  for (const enemy of enemies) {
    if (!enemy.alive) continue;
    enemy.hitFlash = Math.max(0, enemy.hitFlash - dt);
    enemy.attackCooldown = Math.max(0, enemy.attackCooldown - dt);
    const dist = distance(enemy, player);
    if (enemy.state === "stagger") {
      enemy.timer -= dt;
      if (enemy.timer <= 0) enemy.state = dist < CONFIG.enemyNoticeRange ? "pursue" : "idle";
      continue;
    }
    if (enemy.state === "windup") {
      enemy.timer -= dt;
      if (enemy.timer <= 0) {
        enemy.state = "attack";
        enemy.timer = 0.2;
        const inRange = distance(enemy, player) < CONFIG.enemyAttackRange + player.radius;
        if (inRange && player.invulnerable <= 0) {
          player.health = Math.max(0, player.health - CONFIG.enemyDamage);
          player.invulnerable = 0.45;
          player.x += (player.x - enemy.x) / (dist || 1) * 22;
          player.y += (player.y - enemy.y) / (dist || 1) * 22;
          particles.push({ x: player.x, y: player.y, life: 0.25, maxLife: 0.25, color: "#cf6657", count: 6 });
          updateHud();
          if (player.health <= 0) die();
        } else if (inRange) {
          particles.push({ x: player.x, y: player.y, life: 0.18, maxLife: 0.18, color: "#e3dfb8", count: 3 });
        }
      }
      continue;
    }
    if (enemy.state === "attack") {
      enemy.timer -= dt;
      if (enemy.timer <= 0) {
        enemy.state = "recover";
        enemy.timer = 0.62;
        enemy.attackCooldown = 0.45;
      }
      continue;
    }
    if (enemy.state === "recover") {
      enemy.timer -= dt;
      if (enemy.timer <= 0) enemy.state = "pursue";
      continue;
    }
    if (dist < CONFIG.enemyNoticeRange) {
      enemy.state = "pursue";
      if (dist > CONFIG.enemyAttackRange) {
        const vx = (player.x - enemy.x) / (dist || 1);
        const vy = (player.y - enemy.y) / (dist || 1);
        enemy.x += vx * (enemy.boss ? 93 : 108) * dt;
        enemy.y += vy * (enemy.boss ? 93 : 108) * dt;
      } else if (enemy.attackCooldown <= 0) {
        enemy.state = "windup";
        enemy.timer = enemy.boss ? 0.78 : 0.58;
      }
    } else {
      enemy.state = "idle";
    }
  }

  for (const particle of particles) particle.life -= dt;
  particles = particles.filter((particle) => particle.life > 0);

  const viewW = viewportWidth;
  const viewH = viewportHeight;
  cameraX = clamp(player.x - viewW / 2, 0, CONFIG.worldWidth - viewW);
  cameraY = clamp(player.y - viewH / 2, 0, CONFIG.worldHeight - viewH);
  const nearbyFire = bonfires.find((fire) => distance(player, fire) < 112);
  prompt.innerHTML = nearbyFire ? `<kbd>E</kbd> Beristirahat · ${nearbyFire.name}` : "";
  const region = getRegion(player.x, player.y);
  if (region !== currentRegion) {
    currentRegion = region;
    areaName.textContent = region.toUpperCase();
    showToast(`Wilayah ditemukan · ${region}`);
  }
  updateHud();
}

function worldToScreen(x, y) { return { x: x - cameraX, y: y - cameraY }; }

function drawPolyline(points) {
  ctx.beginPath();
  ctx.moveTo(points[0].x, points[0].y);
  for (let i = 1; i < points.length; i++) ctx.lineTo(points[i].x, points[i].y);
}

function drawTerrain() {
  const base = ctx.createLinearGradient(0, 0, viewportWidth, viewportHeight);
  base.addColorStop(0, "#566047");
  base.addColorStop(.52, "#46513e");
  base.addColorStop(1, "#3c4939");
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, viewportWidth, viewportHeight);

  ctx.save();
  ctx.translate(-cameraX, -cameraY);

  // Variasi tanah lembut membantu memecah bidang warna tanpa pola ubin.
  const tile = 128;
  const startX = Math.floor(cameraX / tile) * tile;
  const startY = Math.floor(cameraY / tile) * tile;
  for (let y = startY; y < cameraY + viewportHeight + tile; y += tile) {
    for (let x = startX; x < cameraX + viewportWidth + tile; x += tile) {
      const seed = Math.abs(Math.sin(x * 12.9898 + y * 78.233) * 43758.5453) % 1;
      ctx.fillStyle = seed > .5 ? "rgba(185,174,125,.035)" : "rgba(14,22,15,.045)";
      ctx.beginPath(); ctx.ellipse(x + seed * tile, y + (1 - seed) * tile, 48 + seed * 45, 28 + seed * 32, seed * 3, 0, Math.PI * 2); ctx.fill();
    }
  }

  // Jalur tanah menyambungkan hutan, sungai, rawa, dan reruntuhan.
  drawPolyline(trail);
  ctx.lineCap = "round"; ctx.lineJoin = "round";
  ctx.strokeStyle = "rgba(35,34,26,.42)"; ctx.lineWidth = 116; ctx.stroke();
  drawPolyline(trail); ctx.strokeStyle = "#887c5d"; ctx.lineWidth = 96; ctx.stroke();
  drawPolyline(trail); ctx.strokeStyle = "rgba(185,163,117,.20)"; ctx.lineWidth = 68; ctx.stroke();
  drawPolyline(trail); ctx.strokeStyle = "rgba(224,205,156,.13)"; ctx.lineWidth = 2; ctx.setLineDash([3, 15]); ctx.stroke(); ctx.setLineDash([]);

  // Sungai dangkal membelah lembah, dengan dua jembatan kayu untuk lintasan utama.
  drawPolyline(creek); ctx.strokeStyle = "rgba(26,35,30,.52)"; ctx.lineWidth = 102; ctx.stroke();
  drawPolyline(creek);
  const water = ctx.createLinearGradient(2500, 0, 3000, 0);
  water.addColorStop(0, "#536451"); water.addColorStop(.5, "#59716a"); water.addColorStop(1, "#495d56");
  ctx.strokeStyle = water; ctx.lineWidth = 78; ctx.stroke();
  drawPolyline(creek); ctx.strokeStyle = "rgba(181,204,177,.23)"; ctx.lineWidth = 2; ctx.setLineDash([22, 50]); ctx.lineDashOffset = -elapsed * 13; ctx.stroke(); ctx.setLineDash([]);
  ctx.lineCap = "butt"; ctx.lineJoin = "miter";

  drawBridge(2580, 1060);
  drawBridge(2900, 2640);

  for (const detail of scenery.details) {
    if (detail.x < cameraX - 8 || detail.x > cameraX + viewportWidth + 8 || detail.y < cameraY - 8 || detail.y > cameraY + viewportHeight + 8) continue;
    if (distanceToPath(detail.x, detail.y, trail) < 54 || distanceToPath(detail.x, detail.y, creek) < 42) continue;
    if (detail.type < .55) {
      ctx.strokeStyle = "rgba(190,194,139,.27)"; ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.moveTo(detail.x, detail.y); ctx.lineTo(detail.x + Math.cos(detail.angle) * 5, detail.y + Math.sin(detail.angle) * 5); ctx.stroke();
    } else if (detail.type < .82) {
      ctx.fillStyle = "rgba(202,179,126,.25)"; ctx.beginPath(); ctx.ellipse(detail.x, detail.y, detail.size * 1.6, detail.size, detail.angle, 0, Math.PI * 2); ctx.fill();
    } else {
      ctx.fillStyle = "rgba(158,181,116,.54)"; ctx.beginPath(); ctx.arc(detail.x, detail.y, detail.size, 0, Math.PI * 2); ctx.fill();
    }
  }

  drawLandmarks();
  ctx.restore();
}

function drawBridge(x, y) {
  ctx.save(); ctx.translate(x, y);
  ctx.fillStyle = "rgba(22,24,19,.45)"; ctx.fillRect(-104, -36, 208, 72);
  ctx.fillStyle = "#66543b"; ctx.fillRect(-100, -31, 200, 62);
  ctx.fillStyle = "#92754c"; ctx.fillRect(-94, -26, 188, 52);
  for (let plank = -85; plank <= 85; plank += 18) {
    ctx.fillStyle = plank % 2 ? "rgba(40,32,23,.36)" : "rgba(222,188,128,.16)";
    ctx.fillRect(plank, -24, 3, 48);
  }
  ctx.strokeStyle = "#493d2d"; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.moveTo(-100, -34); ctx.lineTo(100, -34); ctx.moveTo(-100, 34); ctx.lineTo(100, 34); ctx.stroke();
  ctx.restore();
}

function drawTree(tree) {
  if (tree.x < cameraX - 60 || tree.x > cameraX + viewportWidth + 60 || tree.y < cameraY - 60 || tree.y > cameraY + viewportHeight + 60) return;
  const size = tree.size;
  ctx.fillStyle = "rgba(16,22,16,.29)";
  ctx.beginPath(); ctx.ellipse(tree.x + 5, tree.y + size * .56, size * 1.08, size * .68, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#62513a"; ctx.beginPath(); ctx.ellipse(tree.x, tree.y + size * .3, size * .22, size * .2, 0, 0, Math.PI * 2); ctx.fill();
  const crown = ctx.createRadialGradient(tree.x - size * .28, tree.y - size * .35, 2, tree.x, tree.y, size * 1.2);
  if (tree.hue < .5) {
    crown.addColorStop(0, "#84906a"); crown.addColorStop(.45, "#596d4e"); crown.addColorStop(1, "#344634");
  } else {
    crown.addColorStop(0, "#7c8260"); crown.addColorStop(.48, "#566148"); crown.addColorStop(1, "#303f35");
  }
  ctx.fillStyle = crown;
  ctx.beginPath(); ctx.arc(tree.x, tree.y, size, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "rgba(157,164,116,.24)";
  ctx.beginPath(); ctx.arc(tree.x - size * .27 + tree.lean, tree.y - size * .22, size * .53, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "rgba(31,48,35,.23)";
  ctx.beginPath(); ctx.arc(tree.x + size * .3, tree.y + size * .27, size * .57, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = "rgba(198,191,143,.13)"; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.arc(tree.x - size * .12, tree.y - size * .1, size * .68, Math.PI * 1.05, Math.PI * 1.8); ctx.stroke();
}

function drawLandmarks() {
  // Menara dan dinding rendah di halaman kerajaan yang runtuh.
  ctx.save(); ctx.translate(4290, 1450);
  ctx.fillStyle = "rgba(19,22,18,.32)"; ctx.beginPath(); ctx.ellipse(0, 5, 142, 92, -.15, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#777568"; ctx.fillRect(-116, -48, 75, 94); ctx.fillRect(43, -77, 73, 122); ctx.fillRect(-43, -17, 87, 58);
  ctx.fillStyle = "#98917c"; ctx.fillRect(-106, -43, 54, 7); ctx.fillRect(51, -71, 55, 7); ctx.fillRect(-35, -12, 70, 6);
  ctx.fillStyle = "#3d4039"; ctx.fillRect(-92, -16, 19, 32); ctx.fillRect(68, -42, 22, 42); ctx.fillRect(-9, 2, 19, 39);
  ctx.fillStyle = "#5e6254"; ctx.fillRect(-140, 39, 82, 12); ctx.fillRect(72, 27, 94, 14); ctx.restore();

  // Batu penanda tua di tepi rawa.
  ctx.save(); ctx.translate(1160, 2740); ctx.rotate(-.12);
  ctx.fillStyle = "rgba(17,23,18,.32)"; ctx.beginPath(); ctx.ellipse(8, 28, 84, 34, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#747565"; ctx.beginPath(); ctx.moveTo(-45, 30); ctx.lineTo(-36, -37); ctx.lineTo(-8, -68); ctx.lineTo(28, -60); ctx.lineTo(48, 30); ctx.closePath(); ctx.fill();
  ctx.fillStyle = "rgba(178,177,143,.32)"; ctx.beginPath(); ctx.moveTo(-29, -34); ctx.lineTo(-7, -61); ctx.lineTo(8, -55); ctx.lineTo(-1, 6); ctx.closePath(); ctx.fill();
  ctx.fillStyle = "#929477"; ctx.beginPath(); ctx.arc(-31, 15, 4, 0, Math.PI * 2); ctx.arc(32, 22, 5, 0, Math.PI * 2); ctx.fill(); ctx.restore();
}

function drawBonfire(fire) {
  const p = worldToScreen(fire.x, fire.y);
  const pulse = 0.84 + Math.sin(elapsed * 5) * 0.08;
  const glow = ctx.createRadialGradient(p.x, p.y - 12, 2, p.x, p.y - 12, 100 * pulse);
  glow.addColorStop(0, "rgba(231,135,63,.34)");
  glow.addColorStop(.4, "rgba(186,89,39,.12)");
  glow.addColorStop(1, "rgba(125,59,30,0)");
  ctx.fillStyle = glow;
  ctx.beginPath(); ctx.arc(p.x, p.y - 12, 100 * pulse, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#181713";
  ctx.beginPath(); ctx.ellipse(p.x, p.y + 6, 42, 20, 0, 0, Math.PI*2); ctx.fill();
  ctx.strokeStyle = "#69624e"; ctx.lineWidth = 5; ctx.lineCap = "round";
  ctx.beginPath(); ctx.moveTo(p.x-17,p.y+7); ctx.lineTo(p.x+16,p.y-3); ctx.moveTo(p.x-14,p.y-4); ctx.lineTo(p.x+18,p.y+10); ctx.stroke();
  ctx.lineCap = "butt";
  ctx.save(); ctx.translate(p.x, p.y - 13); ctx.scale(1, pulse);
  ctx.fillStyle = "#d4773f"; ctx.beginPath(); ctx.moveTo(0,15); ctx.bezierCurveTo(-20,-3,-3,-9,0,-24); ctx.bezierCurveTo(18,-9,18,2,0,15); ctx.fill();
  ctx.fillStyle = "#f2c378"; ctx.beginPath(); ctx.moveTo(0,9); ctx.bezierCurveTo(-9,0,-1,-4,1,-12); ctx.bezierCurveTo(10,-3,7,4,0,9); ctx.fill(); ctx.restore();
}

function drawHealthBar(entity, x, y) {
  const width = entity.boss ? 52 : 42;
  const ratio = clamp(entity.health / entity.maxHealth, 0, 1);
  ctx.fillStyle = "rgba(0,0,0,.68)"; ctx.fillRect(x-width/2, y, width, 4);
  ctx.fillStyle = entity.boss ? "#bd7949" : "#a74a40"; ctx.fillRect(x-width/2, y, width*ratio, 4);
}

function drawEnemy(enemy) {
  if (!enemy.alive) return;
  const p = worldToScreen(enemy.x, enemy.y);
  const boss = enemy.boss;
  const scale = boss ? 1.2 : 1;
  ctx.save(); ctx.translate(p.x, p.y);
  if (enemy.state === "windup") {
    ctx.strokeStyle = `rgba(205,94,68,${.48 + Math.sin(elapsed*25)*.25})`;
    ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(0,0,enemy.radius+10,0,Math.PI*2); ctx.stroke();
  }
  ctx.fillStyle = "rgba(0,0,0,.43)"; ctx.beginPath(); ctx.ellipse(0, 14, 21*scale, 9, 0, 0, Math.PI*2); ctx.fill();
  ctx.scale(scale, scale);
  ctx.rotate(Math.atan2(player.y-enemy.y, player.x-enemy.x) + Math.PI/2);
  ctx.fillStyle = enemy.hitFlash > 0 ? "#d6c5a6" : (boss ? "#454038" : "#514b40");
  ctx.beginPath(); ctx.moveTo(-14,-2); ctx.lineTo(-11,19); ctx.lineTo(0,25); ctx.lineTo(11,19); ctx.lineTo(14,-2); ctx.lineTo(8,-11); ctx.lineTo(-8,-11); ctx.closePath(); ctx.fill();
  ctx.fillStyle = enemy.hitFlash > 0 ? "#e7d2ae" : "#ada58e";
  ctx.beginPath(); ctx.ellipse(0,-13,10,11,0,0,Math.PI*2); ctx.fill();
  ctx.fillStyle = "#25241f"; ctx.fillRect(-6,-15,4,2); ctx.fillRect(3,-15,4,2);
  ctx.fillStyle = "#857c69"; ctx.fillRect(-18,-2,5,15); ctx.fillRect(13,-2,5,15);
  // Pedang sederhana menonjol dari sisi tubuh.
  ctx.strokeStyle = "#b2a88f"; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(17,9); ctx.lineTo(24,-17); ctx.stroke();
  ctx.strokeStyle = "#625d50"; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(12,7); ctx.lineTo(22,10); ctx.stroke();
  ctx.restore();
  drawHealthBar(enemy, p.x, p.y - (boss ? 42 : 35));
}

function drawPlayer() {
  const p = worldToScreen(player.x, player.y);
  const flicker = player.invulnerable > 0 && Math.floor(elapsed * 22) % 2 === 0;
  ctx.save(); ctx.translate(p.x, p.y);
  if (flicker) ctx.globalAlpha = .45;
  ctx.fillStyle = "rgba(0,0,0,.48)"; ctx.beginPath(); ctx.ellipse(0, 15, 21, 9, 0, 0, Math.PI*2); ctx.fill();
  ctx.rotate(Math.atan2(player.facingY, player.facingX) + Math.PI/2);
  // Mantello e armatura del personaggio.
  ctx.fillStyle = "#272923"; ctx.beginPath(); ctx.moveTo(-13,-1); ctx.lineTo(-15,18); ctx.lineTo(0,27); ctx.lineTo(15,18); ctx.lineTo(13,-1); ctx.closePath(); ctx.fill();
  ctx.fillStyle = "#77715e"; ctx.beginPath(); ctx.ellipse(0,-8,10,11,0,0,Math.PI*2); ctx.fill();
  ctx.fillStyle = "#252621"; ctx.beginPath(); ctx.moveTo(-12,-10); ctx.lineTo(0,-25); ctx.lineTo(12,-10); ctx.lineTo(8,-5); ctx.lineTo(-8,-5); ctx.closePath(); ctx.fill();
  ctx.fillStyle = "#d2a76b"; ctx.fillRect(-2,-9,4,2);
  ctx.strokeStyle = "#b7b09a"; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(15,1); ctx.lineTo(20,-19); ctx.stroke();
  ctx.strokeStyle = "#786d58"; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(12,0); ctx.lineTo(21,3); ctx.stroke();
  if (player.attackTimer > 0) {
    const alpha = player.attackTimer / .2;
    ctx.globalAlpha *= alpha;
    ctx.strokeStyle = "#f1d7a1"; ctx.lineWidth = 5; ctx.lineCap = "round";
    ctx.beginPath(); ctx.arc(0, 0, 48, -1.18, 1.18); ctx.stroke();
    ctx.strokeStyle = "rgba(227,170,102,.5)"; ctx.lineWidth = 11;
    ctx.beginPath(); ctx.arc(0, 0, 50, -1.12, 1.12); ctx.stroke();
  }
  ctx.restore();
}

function drawParticles() {
  for (const particle of particles) {
    const p = worldToScreen(particle.x, particle.y);
    const alpha = particle.life / particle.maxLife;
    ctx.globalAlpha = alpha;
    ctx.fillStyle = particle.color;
    for (let i = 0; i < particle.count; i++) {
      const angle = (i / particle.count) * Math.PI * 2 + elapsed * 2;
      const radius = (1-alpha) * 18 + 4;
      ctx.beginPath(); ctx.arc(p.x + Math.cos(angle)*radius, p.y + Math.sin(angle)*radius, 2, 0, Math.PI*2); ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
}

function drawMinimap() {
  const width = 148, height = 108, x = viewportWidth - width - 18, y = 18;
  ctx.save();
  ctx.fillStyle = "rgba(12,16,13,.76)"; ctx.fillRect(x, y, width, height);
  ctx.strokeStyle = "rgba(225,215,189,.35)"; ctx.lineWidth = 1; ctx.strokeRect(x + .5, y + .5, width - 1, height - 1);
  const mapPoint = (point) => ({ x: x + 7 + (point.x / CONFIG.worldWidth) * (width - 14), y: y + 7 + (point.y / CONFIG.worldHeight) * (height - 14) });
  const mapPath = (points) => {
    ctx.beginPath();
    points.forEach((point, i) => { const p = mapPoint(point); i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y); });
  };
  mapPath(creek); ctx.strokeStyle = "rgba(112,150,141,.78)"; ctx.lineWidth = 3; ctx.stroke();
  mapPath(trail); ctx.strokeStyle = "rgba(197,172,123,.8)"; ctx.lineWidth = 2; ctx.stroke();
  for (const fire of bonfires) {
    const p = mapPoint(fire); ctx.fillStyle = "#e49a52"; ctx.beginPath(); ctx.arc(p.x, p.y, 2.4, 0, Math.PI * 2); ctx.fill();
  }
  const playerPoint = mapPoint(player);
  ctx.fillStyle = "#f2ead6"; ctx.beginPath(); ctx.arc(playerPoint.x, playerPoint.y, 3.2, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = "rgba(242,234,214,.5)"; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(playerPoint.x, playerPoint.y, 5.5, 0, Math.PI * 2); ctx.stroke();
  ctx.restore();
}

function render() {
  ctx.clearRect(0, 0, viewportWidth, viewportHeight);
  drawTerrain();
  const renderables = [];
  for (const tree of scenery.trees) {
    if (tree.x < cameraX - 60 || tree.x > cameraX + viewportWidth + 60 || tree.y < cameraY - 60 || tree.y > cameraY + viewportHeight + 60) continue;
    renderables.push({ depth: tree.y + tree.size * .72, draw: () => drawTree(tree) });
  }
  for (const fire of bonfires) renderables.push({ depth: fire.y + 12, draw: () => drawBonfire(fire) });
  for (const enemy of enemies) if (enemy.alive) renderables.push({ depth: enemy.y, draw: () => drawEnemy(enemy) });
  renderables.push({ depth: player.y, draw: drawPlayer });
  renderables.sort((a, b) => a.depth - b.depth);
  for (const item of renderables) item.draw();
  drawParticles();
  drawMinimap();
}

function frame(timestamp) {
  const dt = Math.min((timestamp - lastTime) / 1000 || 0, 0.033);
  lastTime = timestamp;
  if (hitStop > 0) hitStop = Math.max(0, hitStop - dt);
  else update(dt);
  render();
  requestAnimationFrame(frame);
}

resizeCanvas();
updateHud();
showToast("Jelajahi lembah dan cari api unggun berikutnya");
requestAnimationFrame(frame);
