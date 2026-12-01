// Abu Terakhir: renderer WebGL mandiri, tanpa pustaka atau aset eksternal.
const CONFIG = {
  worldWidth: 5200,
  worldDepth: 3800,
  playerSpeed: 235,
  dodgeSpeed: 510,
  dodgeDuration: .28,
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
  lockRange: 650,
};
const SAVE_KEY = "abu-terakhir-save-v1";

const gameShell = document.querySelector("#game-shell");
const startScreen = document.querySelector("#start-screen");
const pauseScreen = document.querySelector("#pause-screen");
const saveStatus = document.querySelector("#save-status");
const pauseStatus = document.querySelector("#pause-status");
const continueButton = document.querySelector("#continue-button");
const loadGameButton = document.querySelector("#load-game-button");
const openMenuButton = document.querySelector("#open-menu");
const resumeButton = document.querySelector("#resume-button");
const canvas = document.querySelector("#game");
const gl = canvas.getContext("webgl", { antialias: true, alpha: false });
const miniCanvas = document.querySelector("#minimap");
const miniCtx = miniCanvas.getContext("2d");
const healthFill = document.querySelector("#health-fill");
const staminaFill = document.querySelector("#stamina-fill");
const healthText = document.querySelector("#health-text");
const staminaText = document.querySelector("#stamina-text");
const soulsText = document.querySelector("#souls-text");
const prompt = document.querySelector("#prompt");
const toast = document.querySelector("#toast");
const deathScreen = document.querySelector("#death-screen");
const areaName = document.querySelector("#area-name-text");
const virtualStick = document.querySelector("#virtual-stick");
const stickKnob = document.querySelector("#stick-knob");
const cameraTouch = document.querySelector("#camera-touch");
const touchLockButton = document.querySelector("#touch-lock");
const touchRestButton = document.querySelector("#touch-rest");
const touchMode = window.matchMedia("(pointer: coarse)").matches || navigator.maxTouchPoints > 0;
const keys = new Set();
const joystickInput = {x: 0, z: 0};

const bonfires = [
  { x: 850, z: 820, name: "Perkemahan Tepi Hutan" },
  { x: 1880, z: 570, name: "Perapian Pemburu" },
  { x: 3080, z: 1390, name: "Pos Jembatan Tua" },
  { x: 4300, z: 930, name: "Halaman Reruntuhan" },
  { x: 4090, z: 2820, name: "Tebing Berlumut" },
  { x: 1240, z: 3040, name: "Rawa yang Sunyi" },
];
let activeBonfire = bonfires[0];
const player = {
  x: 850, z: 740, yaw: 0,
  health: CONFIG.playerMaxHealth,
  stamina: CONFIG.playerMaxStamina,
  souls: 0,
  attackCooldown: 0,
  attackTimer: 0,
  dodgeTimer: 0,
  dodgeX: 0,
  dodgeZ: -1,
  invulnerable: 0,
  dead: false,
};

const enemySpawns = [
  { x: 530, z: 540, name: "Pengembara Abu", health: CONFIG.enemyMaxHealth },
  { x: 1330, z: 1110, name: "Pengembara Abu", health: CONFIG.enemyMaxHealth },
  { x: 2100, z: 1050, name: "Penjaga Jalur", health: CONFIG.enemyMaxHealth },
  { x: 2720, z: 800, name: "Penjaga Jembatan", health: CONFIG.enemyMaxHealth + 36, boss: true },
  { x: 3340, z: 1560, name: "Pengembara Abu", health: CONFIG.enemyMaxHealth },
  { x: 4050, z: 1390, name: "Ksatria Reruntuhan", health: CONFIG.enemyMaxHealth + 36, boss: true },
  { x: 3620, z: 2440, name: "Pengembara Abu", health: CONFIG.enemyMaxHealth },
  { x: 2890, z: 2990, name: "Penjaga Rawa", health: CONFIG.enemyMaxHealth + 36, boss: true },
  { x: 1770, z: 2730, name: "Pengembara Abu", health: CONFIG.enemyMaxHealth },
  { x: 870, z: 2130, name: "Pengembara Abu", health: CONFIG.enemyMaxHealth },
];
const trail = [
  { x: 850, z: 820 }, { x: 1180, z: 930 }, { x: 1580, z: 860 }, { x: 2040, z: 1040 },
  { x: 2500, z: 1060 }, { x: 2950, z: 1270 }, { x: 3370, z: 1640 }, { x: 3920, z: 1590 },
  { x: 4300, z: 1200 }, { x: 4530, z: 1760 }, { x: 4220, z: 2220 }, { x: 3730, z: 2510 },
  { x: 3220, z: 2470 }, { x: 2780, z: 2700 }, { x: 2280, z: 3020 }, { x: 1700, z: 3270 },
  { x: 1240, z: 3040 }, { x: 910, z: 2630 }, { x: 850, z: 2050 }, { x: 850, z: 820 },
];
const creek = [
  { x: 2640, z: 0 }, { x: 2800, z: 430 }, { x: 2540, z: 850 }, { x: 2600, z: 1190 },
  { x: 2840, z: 1530 }, { x: 2710, z: 1930 }, { x: 2650, z: 2290 }, { x: 2920, z: 2660 },
  { x: 2810, z: 3110 }, { x: 2980, z: 3800 },
];

let enemies = createEnemies();
let particles = [];
let elapsed = 0;
let lastTime = 0;
let toastTimer = 0;
let hitStop = 0;
let lockedEnemy = null;
let currentRegion = "";
let viewportWidth = 1;
let viewportHeight = 1;
let pixelRatio = 1;
let cameraYaw = 0;
let cameraYawOffset = 0;
let cameraDistance = 245;
let cameraX = player.x;
let cameraY = 150;
let cameraZ = player.z + cameraDistance;
let draggingCamera = false;
let previousPointerX = 0;
let joystickPointerId = null;
let cameraTouchPointerId = null;
let previousCameraTouchX = 0;
let gameActive = false;
let gamePaused = false;
let staticMesh;
let dynamicMeshes;
let shaderProgram;
let uniformLocations;
let resizeObserver;

function createEnemies() {
  return enemySpawns.map((spawn, index) => ({
    ...spawn,
    spawnX: spawn.x,
    spawnZ: spawn.z,
    radius: spawn.boss ? 21 : 17,
    maxHealth: spawn.health,
    alive: true,
    state: "idle",
    timer: 0,
    attackCooldown: .5 + index * .35,
    hitFlash: 0,
    yaw: 0,
  }));
}

function clamp(value, min, max) { return Math.max(min, Math.min(max, value)); }
function distance(a, b) { return Math.hypot(a.x - b.x, a.z - b.z); }
function showToast(message) {
  toast.textContent = message;
  toast.classList.add("visible");
  toastTimer = 2;
}

function updateHud() {
  const hp = Math.max(0, player.health);
  healthFill.style.width = `${hp / CONFIG.playerMaxHealth * 100}%`;
  staminaFill.style.width = `${player.stamina / CONFIG.playerMaxStamina * 100}%`;
  healthText.textContent = `${Math.ceil(hp)} / ${CONFIG.playerMaxHealth}`;
  staminaText.textContent = `${Math.floor(player.stamina)} / ${CONFIG.playerMaxStamina}`;
  soulsText.textContent = String(player.souls);
}

function isValidSaveData(data) {
  if(!data||typeof data!=="object"||data.version!==1||!data.player||
     !Array.isArray(data.enemies)||data.enemies.length!==enemySpawns.length||
     !Number.isInteger(data.activeBonfireIndex)||data.activeBonfireIndex<0||data.activeBonfireIndex>=bonfires.length||
     !Number.isFinite(data.cameraYawOffset))return false;
  const savedPlayer=data.player;
  if(!Number.isFinite(savedPlayer.x)||savedPlayer.x<30||savedPlayer.x>CONFIG.worldWidth-30||
     !Number.isFinite(savedPlayer.z)||savedPlayer.z<30||savedPlayer.z>CONFIG.worldDepth-30||
     !Number.isFinite(savedPlayer.yaw)||!Number.isFinite(savedPlayer.health)||savedPlayer.health<=0||savedPlayer.health>CONFIG.playerMaxHealth||
     !Number.isFinite(savedPlayer.stamina)||savedPlayer.stamina<0||savedPlayer.stamina>CONFIG.playerMaxStamina||
     !Number.isFinite(savedPlayer.souls)||savedPlayer.souls<0)return false;
  return data.enemies.every((enemy,index)=>enemy&&typeof enemy.alive==="boolean"&&
    Number.isFinite(enemy.x)&&enemy.x>=0&&enemy.x<=CONFIG.worldWidth&&
    Number.isFinite(enemy.z)&&enemy.z>=0&&enemy.z<=CONFIG.worldDepth&&
    Number.isFinite(enemy.health)&&enemy.health>=0&&enemy.health<=enemySpawns[index].health&&
    Number.isFinite(enemy.yaw));
}

function readSaveData() {
  try{
    const raw=window.localStorage.getItem(SAVE_KEY);
    if(raw===null)return {data:null,error:null};
    const data=JSON.parse(raw);
    if(!isValidSaveData(data))throw new Error("Format data simpan tidak valid");
    return {data,error:null};
  }catch(error){
    console.error("Gagal membaca data simpan:",error);
    return {data:null,error};
  }
}

function refreshSaveButtons() {
  const result=readSaveData();
  continueButton.disabled=!result.data;
  loadGameButton.disabled=!result.data;
  saveStatus.textContent=result.error
    ?"Data simpan tidak dapat dibaca. Mulai baru atau periksa penyimpanan browser."
    :result.data?"Data simpan tersedia. Pilih Lanjutkan untuk memulihkan progres.":"Belum ada data simpan.";
  return result;
}

function restoreSave(data) {
  Object.assign(player,{
    x:data.player.x,z:data.player.z,yaw:data.player.yaw,health:data.player.health,
    stamina:data.player.stamina,souls:data.player.souls,dead:false,
    attackCooldown:0,attackTimer:0,dodgeTimer:0,dodgeX:0,dodgeZ:-1,invulnerable:0,
  });
  activeBonfire=bonfires[data.activeBonfireIndex];
  enemies=createEnemies();
  enemies.forEach((enemy,index)=>{
    const saved=data.enemies[index];
    enemy.x=saved.x;enemy.z=saved.z;enemy.health=saved.health;enemy.alive=saved.alive;enemy.yaw=saved.yaw;
  });
  cameraYawOffset=data.cameraYawOffset;cameraYaw=0;lockedEnemy=null;particles=[];hitStop=0;
  currentRegion=getRegion(player.x,player.z);areaName.textContent=currentRegion.toUpperCase();
  deathScreen.hidden=true;updateHud();
}

function loadSavedGame(confirmReplace) {
  if(confirmReplace&&!window.confirm("Muat data simpan akan mengganti progres saat ini. Lanjutkan?"))return false;
  const result=refreshSaveButtons();
  if(!result.data){
    pauseStatus.textContent=result.error?"Data simpan tidak dapat dibaca.":"Belum ada data simpan untuk dimuat.";
    return false;
  }
  restoreSave(result.data);
  startScreen.hidden=true;pauseScreen.hidden=true;gameShell.inert=false;gameActive=true;gamePaused=false;
  openMenuButton.focus();
  showToast("Data simpan berhasil dimuat");
  return true;
}

function startNewGame() {
  const result=refreshSaveButtons();
  if(result.data){
    if(!window.confirm("Mulai baru akan menghapus data simpan yang ada. Lanjutkan?"))return;
    try{window.localStorage.removeItem(SAVE_KEY);}
    catch(error){
      console.error("Gagal menghapus data simpan lama:",error);
      saveStatus.textContent="Data lama tidak dapat dihapus. Mulai baru dibatalkan agar save tetap aman.";
      return;
    }
  }
  Object.assign(player,{
    x:850,z:740,yaw:0,health:CONFIG.playerMaxHealth,stamina:CONFIG.playerMaxStamina,souls:0,
    attackCooldown:0,attackTimer:0,dodgeTimer:0,dodgeX:0,dodgeZ:-1,invulnerable:0,dead:false,
  });
  activeBonfire=bonfires[0];enemies=createEnemies();particles=[];lockedEnemy=null;hitStop=0;
  cameraYawOffset=0;cameraYaw=0;currentRegion=getRegion(player.x,player.z);
  areaName.textContent=currentRegion.toUpperCase();deathScreen.hidden=true;
  startScreen.hidden=true;gameShell.inert=false;gameActive=true;gamePaused=false;
  openMenuButton.focus();
  updateHud();showToast("Jelajahi lembah dan cari api unggun berikutnya");
}

function pauseGame() {
  if(!gameActive||gamePaused)return;
  gamePaused=true;keys.clear();resetJoystick();gameShell.inert=true;pauseScreen.hidden=false;
  pauseStatus.textContent="";refreshSaveButtons();resumeButton.focus();
}

function resumeGame() {
  if(!gamePaused)return;
  pauseScreen.hidden=true;gamePaused=false;gameShell.inert=false;openMenuButton.focus();
}

function saveGame() {
  if(!gamePaused)return;
  if(player.dead){
    pauseStatus.textContent="Karakter tumbang. Muat save sebelumnya atau kembali ke api unggun dahulu.";
    return;
  }
  const data={
    version:1,
    savedAt:new Date().toISOString(),
    player:{x:player.x,z:player.z,yaw:player.yaw,health:player.health,stamina:player.stamina,souls:player.souls},
    activeBonfireIndex:bonfires.indexOf(activeBonfire),
    cameraYawOffset,
    enemies:enemies.map(enemy=>({
      x:enemy.x,z:enemy.z,health:Math.max(0,enemy.health),alive:enemy.alive,yaw:enemy.yaw,
    })),
  };
  try{window.localStorage.setItem(SAVE_KEY,JSON.stringify(data));}
  catch(error){
    console.error("Gagal menyimpan permainan:",error);
    pauseStatus.textContent="Gagal menyimpan. Penyimpanan browser mungkin tidak tersedia.";
    return;
  }
  refreshSaveButtons();pauseStatus.textContent="Progres berhasil disimpan di browser ini.";
}

function setPlayerDirection(dx, dz) {
  if (Math.hypot(dx, dz) < .001) return;
  player.yaw = Math.atan2(dx, -dz);
}

function nearestPathDistance(x, z, points) {
  let nearest = Infinity;
  for (let i = 0; i < points.length - 1; i++) {
    const a = points[i], b = points[i + 1];
    const vx = b.x - a.x, vz = b.z - a.z;
    const t = clamp(((x - a.x) * vx + (z - a.z) * vz) / (vx * vx + vz * vz), 0, 1);
    nearest = Math.min(nearest, Math.hypot(x - a.x - vx * t, z - a.z - vz * t));
  }
  return nearest;
}

function getRegion(x, z) {
  if (z < 1250 && x < 1900) return "Rimba Arang";
  if (z < 1550 && x < 3600) return "Lembah Sungai";
  if (z < 1850 && x >= 3600) return "Reruntuhan Kerajaan";
  if (z < 2700 && x < 2100) return "Jalur Pemburu";
  if (z < 2700 && x < 3600) return "Jembatan Tua";
  if (z < 2700) return "Dataran Kelabu";
  if (x < 2200) return "Rawa Terlupakan";
  if (x < 3700) return "Tebing Lumut";
  return "Hutan Sunyi";
}

function shader(type, source) {
  const result = gl.createShader(type);
  gl.shaderSource(result, source);
  gl.compileShader(result);
  if (!gl.getShaderParameter(result, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(result));
  return result;
}

function createProgram() {
  const vertex = shader(gl.VERTEX_SHADER, `
    attribute vec3 a_position;
    attribute vec3 a_normal;
    attribute vec3 a_color;
    uniform mat4 u_viewProjection;
    uniform mat4 u_model;
    uniform vec3 u_tint;
    uniform vec3 u_cameraPosition;
    varying vec3 v_normal;
    varying vec3 v_color;
    varying vec3 v_worldPosition;
    varying float v_distance;
    void main() {
      vec4 worldPosition = u_model * vec4(a_position, 1.0);
      gl_Position = u_viewProjection * worldPosition;
      v_normal = normalize(mat3(u_model) * a_normal);
      v_color = a_color * u_tint;
      v_worldPosition = worldPosition.xyz;
      v_distance = distance(worldPosition.xyz, u_cameraPosition);
    }
  `);
  const fragment = shader(gl.FRAGMENT_SHADER, `
    precision mediump float;
    uniform vec3 u_fogColor;
    varying vec3 v_normal;
    varying vec3 v_color;
    varying vec3 v_worldPosition;
    varying float v_distance;
    void main() {
      vec3 normal = normalize(v_normal);
      vec3 lightDirection = normalize(vec3(-0.48, 0.78, 0.36));
      float diffuse = max(dot(normal, lightDirection), 0.0);
      float hemisphere = normal.y * 0.5 + 0.5;
      vec3 ambient = mix(vec3(0.22, 0.24, 0.27), vec3(0.39, 0.37, 0.33), hemisphere);
      vec3 litColor = v_color * (ambient + diffuse * vec3(0.58, 0.54, 0.47));
      float grain = fract(sin(dot(v_worldPosition.xz, vec2(0.013, 0.017))) * 1024.0);
      litColor *= 0.985 + grain * 0.03;
      float luminance = dot(litColor, vec3(0.2126, 0.7152, 0.0722));
      litColor = mix(vec3(luminance), litColor, 0.78);
      litColor = litColor / (litColor + vec3(0.54));
      float fog = smoothstep(850.0, 3000.0, v_distance);
      gl_FragColor = vec4(mix(litColor, u_fogColor, fog), 1.0);
    }
  `);
  const program = gl.createProgram();
  gl.attachShader(program, vertex);
  gl.attachShader(program, fragment);
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program));
  return program;
}

function createBufferMesh(positions, normals, colors) {
  const buffers = {};
  for (const [key, data] of Object.entries({ a_position: positions, a_normal: normals, a_color: colors })) {
    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), gl.STATIC_DRAW);
    buffers[key] = buffer;
  }
  return { buffers, count: positions.length / 3 };
}

function buildStaticWorld() {
  const positions = [], normals = [], colors = [];
  const vertex = (p, n, c) => {
    positions.push(p[0], p[1], p[2]);
    normals.push(n[0], n[1], n[2]);
    colors.push(c[0], c[1], c[2]);
  };
  const triangle = (a, b, c, normal, color) => {
    vertex(a, normal, color); vertex(b, normal, color); vertex(c, normal, color);
  };
  const quad = (a, b, c, d, normal, color) => {
    triangle(a, b, c, normal, color); triangle(a, c, d, normal, color);
  };
  const box = (cx, cy, cz, sx, sy, sz, color) => {
    const x0 = cx - sx / 2, x1 = cx + sx / 2;
    const y0 = cy - sy / 2, y1 = cy + sy / 2;
    const z0 = cz - sz / 2, z1 = cz + sz / 2;
    quad([x0,y1,z0],[x1,y1,z0],[x1,y1,z1],[x0,y1,z1],[0,1,0],color);
    quad([x0,y0,z1],[x1,y0,z1],[x1,y0,z0],[x0,y0,z0],[0,-1,0],color);
    quad([x1,y0,z0],[x1,y0,z1],[x1,y1,z1],[x1,y1,z0],[1,0,0],color);
    quad([x0,y0,z1],[x0,y0,z0],[x0,y1,z0],[x0,y1,z1],[-1,0,0],color);
    quad([x0,y0,z1],[x1,y0,z1],[x1,y1,z1],[x0,y1,z1],[0,0,1],color);
    quad([x1,y0,z0],[x0,y0,z0],[x0,y1,z0],[x1,y1,z0],[0,0,-1],color);
  };
  const cylinder = (x, y, z, radius, height, color, sides = 7) => {
    for (let i = 0; i < sides; i++) {
      const a = i / sides * Math.PI * 2, b = (i + 1) / sides * Math.PI * 2;
      const p0 = [x + Math.cos(a) * radius, y, z + Math.sin(a) * radius];
      const p1 = [x + Math.cos(b) * radius, y, z + Math.sin(b) * radius];
      const p2 = [p1[0], y + height, p1[2]], p3 = [p0[0], y + height, p0[2]];
      const normal0 = [Math.cos(a), .12, Math.sin(a)], normal1 = [Math.cos(b), .12, Math.sin(b)];
      vertex(p0, normal0, color); vertex(p1, normal1, color); vertex(p2, normal1, color);
      vertex(p0, normal0, color); vertex(p2, normal1, color); vertex(p3, normal0, color);
      triangle([x,y,z], p1, p0, [0,-1,0], color);
      triangle([x,y + height,z], p3, p2, [0,1,0], color);
    }
  };
  const cone = (x, y, z, radius, height, color, sides = 8) => {
    for (let i = 0; i < sides; i++) {
      const a = i / sides * Math.PI * 2, b = (i + 1) / sides * Math.PI * 2;
      const p0 = [x + Math.cos(a) * radius, y, z + Math.sin(a) * radius];
      const p1 = [x + Math.cos(b) * radius, y, z + Math.sin(b) * radius];
      const tip = [x, y + height, z];
      const normal = [Math.cos((a + b) / 2), radius / height, Math.sin((a + b) / 2)];
      triangle(p0, p1, tip, normal, color);
      triangle([x,y,z], p1, p0, [0,-1,0], color);
    }
  };

  const groundHeight = (x, z) => .8 * Math.sin(x * .0018) * Math.cos(z * .0015) + .35 * Math.sin((x + z) * .003);
  for (let z = 0; z < CONFIG.worldDepth; z += 160) {
    for (let x = 0; x < CONFIG.worldWidth; x += 160) {
      const seed = Math.abs(Math.sin(x * 12.9898 + z * 78.233) * 43758.5453) % 1;
      const color = [.19 + seed * .07, .27 + seed * .08, .15 + seed * .055];
      const x1 = Math.min(x + 160, CONFIG.worldWidth), z1 = Math.min(z + 160, CONFIG.worldDepth);
      quad([x,groundHeight(x,z),z], [x1,groundHeight(x1,z),z], [x1,groundHeight(x1,z1),z1], [x,groundHeight(x,z1),z1], [0,1,0], color);
    }
  }

  const addRibbon = (points, width, y, color) => {
    for (let i = 0; i < points.length - 1; i++) {
      const a = points[i], b = points[i + 1];
      const dx = b.x - a.x, dz = b.z - a.z;
      const length = Math.hypot(dx, dz) || 1;
      const px = -dz / length * width / 2, pz = dx / length * width / 2;
      quad([a.x+px,y,a.z+pz],[b.x+px,y,b.z+pz],[b.x-px,y,b.z-pz],[a.x-px,y,a.z-pz],[0,1,0],color);
    }
  };
  addRibbon(trail, 105, 2.0, [.43,.38,.27]);
  addRibbon(trail, 70, 2.15, [.49,.43,.31]);
  addRibbon(creek, 90, 2.3, [.20,.34,.34]);

  // Jembatan kayu melintasi aliran sungai.
  for (const [x,z] of [[2580,1060],[2900,2640]]) {
    box(x, 4, z, 205, 8, 68, [.34,.26,.16]);
    for (let plank = -84; plank <= 84; plank += 18) box(x + plank, 8.5, z, 4, 2, 54, [.48,.37,.23]);
  }

  // Pohon konifer berlapis membentuk hutan yang bisa dibaca dari kamera orang ketiga.
  let seedState = 47391;
  const random = () => { seedState = (seedState * 1664525 + 1013904223) >>> 0; return seedState / 4294967296; };
  let trees = 0, attempts = 0;
  while (trees < 620 && attempts < 5000) {
    attempts++;
    const x = 70 + random() * (CONFIG.worldWidth - 140);
    const z = 70 + random() * (CONFIG.worldDepth - 140);
    if (nearestPathDistance(x, z, trail) < 115 || nearestPathDistance(x, z, creek) < 90) continue;
    if (bonfires.some((fire) => Math.hypot(x - fire.x, z - fire.z) < 115)) continue;
    const size = 22 + random() * 18;
    const treeHeight = 76 + random() * 36;
    const floor = groundHeight(x, z) + 1;
    const bark = [.30 + random() * .08, .22 + random() * .06, .14 + random() * .04];
    const green = random();
    cylinder(x, floor, z, 5 + size * .11, treeHeight * .48, bark, 7);
    cone(x, floor + treeHeight * .18, z, size, treeHeight * .55, green < .5 ? [.15,.28,.16] : [.19,.31,.18], 8);
    cone(x, floor + treeHeight * .42, z, size * .77, treeHeight * .48, green < .5 ? [.20,.34,.19] : [.25,.37,.21], 8);
    cone(x, floor + treeHeight * .66, z, size * .52, treeHeight * .43, green < .5 ? [.27,.40,.23] : [.31,.43,.25], 8);
    trees++;
  }

  // Reruntuhan dan batu penanda sebagai landmark dari kejauhan.
  box(4174, 42, 1450, 75, 84, 80, [.39,.38,.32]);
  box(4406, 52, 1450, 78, 104, 82, [.43,.41,.34]);
  box(4290, 28, 1425, 110, 56, 62, [.45,.43,.36]);
  box(4290, 3, 1365, 300, 6, 18, [.33,.35,.30]);
  cylinder(1160, groundHeight(1160,2740), 2740, 35, 82, [.42,.43,.38], 6);

  // Batu, lumut, dan semak kecil.
  for (let i = 0; i < 480; i++) {
    const x = random() * CONFIG.worldWidth, z = random() * CONFIG.worldDepth;
    if (nearestPathDistance(x, z, trail) < 58 || nearestPathDistance(x, z, creek) < 45) continue;
    const radius = 3 + random() * 7;
    box(x, groundHeight(x,z) + radius * .35, z, radius * 2.2, radius * .8, radius * 1.5,
      random() < .5 ? [.32,.34,.29] : [.34,.35,.25]);
  }
  return createBufferMesh(positions, normals, colors);
}

function makeCube() {
  const p = [], n = [], c = [];
  const faces = [
    [[-1,1,-1],[1,1,-1],[1,1,1],[-1,1,1],[0,1,0]],
    [[-1,-1,1],[1,-1,1],[1,-1,-1],[-1,-1,-1],[0,-1,0]],
    [[1,-1,-1],[1,-1,1],[1,1,1],[1,1,-1],[1,0,0]],
    [[-1,-1,1],[-1,-1,-1],[-1,1,-1],[-1,1,1],[-1,0,0]],
    [[-1,-1,1],[1,-1,1],[1,1,1],[-1,1,1],[0,0,1]],
    [[1,-1,-1],[-1,-1,-1],[-1,1,-1],[1,1,-1],[0,0,-1]],
  ];
  for (const f of faces) {
    const indices = [0,1,2,0,2,3];
    for (const index of indices) {
      p.push(...f[index]); n.push(...f[4]); c.push(1,1,1);
    }
  }
  return createBufferMesh(p,n,c);
}

function makeCylinder(sides = 10) {
  const p = [], n = [], c = [];
  const push = (x,y,z,nx,ny,nz) => { p.push(x,y,z); n.push(nx,ny,nz); c.push(1,1,1); };
  for (let i = 0; i < sides; i++) {
    const a = i / sides * Math.PI * 2, b = (i + 1) / sides * Math.PI * 2;
    const ax = Math.cos(a), az = Math.sin(a), bx = Math.cos(b), bz = Math.sin(b);
    for (const v of [[ax,0,az],[bx,0,bz],[bx,1,bz],[ax,0,az],[bx,1,bz],[ax,1,az]]) push(v[0],v[1],v[2],v[0],.15,v[2]);
    for (const v of [[0,0,0],[bx,0,bz],[ax,0,az]]) push(v[0],v[1],v[2],0,-1,0);
    for (const v of [[0,1,0],[ax,1,az],[bx,1,bz]]) push(v[0],v[1],v[2],0,1,0);
  }
  return createBufferMesh(p,n,c);
}

function makeCone(sides = 10) {
  const p = [], n = [], c = [];
  const push = (x,y,z,nx,ny,nz) => { p.push(x,y,z); n.push(nx,ny,nz); c.push(1,1,1); };
  for (let i = 0; i < sides; i++) {
    const a = i / sides * Math.PI * 2, b = (i + 1) / sides * Math.PI * 2;
    const ax = Math.cos(a), az = Math.sin(a), bx = Math.cos(b), bz = Math.sin(b);
    const nx = Math.cos((a+b)/2), nz = Math.sin((a+b)/2);
    for (const v of [[ax,0,az],[bx,0,bz],[0,1,0]]) push(v[0],v[1],v[2],nx,.55,nz);
    for (const v of [[0,0,0],[bx,0,bz],[ax,0,az]]) push(v[0],v[1],v[2],0,-1,0);
  }
  return createBufferMesh(p,n,c);
}

function makeSphere(longitude = 12, latitude = 8) {
  const p = [], n = [], c = [];
  const point = (u,v) => {
    const theta = u * Math.PI * 2, phi = v * Math.PI;
    return [Math.sin(phi)*Math.cos(theta), Math.cos(phi), Math.sin(phi)*Math.sin(theta)];
  };
  const push = (q) => { p.push(...q); n.push(...q); c.push(1,1,1); };
  for (let y = 0; y < latitude; y++) for (let x = 0; x < longitude; x++) {
    const u0=x/longitude,u1=(x+1)/longitude,v0=y/latitude,v1=(y+1)/latitude;
    const a=point(u0,v0),b=point(u1,v0),d=point(u0,v1),e=point(u1,v1);
    push(a);push(d);push(b);push(b);push(d);push(e);
  }
  return createBufferMesh(p,n,c);
}

function initRenderer() {
  if (!gl) {
    document.querySelector("#hint").textContent = "Browser ini tidak mendukung WebGL untuk menjalankan game 3D.";
    return false;
  }
  shaderProgram = createProgram();
  gl.useProgram(shaderProgram);
  uniformLocations = {
    viewProjection: gl.getUniformLocation(shaderProgram, "u_viewProjection"),
    model: gl.getUniformLocation(shaderProgram, "u_model"),
    tint: gl.getUniformLocation(shaderProgram, "u_tint"),
    cameraPosition: gl.getUniformLocation(shaderProgram, "u_cameraPosition"),
    fogColor: gl.getUniformLocation(shaderProgram, "u_fogColor"),
  };
  staticMesh = buildStaticWorld();
  dynamicMeshes = { cube: makeCube(), cylinder: makeCylinder(), cone: makeCone(), sphere: makeSphere() };
  gl.enable(gl.DEPTH_TEST);
  gl.depthFunc(gl.LEQUAL);
  gl.disable(gl.CULL_FACE);
  return true;
}

function bindMesh(mesh) {
  for (const name of ["a_position", "a_normal", "a_color"]) {
    const location = gl.getAttribLocation(shaderProgram, name);
    gl.bindBuffer(gl.ARRAY_BUFFER, mesh.buffers[name]);
    gl.enableVertexAttribArray(location);
    gl.vertexAttribPointer(location, 3, gl.FLOAT, false, 0, 0);
  }
}

function modelMatrix(x, y, z, sx, sy, sz, yaw = 0) {
  const c = Math.cos(yaw), s = Math.sin(yaw);
  return new Float32Array([
    c*sx,0,-s*sx,0,
    0,sy,0,0,
    s*sz,0,c*sz,0,
    x,y,z,1,
  ]);
}

function drawMesh(mesh, x, y, z, sx, sy, sz, color, yaw = 0) {
  bindMesh(mesh);
  gl.uniformMatrix4fv(uniformLocations.model, false, modelMatrix(x,y,z,sx,sy,sz,yaw));
  gl.uniform3fv(uniformLocations.tint, color);
  gl.drawArrays(gl.TRIANGLES, 0, mesh.count);
}

function drawBox(x,y,z,sx,sy,sz,color,yaw=0) { drawMesh(dynamicMeshes.cube,x,y,z,sx/2,sy/2,sz/2,color,yaw); }
function drawSphere(x,y,z,sx,sy,sz,color) { drawMesh(dynamicMeshes.sphere,x,y,z,sx,sy,sz,color); }

function perspective(fov, aspect, near, far) {
  const f = 1 / Math.tan(fov / 2), nf = 1 / (near - far);
  return new Float32Array([
    f/aspect,0,0,0, 0,f,0,0, 0,0,(far+near)*nf,-1, 0,0,2*far*near*nf,0,
  ]);
}

function lookAt(eye, target) {
  let zx = eye[0]-target[0], zy = eye[1]-target[1], zz = eye[2]-target[2];
  let length = Math.hypot(zx,zy,zz) || 1; zx/=length; zy/=length; zz/=length;
  let xx = zz, xy = 0, xz = -zx;
  length = Math.hypot(xx,xy,xz) || 1; xx/=length; xy/=length; xz/=length;
  const yx = zy*xz-zz*xy, yy = zz*xx-zx*xz, yz = zx*xy-zy*xx;
  return new Float32Array([
    xx,yx,zx,0, xy,yy,zy,0, xz,yz,zz,0,
    -(xx*eye[0]+xy*eye[1]+xz*eye[2]),
    -(yx*eye[0]+yy*eye[1]+yz*eye[2]),
    -(zx*eye[0]+zy*eye[1]+zz*eye[2]),1,
  ]);
}

function multiply(a,b) {
  const out = new Float32Array(16);
  for (let column=0; column<4; column++) for (let row=0; row<4; row++) {
    out[column*4+row] = a[row]*b[column*4] + a[4+row]*b[column*4+1] + a[8+row]*b[column*4+2] + a[12+row]*b[column*4+3];
  }
  return out;
}

function resize() {
  const rect = canvas.getBoundingClientRect();
  pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
  viewportWidth = rect.width; viewportHeight = rect.height;
  canvas.width = Math.round(rect.width * pixelRatio);
  canvas.height = Math.round(rect.height * pixelRatio);
  if (gl) gl.viewport(0,0,canvas.width,canvas.height);
  const miniRatio = Math.min(window.devicePixelRatio || 1, 2);
  miniCanvas.width = Math.round(148 * miniRatio); miniCanvas.height = Math.round(108 * miniRatio);
  miniCtx.setTransform(miniRatio,0,0,miniRatio,0,0);
}

function projectScene() {
  const forwardX = Math.sin(cameraYaw), forwardZ = -Math.cos(cameraYaw);
  let focusX = player.x + forwardX * 52;
  let focusZ = player.z + forwardZ * 52;
  let focusY = 34;
  let desiredYaw = cameraYawOffset;
  let desiredDistance = 245;
  if (lockedEnemy) {
    const dx = lockedEnemy.x-player.x, dz = lockedEnemy.z-player.z;
    const separation = Math.hypot(dx,dz);
    focusX = (player.x+lockedEnemy.x)/2;
    focusZ = (player.z+lockedEnemy.z)/2;
    desiredYaw = Math.atan2(dx,-dz);
    desiredDistance = clamp(135 + separation * .72, 165, 390);
  }
  const smoothing = 1-Math.exp(-5.6/60);
  let turn = Math.atan2(Math.sin(desiredYaw-cameraYaw),Math.cos(desiredYaw-cameraYaw));
  cameraYaw += turn*smoothing;
  const backX = Math.sin(cameraYaw), backZ = Math.cos(cameraYaw);
  const desiredX = focusX-backX*desiredDistance;
  const desiredZ = focusZ+backZ*desiredDistance;
  cameraX += (desiredX-cameraX)*smoothing;
  cameraY += ((focusY+112)-cameraY)*smoothing;
  cameraZ += (desiredZ-cameraZ)*smoothing;
  const eye = [cameraX,cameraY,cameraZ];
  const view = lookAt(eye,[focusX,focusY,focusZ]);
  const projection = perspective(Math.PI/3,viewportWidth/Math.max(viewportHeight,1),1,5200);
  return { matrix:multiply(projection,view), eye };
}

function drawActor(actor, isPlayer = false) {
  const ground = .8*Math.sin(actor.x*.0018)*Math.cos(actor.z*.0015)+.35*Math.sin((actor.x+actor.z)*.003);
  const body = isPlayer ? [.23,.25,.22] : (actor.boss ? [.30,.25,.20] : [.32,.29,.23]);
  const armor = isPlayer ? [.43,.42,.34] : (actor.boss ? [.48,.35,.23] : [.42,.39,.31]);
  const yaw = isPlayer ? player.yaw : actor.yaw;
  const scale = actor.boss ? 1.18 : 1;
  drawSphere(actor.x,ground+2,actor.z,14*scale,3,10*scale,[.06,.08,.06]);
  drawBox(actor.x,ground+17*scale,actor.z,19*scale,28*scale,13*scale,body,yaw);
  drawSphere(actor.x,ground+35*scale,actor.z,8.5*scale,10*scale,8.5*scale,armor);
  drawMesh(dynamicMeshes.cone,actor.x,ground+39*scale,actor.z,10*scale,12*scale,10*scale,isPlayer?[.16,.17,.15]:[.24,.22,.18],yaw);
  drawBox(actor.x+Math.cos(yaw)*13,ground+17*scale,actor.z+Math.sin(yaw)*13,4,25*scale,4,[.62,.59,.48],yaw);
  if (!isPlayer) {
    const barY=ground+57*scale, barWidth=actor.boss?52:43;
    drawBox(actor.x,barY,actor.z,barWidth,4,2,[.055,.045,.038],0);
    drawBox(actor.x-(barWidth*(1-clamp(actor.health/actor.maxHealth,0,1))/2),barY+1,actor.z-.5,
      barWidth*clamp(actor.health/actor.maxHealth,0,1),2,2,actor.boss?[.72,.36,.17]:[.64,.22,.17],0);
    if (actor===lockedEnemy) drawSphere(actor.x,ground+1.5,actor.z,31,1.2,31,[.72,.49,.20]);
  }
}

function drawBonfire(fire) {
  const floor=.8*Math.sin(fire.x*.0018)*Math.cos(fire.z*.0015)+.35*Math.sin((fire.x+fire.z)*.003);
  drawSphere(fire.x,floor+2,fire.z,39,3,27,[.09,.08,.06]);
  drawBox(fire.x,floor+5,fire.z,45,5,7,[.27,.22,.16],.3);
  drawBox(fire.x,floor+5,fire.z,45,5,7,[.32,.26,.17],-.38);
  const pulse=.9+Math.sin(elapsed*5)*.12;
  drawMesh(dynamicMeshes.cone,fire.x,floor+7,fire.z,12*pulse,29*pulse,12*pulse,[.78,.31,.10]);
  drawMesh(dynamicMeshes.cone,fire.x,floor+9,fire.z,6*pulse,19*pulse,6*pulse,[1,.70,.28]);
}

function drawWorld() {
  const {matrix,eye}=projectScene();
  gl.useProgram(shaderProgram);
  gl.uniformMatrix4fv(uniformLocations.viewProjection,false,matrix);
  gl.uniform3fv(uniformLocations.cameraPosition,eye);
  gl.uniform3fv(uniformLocations.fogColor,[.25,.27,.29]);
  gl.uniformMatrix4fv(uniformLocations.model,false,new Float32Array([1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1]));
  gl.uniform3fv(uniformLocations.tint,[1,1,1]);
  bindMesh(staticMesh);
  gl.drawArrays(gl.TRIANGLES,0,staticMesh.count);

  for (const fire of bonfires) drawBonfire(fire);
  for (const enemy of enemies) if (enemy.alive) drawActor(enemy,false);
  drawActor(player,true);
  for (const particle of particles) {
    const alpha=particle.life/particle.maxLife;
    for (let i=0;i<particle.count;i++) {
      const angle=i/particle.count*Math.PI*2+elapsed*2;
      drawSphere(particle.x+Math.cos(angle)*12*(1-alpha),2+alpha*18,particle.z+Math.sin(angle)*12*(1-alpha),2.4,2.4,2.4,particle.color);
    }
  }
}

function drawMinimap() {
  miniCtx.clearRect(0,0,148,108);
  miniCtx.fillStyle="rgba(12,16,13,.82)"; miniCtx.fillRect(0,0,148,108);
  miniCtx.strokeStyle="rgba(225,215,189,.38)"; miniCtx.strokeRect(.5,.5,147,107);
  const map=(p)=>({x:7+p.x/CONFIG.worldWidth*134,y:7+p.z/CONFIG.worldDepth*94});
  const path=(points)=>{miniCtx.beginPath();points.forEach((p,i)=>{const q=map(p);i?miniCtx.lineTo(q.x,q.y):miniCtx.moveTo(q.x,q.y);});};
  path(creek); miniCtx.strokeStyle="rgba(112,150,141,.78)"; miniCtx.lineWidth=3; miniCtx.stroke();
  path(trail); miniCtx.strokeStyle="rgba(197,172,123,.8)"; miniCtx.lineWidth=2; miniCtx.stroke();
  for(const fire of bonfires){const p=map(fire);miniCtx.fillStyle="#e49a52";miniCtx.beginPath();miniCtx.arc(p.x,p.y,2.3,0,Math.PI*2);miniCtx.fill();}
  const p=map(player); miniCtx.fillStyle="#f2ead6";miniCtx.beginPath();miniCtx.arc(p.x,p.y,3.3,0,Math.PI*2);miniCtx.fill();
  miniCtx.strokeStyle="rgba(242,234,214,.55)";miniCtx.beginPath();miniCtx.arc(p.x,p.y,5.5,0,Math.PI*2);miniCtx.stroke();
}

function render() {
  if (!gl || !shaderProgram) return;
  gl.viewport(0,0,canvas.width,canvas.height);
  gl.clearColor(.25,.27,.29,1);
  gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
  drawWorld();
  drawMinimap();
}

function getMovement() {
  const horizontal=Number(keys.has("d")||keys.has("arrowright"))-Number(keys.has("a")||keys.has("arrowleft"))+joystickInput.x;
  const vertical=Number(keys.has("s")||keys.has("arrowdown"))-Number(keys.has("w")||keys.has("arrowup"))+joystickInput.z;
  const length=Math.hypot(horizontal,vertical);
  const scale=length>1?1/length:1;
  const x=horizontal*scale,z=vertical*scale;
  const c=Math.cos(cameraYaw),s=Math.sin(cameraYaw);
  return {x:x*c-z*s,z:x*s+z*c};
}

function hasMovementInput() {
  return joystickInput.x!==0||joystickInput.z!==0||
    keys.has("w")||keys.has("a")||keys.has("s")||keys.has("d")||
    keys.has("arrowup")||keys.has("arrowleft")||keys.has("arrowdown")||keys.has("arrowright");
}

function updateJoystick(event) {
  const rect=virtualStick.getBoundingClientRect();
  const radius=rect.width/2-stickKnob.offsetWidth/2;
  let dx=event.clientX-(rect.left+rect.width/2),dy=event.clientY-(rect.top+rect.height/2);
  const distance=Math.hypot(dx,dy);
  if(distance>radius){dx=dx/distance*radius;dy=dy/distance*radius;}
  const magnitude=Math.hypot(dx,dy)/radius;
  if(magnitude<.08){joystickInput.x=0;joystickInput.z=0;}
  else{
    const adjusted=(magnitude-.08)/.92;
    joystickInput.x=dx/radius/magnitude*adjusted;
    joystickInput.z=dy/radius/magnitude*adjusted;
  }
  stickKnob.style.transform=`translate(calc(-50% + ${dx}px),calc(-50% + ${dy}px))`;
}

function resetJoystick() {
  joystickPointerId=null;joystickInput.x=0;joystickInput.z=0;
  stickKnob.style.transform="translate(-50%,-50%)";
}

function attack() {
  if(player.dead||player.attackCooldown>0||player.dodgeTimer>0)return;
  if(player.stamina<CONFIG.attackCost){showToast("Stamina tidak cukup");return;}
  player.stamina-=CONFIG.attackCost;player.attackCooldown=.48;player.attackTimer=.2;
  const fx=Math.sin(player.yaw),fz=-Math.cos(player.yaw);
  for(const enemy of enemies){
    if(!enemy.alive)continue;
    const dx=enemy.x-player.x,dz=enemy.z-player.z,dist=Math.hypot(dx,dz);
    const dot=dist<.001?1:(dx*fx+dz*fz)/dist;
    if(dist<=CONFIG.attackRange+enemy.radius&&dot>.12){
      enemy.health-=CONFIG.attackDamage;enemy.hitFlash=.13;enemy.state="stagger";enemy.timer=.22;
      if(enemy.health<=0){enemy.alive=false;if(lockedEnemy===enemy)lockedEnemy=null;player.souls+=enemy.boss?120:60;showToast(`${enemy.name} tumbang · +${enemy.boss?120:60} jiwa`);}
      particles.push({x:enemy.x,z:enemy.z,life:.2,maxLife:.2,color:[.89,.69,.39],count:5});hitStop=.045;
    }
  }
  updateHud();
}

function dodge() {
  if(player.dead||player.dodgeTimer>0)return;
  if(player.stamina<CONFIG.dodgeCost){showToast("Stamina tidak cukup");return;}
  player.stamina-=CONFIG.dodgeCost;player.dodgeTimer=CONFIG.dodgeDuration;player.invulnerable=.36;
  let move=getMovement();
  if(!hasMovementInput()){
    move={x:Math.sin(player.yaw),z:-Math.cos(player.yaw)};
  }
  player.dodgeX=move.x;player.dodgeZ=move.z;
}

function toggleLock() {
  if(player.dead)return;
  if(lockedEnemy){lockedEnemy=null;showToast("Kunci target dilepas");return;}
  const target=enemies.filter(e=>e.alive&&distance(player,e)<=CONFIG.lockRange).sort((a,b)=>distance(player,a)-distance(player,b))[0];
  if(!target){showToast("Tidak ada musuh dalam jangkauan");return;}
  lockedEnemy=target;showToast(`Target terkunci · ${target.name}`);
}

function restAtBonfire() {
  if(player.dead)return;
  const fire=bonfires.reduce((best,item)=>distance(player,item)<distance(player,best)?item:best,bonfires[0]);
  if(distance(player,fire)>100)return;
  activeBonfire=fire;player.x=fire.x;player.z=fire.z-62;
  player.health=CONFIG.playerMaxHealth;player.stamina=CONFIG.playerMaxStamina;
  enemies=createEnemies();lockedEnemy=null;particles=[];
  showToast("Api unggun menyala kembali · musuh terbangun");updateHud();
}

function die() { player.dead=true;deathScreen.hidden=false;lockedEnemy=null;showToast("Jiwamu kembali ke api unggun"); }
function respawn() {
  player.dead=false;deathScreen.hidden=true;player.health=CONFIG.playerMaxHealth;player.stamina=CONFIG.playerMaxStamina;
  player.x=activeBonfire.x;player.z=activeBonfire.z-62;player.invulnerable=1;player.attackCooldown=0;player.attackTimer=0;
  enemies=createEnemies();lockedEnemy=null;updateHud();showToast("Kamu kembali dari api unggun");
}

function update(dt) {
  elapsed+=dt;
  if(toastTimer>0){toastTimer-=dt;if(toastTimer<=0)toast.classList.remove("visible");}
  if(player.dead)return;
  player.attackCooldown=Math.max(0,player.attackCooldown-dt);
  player.attackTimer=Math.max(0,player.attackTimer-dt);
  player.dodgeTimer=Math.max(0,player.dodgeTimer-dt);
  player.invulnerable=Math.max(0,player.invulnerable-dt);
  player.stamina=Math.min(CONFIG.playerMaxStamina,player.stamina+CONFIG.staminaRegen*dt);

  if(lockedEnemy&&(!lockedEnemy.alive||distance(player,lockedEnemy)>CONFIG.lockRange*1.5))lockedEnemy=null;
  const move=getMovement();
  if(move.x||move.z){
    const speed=player.dodgeTimer>0?CONFIG.dodgeSpeed:CONFIG.playerSpeed;
    const mx=player.dodgeTimer>0?player.dodgeX:move.x,mz=player.dodgeTimer>0?player.dodgeZ:move.z;
    player.x=clamp(player.x+mx*speed*dt,30,CONFIG.worldWidth-30);
    player.z=clamp(player.z+mz*speed*dt,30,CONFIG.worldDepth-30);
    if(!lockedEnemy&&player.dodgeTimer<=0)player.yaw=Math.atan2(mx,-mz);
  }else if(player.dodgeTimer>0){player.x=clamp(player.x+player.dodgeX*CONFIG.dodgeSpeed*dt,30,CONFIG.worldWidth-30);player.z=clamp(player.z+player.dodgeZ*CONFIG.dodgeSpeed*dt,30,CONFIG.worldDepth-30);}

  for(const enemy of enemies){
    if(!enemy.alive)continue;
    enemy.hitFlash=Math.max(0,enemy.hitFlash-dt);enemy.attackCooldown=Math.max(0,enemy.attackCooldown-dt);
    const dist=distance(enemy,player),dx=player.x-enemy.x,dz=player.z-enemy.z;
    if(lockedEnemy===enemy)player.yaw=Math.atan2(dx,-dz);
    if(enemy.state==="stagger"){enemy.timer-=dt;if(enemy.timer<=0)enemy.state=dist<CONFIG.enemyNoticeRange?"pursue":"idle";continue;}
    if(enemy.state==="windup"){
      enemy.timer-=dt;
      if(enemy.timer<=0){enemy.state="attack";enemy.timer=.2;if(dist<CONFIG.enemyAttackRange+18&&player.invulnerable<=0){player.health=Math.max(0,player.health-CONFIG.enemyDamage);player.invulnerable=.45;player.x+=dx/(dist||1)*22;player.z+=dz/(dist||1)*22;particles.push({x:player.x,z:player.z,life:.25,maxLife:.25,color:[.81,.30,.25],count:6});updateHud();if(player.health<=0)die();}}
      continue;
    }
    if(enemy.state==="attack"){enemy.timer-=dt;if(enemy.timer<=0){enemy.state="recover";enemy.timer=.62;enemy.attackCooldown=.45;}continue;}
    if(enemy.state==="recover"){enemy.timer-=dt;if(enemy.timer<=0)enemy.state="pursue";continue;}
    if(dist<CONFIG.enemyNoticeRange){
      enemy.state="pursue";enemy.yaw=Math.atan2(dx,-dz);
      if(dist>CONFIG.enemyAttackRange){const speed=enemy.boss?93:108;enemy.x+=dx/(dist||1)*speed*dt;enemy.z+=dz/(dist||1)*speed*dt;}
      else if(enemy.attackCooldown<=0){enemy.state="windup";enemy.timer=enemy.boss?.78:.58;}
    }else enemy.state="idle";
  }
  if(lockedEnemy)player.yaw=Math.atan2(lockedEnemy.x-player.x,-(lockedEnemy.z-player.z));
  particles.forEach(p=>p.life-=dt);particles=particles.filter(p=>p.life>0);
  if(lockedEnemy){
    const dx=lockedEnemy.x-player.x,dz=lockedEnemy.z-player.z;
    const desired=Math.atan2(dx,-dz),diff=Math.atan2(Math.sin(desired-cameraYawOffset),Math.cos(desired-cameraYawOffset));
    cameraYawOffset+=diff*(1-Math.exp(-dt*5.6));
  }
  const nearby=bonfires.find(f=>distance(player,f)<112);
  touchRestButton.disabled=!nearby;
  prompt.innerHTML=nearby?(touchMode?`Sentuh Api untuk beristirahat · ${nearby.name}`:`<kbd>E</kbd> Beristirahat · ${nearby.name}`):"";
  touchLockButton.classList.toggle("active",Boolean(lockedEnemy));
  const region=getRegion(player.x,player.z);
  if(region!==currentRegion){currentRegion=region;areaName.textContent=region.toUpperCase();showToast(`Wilayah ditemukan · ${region}`);}
  updateHud();
}

function onKeyDown(event) {
  const key=event.key.toLowerCase();
  if(key==="escape"){
    event.preventDefault();if(event.repeat)return;
    if(gamePaused)resumeGame();else pauseGame();
    return;
  }
  if(!gameActive||gamePaused)return;
  if([" ","arrowup","arrowdown","arrowleft","arrowright"].includes(key))event.preventDefault();
  keys.add(key);if(event.repeat)return;
  if(key==="j"||key===" ")attack();
  if(key==="shift")dodge();
  if(key==="q")toggleLock();
  if(key==="e")restAtBonfire();
  if(key==="enter"&&player.dead)respawn();
}

window.addEventListener("keydown",onKeyDown);
window.addEventListener("keyup",event=>keys.delete(event.key.toLowerCase()));
window.addEventListener("blur",()=>{keys.clear();resetJoystick();cameraTouchPointerId=null;draggingCamera=false;});
document.querySelector("#new-game-button").addEventListener("click",startNewGame);
continueButton.addEventListener("click",()=>loadSavedGame(false));
openMenuButton.addEventListener("click",pauseGame);
resumeButton.addEventListener("click",resumeGame);
document.querySelector("#save-game-button").addEventListener("click",saveGame);
loadGameButton.addEventListener("click",()=>loadSavedGame(true));
virtualStick.addEventListener("pointerdown",event=>{
  event.preventDefault();joystickPointerId=event.pointerId;virtualStick.setPointerCapture(event.pointerId);updateJoystick(event);
});
virtualStick.addEventListener("pointermove",event=>{
  if(event.pointerId===joystickPointerId)updateJoystick(event);
});
virtualStick.addEventListener("pointerup",event=>{if(event.pointerId===joystickPointerId)resetJoystick();});
virtualStick.addEventListener("pointercancel",event=>{if(event.pointerId===joystickPointerId)resetJoystick();});
virtualStick.addEventListener("lostpointercapture",event=>{if(event.pointerId===joystickPointerId)resetJoystick();});
cameraTouch.addEventListener("pointerdown",event=>{
  if(event.pointerType!=="touch"||cameraTouchPointerId!==null)return;
  event.preventDefault();cameraTouchPointerId=event.pointerId;previousCameraTouchX=event.clientX;cameraTouch.setPointerCapture(event.pointerId);
});
cameraTouch.addEventListener("pointermove",event=>{
  if(event.pointerId!==cameraTouchPointerId)return;
  const delta=event.clientX-previousCameraTouchX;previousCameraTouchX=event.clientX;
  if(!lockedEnemy)cameraYawOffset+=delta*.006;
});
cameraTouch.addEventListener("pointerup",event=>{if(event.pointerId===cameraTouchPointerId)cameraTouchPointerId=null;});
cameraTouch.addEventListener("pointercancel",event=>{if(event.pointerId===cameraTouchPointerId)cameraTouchPointerId=null;});
document.querySelectorAll(".touch-action").forEach(button=>{
  button.addEventListener("pointerdown",event=>{
    event.preventDefault();event.stopPropagation();
    const action=button.dataset.action;
    if(action==="attack")attack();
    if(action==="dodge")dodge();
    if(action==="lock")toggleLock();
    if(action==="rest")restAtBonfire();
  });
});
canvas.addEventListener("pointerdown",event=>{
  if(event.button!==2)return;
  draggingCamera=true;previousPointerX=event.clientX;canvas.setPointerCapture(event.pointerId);
});
canvas.addEventListener("pointermove",event=>{
  if(!draggingCamera)return;
  const delta=event.clientX-previousPointerX;previousPointerX=event.clientX;
  if(!lockedEnemy)cameraYawOffset+=delta*.006;
});
canvas.addEventListener("pointerup",()=>draggingCamera=false);
canvas.addEventListener("pointercancel",()=>draggingCamera=false);
canvas.addEventListener("contextmenu",event=>event.preventDefault());
document.querySelector("#respawn-button").addEventListener("click",respawn);

function frame(timestamp) {
  const dt=Math.min((timestamp-lastTime)/1000||0,.033);lastTime=timestamp;
  if(gameActive&&!gamePaused){
    if(hitStop>0)hitStop=Math.max(0,hitStop-dt);else update(dt);
  }
  render();requestAnimationFrame(frame);
}

function start() {
  if(!initRenderer()){
    saveStatus.textContent="Renderer 3D gagal dimulai. Coba browser modern dengan WebGL aktif.";
    return;
  }
  resize();
  resizeObserver=new ResizeObserver(resize);resizeObserver.observe(canvas);
  gl.useProgram(shaderProgram);
  document.querySelector("#hint").textContent=touchMode
    ?"Joystick kiri untuk bergerak; geser area kanan untuk kamera, gunakan tombol aksi di kanan."
    :"Klik kanan + geser untuk memutar kamera; Q mengunci lawan terdekat.";
  updateHud();refreshSaveButtons();gameShell.inert=true;gameActive=false;gamePaused=false;
  document.querySelector("#new-game-button").focus();
  requestAnimationFrame(frame);
}

try { start(); }
catch (error) {
  console.error("Gagal memulai renderer 3D:",error);
  saveStatus.textContent="Renderer 3D gagal dimulai. Coba browser modern dengan WebGL aktif.";
}
