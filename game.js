// Nilai utama yang enak diubah untuk mencoba feel permainan.
const CONFIG = {
  worldWidth: 1500,
  worldHeight: 1100,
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

const keys = new Set();
const bonfire = { x: 750, y: 760, radius: 34 };
const player = {
  x: 750, y: 680, radius: 17,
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
  { x: 485, y: 385, name: "Prajurit Abu", health: CONFIG.enemyMaxHealth },
  { x: 1015, y: 390, name: "Prajurit Abu", health: CONFIG.enemyMaxHealth },
  { x: 750, y: 245, name: "Penjaga Tua", health: CONFIG.enemyMaxHealth + 36, boss: true },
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
  actor.x = clamp(actor.x + dx, 74 + radius, CONFIG.worldWidth - 74 - radius);
  actor.y = clamp(actor.y + dy, 74 + radius, CONFIG.worldHeight - 74 - radius);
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
  if (distance(player, bonfire) > 100) return;
  player.health = CONFIG.playerMaxHealth;
  player.stamina = CONFIG.playerMaxStamina;
  player.x = bonfire.x;
  player.y = bonfire.y - 62;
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
  player.x = bonfire.x;
  player.y = bonfire.y - 62;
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
  const nearBonfire = distance(player, bonfire) < 112;
  prompt.innerHTML = nearBonfire ? '<kbd>E</kbd> Istirahat di api unggun' : "";
  updateHud();
}

function worldToScreen(x, y) { return { x: x - cameraX, y: y - cameraY }; }

function drawGround() {
  ctx.fillStyle = "#292b24";
  ctx.fillRect(0, 0, viewportWidth, viewportHeight);
  const tile = 64;
  const startX = Math.floor(cameraX / tile) * tile;
  const startY = Math.floor(cameraY / tile) * tile;
  for (let y = startY; y < cameraY + viewportHeight + tile; y += tile) {
    for (let x = startX; x < cameraX + viewportWidth + tile; x += tile) {
      const seed = Math.abs(Math.sin(x * 12.9898 + y * 78.233) * 43758.5453) % 1;
      const sx = x - cameraX;
      const sy = y - cameraY;
      ctx.fillStyle = seed > 0.5 ? "rgba(188,181,149,.022)" : "rgba(0,0,0,.035)";
      ctx.fillRect(sx, sy, tile, tile);
      if (seed > 0.88) {
        ctx.fillStyle = "rgba(183,174,143,.10)";
        ctx.beginPath();
        ctx.ellipse(sx + seed * 40, sy + (1-seed) * 40, 3 + seed * 4, 2, seed * 2, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.strokeStyle = "rgba(0,0,0,.035)";
      ctx.strokeRect(sx, sy, tile, tile);
    }
  }

  // Batas arena dan pilar batu di sudut.
  const left = 74 - cameraX, top = 74 - cameraY;
  ctx.strokeStyle = "rgba(7,8,6,.55)";
  ctx.lineWidth = 4;
  ctx.strokeRect(left, top, CONFIG.worldWidth - 148, CONFIG.worldHeight - 148);
  for (const [x, y] of [[74,74],[CONFIG.worldWidth-74,74],[74,CONFIG.worldHeight-74],[CONFIG.worldWidth-74,CONFIG.worldHeight-74]]) {
    const p = worldToScreen(x, y);
    ctx.fillStyle = "#424238";
    ctx.beginPath(); ctx.arc(p.x, p.y, 25, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = "rgba(201,187,153,.16)"; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(p.x, p.y, 18, 0, Math.PI * 2); ctx.stroke();
  }

  // Retakan dan batu kecil yang tersebar sebagai detail lantai.
  for (let i = 0; i < 34; i++) {
    const x = ((i * 197 + 91) % (CONFIG.worldWidth - 180)) + 90;
    const y = ((i * 293 + 53) % (CONFIG.worldHeight - 180)) + 90;
    const p = worldToScreen(x, y);
    if (p.x < -30 || p.x > viewportWidth + 30 || p.y < -30 || p.y > viewportHeight + 30) continue;
    ctx.strokeStyle = "rgba(9,10,8,.22)";
    ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x + 7 + (i%5), p.y + 3 - (i%7)); ctx.lineTo(p.x + 12, p.y + 1); ctx.stroke();
  }
}

function drawBonfire() {
  const p = worldToScreen(bonfire.x, bonfire.y);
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

function render() {
  ctx.clearRect(0, 0, viewportWidth, viewportHeight);
  drawGround();
  drawBonfire();
  for (const enemy of enemies) drawEnemy(enemy);
  drawPlayer();
  drawParticles();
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
showToast("Kalahkan penjaga dan temukan ritme bertarung");
requestAnimationFrame(frame);
