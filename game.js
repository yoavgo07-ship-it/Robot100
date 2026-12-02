const STORAGE_KEY = "robot100_en_save_v2";
const MULTIPLAYER_URL = "http://localhost:3000";

const WAGER_AMOUNTS = [50, 100, 200, 400];
const TOURNEY_MAX_DURATION_SEC = 120;
const NAME_CHANGE_COST = 500;

const state = {
  screen: "name_select",
  mode: "normal",
  paused: false,
  shopModalOpen: false,
  accessoriesModalOpen: false,
  settingsModalOpen: false,
  pvpLobbyOpen: false,
  friendsModalOpen: false,
  bossMapModalOpen: false,
  friendsTab: "friends",
  inspectedProfile: null,
  shopTab: "weapons",
  selectedCategory: "hat",
  equippedAccessories: {
    hat: null,
    shoes: null,
    necklace: null,
    bracelets: null,
    socks: null,
    glasses: null,
    cape: null,
    mask: null
  },
  ownedAccessories: [],
  musicEnabled: true,
  musicVolume: 0.35,
  maxBattery: 100,
  battery: 100,
  level: 1,
  maxLevel: 1000,
  secretLevel: 1,
  maxSecretLevel: 20,
  highestBossCleared: 0,
  coins: 0,
  score: 0,
  coinGainPerShot: 5,
  scorePerShot: 15,
  robotShape: "scout",
  ownedShapes: ["scout"],
  skin: "cyber",
  weapon: "pistol",
  ownedWeapons: ["pistol"],
  ownedSkins: ["cyber"],
  weaponUpgrades: {},
  theme: "street",
  levelGate: null,
  clearBanner: null,
  boss: null,
  bossZones: [],
  bossMinions: [],
  bossLaserBeam: null,
  deathAnim: null,
  levelTransitionLock: 0,
  fireCooldown: 0,
  pointerDown: false,
  tick: 0,
  playerName: "",
  uniqueTag: "",
  nameSetOnce: false,
  freeNameChangeUsed: false
};

const touchStick = {
  active: false,
  touchId: null,
  originX: 0,
  originY: 0,
  currX: 0,
  currY: 0,
  dx: 0,
  dy: 0,
  maxRadius: 44
};

function generateUniqueCode(length = 5, prefix = "", existingSet = null) {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let code = "";
  let attempts = 0;
  do {
    code = prefix;
    for (let i = 0; i < length; i++) {
      code += chars[Math.floor(Math.random() * chars.length)];
    }
    attempts += 1;
  } while (existingSet && existingSet.has(code) && attempts < 100);
  if (existingSet) existingSet.add(code);
  return code;
}

function generateFourDigitTagCode() {
  const digits = "0123456789";
  let code = "";
  for (let i = 0; i < 4; i++) {
    code += digits[Math.floor(Math.random() * digits.length)];
  }
  return code;
}

function ensureUniquePlayerTag() {
  const cleanName = (state.playerName || "Robot").trim().slice(0, 14) || "Robot";
  if (state.uniqueTag && state.uniqueTag.includes("#")) {
    const suffix = state.uniqueTag.split("#")[1];
    state.uniqueTag = `${cleanName}#${suffix}`;
    return state.uniqueTag;
  }
  try {
    const saved = localStorage.getItem("robot100_unique_player_tag");
    if (saved && saved.includes("#")) {
      const suffix = saved.split("#")[1];
      state.uniqueTag = `${cleanName}#${suffix}`;
      return state.uniqueTag;
    }
    const fresh = `${cleanName}#${generateFourDigitTagCode()}`;
    localStorage.setItem("robot100_unique_player_tag", fresh);
    state.uniqueTag = fresh;
    return fresh;
  } catch (err) {
    state.uniqueTag = `${cleanName}#${generateFourDigitTagCode()}`;
    return state.uniqueTag;
  }
}

const usedRoomCodes = new Set();

const equalizedDuelWeapons = {
  pistol: { id: "pistol", name: "Balanced Pistol", style: "pistol", cooldown: 14, spread: 0.03, pellets: 1, speed: 11.2, damage: 1.0, drain: 2, color: "#38bdf8", life: 78 },
  rifle: { id: "rifle", name: "Balanced Rifle", style: "ar", cooldown: 11, spread: 0.06, pellets: 1, speed: 11.5, damage: 0.82, drain: 2, color: "#34d399", life: 78 },
  smg: { id: "smg", name: "Balanced SMG", style: "smg", cooldown: 8, spread: 0.11, pellets: 1, speed: 10.8, damage: 0.62, drain: 2, color: "#f472b6", life: 72 }
};

const netState = {
  connected: false,
  socket: null,
  myId: null,
  friends: [],
  incomingRequests: [],
  outgoingRequests: [],
  blockedTags: [],
  reportedTags: [],
  roomCode: generateUniqueCode(5, "", usedRoomCodes),
  joinedRoomCode: "",
  hostConnected: true,
  guestConnected: false,
  myReady: false,
  opponentReady: false,
  pvpMode: "friendly",
  wagerAmount: 50,
  lockedWagerAmount: 0,
  pvpPhase: "none",
  pvpWeaponChoice: "pistol",
  weaponSelectTimer: 5.0,
  countdownTimer: 3.0,
  fightBannerTimer: 0,
  opponent: null,
  tourneyType: "friends",
  tourneySize: 4,
  tourneyWeapon: "pistol",
  tourneyJoinCode: "",
  tournament: null,
  tourneyArena: null
};

const tournamentWeapons = {
  pistol: { name: "Arena Pistol", style: "pistol", cooldown: 14, spread: 0.04, pellets: 1, speed: 10.5, damage: 1.0, drain: 2, color: "#38bdf8", life: 75 },
  mk: { name: "Arena MK", style: "mk", cooldown: 15, spread: 0.05, pellets: 1, speed: 10.8, damage: 1.05, drain: 2, color: "#facc15", life: 76 },
  smg: { name: "Arena SMG", style: "smg", cooldown: 10, spread: 0.12, pellets: 1, speed: 10.4, damage: 0.78, drain: 2, color: "#f472b6", life: 70 },
  ar: { name: "Arena AR", style: "ar", cooldown: 12, spread: 0.07, pellets: 1, speed: 11.2, damage: 0.92, drain: 2, color: "#34d399", life: 78 }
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

const themes = [
  "mall",
  "street",
  "stadium",
  "cinema",
  "market",
  "airport",
  "parking",
  "zoo",
  "antarctica",
  "desert"
];

const themeNamesEn = {
  street: "City Street",
  stadium: "Stadium",
  cinema: "Cinema Halls",
  market: "Night Market",
  airport: "Airport Terminal",
  parking: "Parking Lot",
  zoo: "Zoo",
  mall: "Mega Mall",
  antarctica: "Antarctica",
  desert: "Desert"
};

const robotShapes = {
  scout: { name: "Scout Bot", cost: 0, tier: "Basic", scale: 1.0, arms: "basic", legs: "biped", crest: "none" },
  striker: { name: "Striker Frame", cost: 140, tier: "Agile", scale: 1.04, arms: "blades", legs: "biped", crest: "fins" },
  tanker: { name: "Bastion Tank", cost: 280, tier: "Heavy", scale: 1.14, arms: "cannons", legs: "treads", crest: "shield" },
  valkyrie: { name: "Valkyrie Wing", cost: 480, tier: "Aerial", scale: 1.08, arms: "wings", legs: "thruster", crest: "halo" },
  goliath: { name: "Goliath Mech", cost: 780, tier: "Titan", scale: 1.2, arms: "gauntlets", legs: "heavy_biped", crest: "horns" },
  overlord: { name: "Omega Overlord", cost: 1250, tier: "Apex", scale: 1.24, arms: "plasma_blades", legs: "hover_core", crest: "crown_fins" }
};

const skins = {
  cyber: { name: "Cyber Sky", cost: 0, body: "#38bdf8", shade: "#0284c7", visor: "#e0f2fe", accent: "#22d3ee", stripe: "#7dd3fc" },
  rust: { name: "Rust Bot", cost: 90, body: "#d97706", shade: "#78350f", visor: "#fef3c7", accent: "#f59e0b", stripe: "#fbbf24" },
  mint: { name: "Mint Unit", cost: 160, body: "#34d399", shade: "#065f46", visor: "#d1fae5", accent: "#10b981", stripe: "#6ee7b7" },
  violet: { name: "Violet Pulse", cost: 260, body: "#c084fc", shade: "#6b21a8", visor: "#f3e8ff", accent: "#a855f7", stripe: "#d8b4fe" },
  crimson: { name: "Crimson Mech", cost: 420, body: "#fb7185", shade: "#9f1239", visor: "#ffe4e6", accent: "#f43f5e", stripe: "#fda4af" },
  cobalt: { name: "Cobalt Striker", cost: 650, body: "#60a5fa", shade: "#1e40af", visor: "#dbeafe", accent: "#3b82f6", stripe: "#93c5fd" },
  emerald: { name: "Emerald Titan", cost: 950, body: "#2dd4bf", shade: "#115e59", visor: "#ccfbf1", accent: "#14b8a6", stripe: "#5eead4" },
  magma: { name: "Magma Core", cost: 1400, body: "#fb923c", shade: "#9a3412", visor: "#ffedd5", accent: "#ef4444", stripe: "#fdba74" },
  phantom: { name: "Phantom Shadow", cost: 2200, body: "#94a3b8", shade: "#1e293b", visor: "#f8fafc", accent: "#38bdf8", stripe: "#cbd5e1" },
  plasma: { name: "Plasma Overdrive", cost: 3500, body: "#e879f9", shade: "#701a75", visor: "#fae8ff", accent: "#22d3ee", stripe: "#f0abfc" },
  gold: { name: "Golden Bot", cost: 6000, body: "#fbbf24", shade: "#92400e", visor: "#fef9c3", accent: "#f59e0b", stripe: "#fde047" },
  diamond: { name: "Diamond Sovereign", cost: 10000, body: "#67e8f9", shade: "#155e75", visor: "#ffffff", accent: "#a5f3fc", stripe: "#cffafe" }
};

const weapons = {
  pistol: { name: "Pistol", style: "pistol", cost: 0, cooldown: 18, spread: 0.04, pellets: 1, speed: 9.2, damage: 0.75, drain: 1, color: "#38bdf8" },
  mk: { name: "MK Blaster", style: "mk", cost: 75, cooldown: 13, spread: 0.06, pellets: 1, speed: 10.5, damage: 0.95, drain: 1, color: "#facc15" },
  smg: { name: "Rapid SMG", style: "smg", cost: 115, cooldown: 7, spread: 0.18, pellets: 1, speed: 10.2, damage: 0.65, drain: 1, color: "#f472b6" },
  ar: { name: "Assault Rifle", style: "ar", cost: 165, cooldown: 10, spread: 0.08, pellets: 1, speed: 12.0, damage: 1.15, drain: 1, color: "#34d399" },
  shotgun: { name: "Scatter Shotgun", style: "shotgun", cost: 210, cooldown: 24, spread: 0.36, pellets: 4, speed: 9.0, damage: 0.75, drain: 2, color: "#fb923c" },
  laser: { name: "Laser Beam", style: "laser", cost: 260, cooldown: 8, spread: 0.02, pellets: 1, speed: 15.5, damage: 1.35, drain: 1, color: "#22d3ee" },
  plasma: { name: "Plasma Twin", style: "plasma", cost: 310, cooldown: 16, spread: 0.12, pellets: 2, speed: 11.2, damage: 1.45, drain: 2, color: "#c084fc" },
  rocket: { name: "Rocket Launcher", style: "rocket", cost: 380, cooldown: 28, spread: 0.06, pellets: 1, speed: 8.6, damage: 2.4, drain: 2, color: "#ef4444" }
};

const accessoryCategories = [
  { id: "hat", label: "Hat" },
  { id: "shoes", label: "Shoes" },
  { id: "necklace", label: "Necklace" },
  { id: "bracelets", label: "Bracelets" },
  { id: "socks", label: "Socks" },
  { id: "glasses", label: "Glasses" },
  { id: "cape", label: "Cape" },
  { id: "mask", label: "Mask" }
];

const accessoriesCatalog = [
  { id: "hat_cap_red", category: "hat", name: "Red Cap", cost: 80, color: "#ef4444", accent: "#fde047" },
  { id: "hat_crown_gold", category: "hat", name: "Royal Crown", cost: 450, color: "#fbbf24", accent: "#fef08a" },
  { id: "hat_beanie_cyan", category: "hat", name: "Cyber Beanie", cost: 180, color: "#06b6d4", accent: "#cffafe" },
  { id: "shoes_sneakers", category: "shoes", name: "Turbo Sneakers", cost: 90, color: "#f97316", accent: "#ffffff" },
  { id: "shoes_boots_neon", category: "shoes", name: "Neon Boots", cost: 280, color: "#a855f7", accent: "#f0abfc" },
  { id: "shoes_gold_thrusters", category: "shoes", name: "Gold Thrusters", cost: 620, color: "#eab308", accent: "#fef9c3" },
  { id: "necklace_tag", category: "necklace", name: "Dog Tag", cost: 70, color: "#cbd5e1", accent: "#38bdf8" },
  { id: "necklace_ruby", category: "necklace", name: "Ruby Pendant", cost: 340, color: "#e11d48", accent: "#fda4af" },
  { id: "necklace_diamond", category: "necklace", name: "Diamond Chain", cost: 850, color: "#67e8f9", accent: "#ffffff" },
  { id: "bracelets_cuffs", category: "bracelets", name: "Power Cuffs", cost: 85, color: "#10b981", accent: "#d1fae5" },
  { id: "bracelets_spikes", category: "bracelets", name: "Spike Bands", cost: 250, color: "#f43f5e", accent: "#ffe4e6" },
  { id: "bracelets_star", category: "bracelets", name: "Star Cuffs", cost: 520, color: "#facc15", accent: "#fef08a" },
  { id: "socks_striped", category: "socks", name: "Striped Socks", cost: 65, color: "#3b82f6", accent: "#ffffff" },
  { id: "socks_flame", category: "socks", name: "Flame Socks", cost: 220, color: "#ef4444", accent: "#facc15" },
  { id: "socks_galaxy", category: "socks", name: "Galaxy Socks", cost: 480, color: "#7e22ce", accent: "#38bdf8" },
  { id: "glasses_shades", category: "glasses", name: "Cool Shades", cost: 95, color: "#0f172a", accent: "#38bdf8" },
  { id: "glasses_visor_gold", category: "glasses", name: "Gold Visor", cost: 360, color: "#f59e0b", accent: "#fef08a" },
  { id: "glasses_laser_lens", category: "glasses", name: "Laser Lens", cost: 700, color: "#22d3ee", accent: "#f43f5e" },
  { id: "cape_hero", category: "cape", name: "Hero Cape", cost: 190, color: "#dc2626", accent: "#fde047" },
  { id: "cape_royal", category: "cape", name: "Royal Cape", cost: 780, color: "#6d28d9", accent: "#fbbf24" },
  { id: "mask_ninja", category: "mask", name: "Stealth Mask", cost: 150, color: "#1e293b", accent: "#38bdf8" },
  { id: "mask_oni", category: "mask", name: "Cyber Oni Mask", cost: 590, color: "#be123c", accent: "#fde047" }
];

const bossLevelConfigs = [
  { lvl: 1, title: "Laser Warden", mechanic: "laser", body: "#ef4444", shade: "#7f1d1d", visor: "#fee2e2", accent: "#f87171", stripe: "#fca5a5" },
  { lvl: 2, title: "Zone Bomber", mechanic: "zones", body: "#f97316", shade: "#7c2d12", visor: "#ffedd5", accent: "#fb923c", stripe: "#fdba74" },
  { lvl: 3, title: "Swarm Spawner", mechanic: "minions", body: "#eab308", shade: "#713f12", visor: "#fef9c3", accent: "#facc15", stripe: "#fde047" },
  { lvl: 4, title: "Pulse Reactor", mechanic: "pulse", body: "#22c55e", shade: "#14532d", visor: "#dcfce7", accent: "#4ade80", stripe: "#86efac" },
  { lvl: 5, title: "Twin Beam Mech", mechanic: "laser", body: "#06b6d4", shade: "#164e63", visor: "#cffafe", accent: "#22d3ee", stripe: "#67e8f9" },
  { lvl: 6, title: "Minefield Titan", mechanic: "zones", body: "#3b82f6", shade: "#1e3a8a", visor: "#dbeafe", accent: "#60a5fa", stripe: "#93c5fd" },
  { lvl: 7, title: "Drone Broodmother", mechanic: "minions", body: "#a855f7", shade: "#4c1d95", visor: "#f3e8ff", accent: "#c084fc", stripe: "#d8b4fe" },
  { lvl: 8, title: "Shockwave Core", mechanic: "pulse", body: "#ec4899", shade: "#831843", visor: "#fce7f3", accent: "#f472b6", stripe: "#f9a8d4" },
  { lvl: 9, title: "Solar Prism", mechanic: "laser", body: "#f59e0b", shade: "#78350f", visor: "#fef3c7", accent: "#fbbf24", stripe: "#fde68a" },
  { lvl: 10, title: "Abyssal Zones", mechanic: "zones", body: "#14b8a6", shade: "#134e4a", visor: "#ccfbf1", accent: "#2dd4bf", stripe: "#5eead4" },
  { lvl: 11, title: "Hive Commander", mechanic: "minions", body: "#84cc16", shade: "#365314", visor: "#ecfccb", accent: "#a3e635", stripe: "#bef264" },
  { lvl: 12, title: "Sonic Overdrive", mechanic: "pulse", body: "#6366f1", shade: "#312e81", visor: "#e0e7ff", accent: "#818cf8", stripe: "#a5b4fc" },
  { lvl: 13, title: "Crimson Beam", mechanic: "laser", body: "#e11d48", shade: "#881337", visor: "#ffe4e6", accent: "#fb7185", stripe: "#fda4af" },
  { lvl: 14, title: "Inferno Mortar", mechanic: "zones", body: "#ea580c", shade: "#7c2d12", visor: "#ffedd5", accent: "#fb923c", stripe: "#fdba74" },
  { lvl: 15, title: "Mecha Factory", mechanic: "minions", body: "#0ea5e9", shade: "#0c4a6e", visor: "#e0f2fe", accent: "#38bdf8", stripe: "#7dd3fc" },
  { lvl: 16, title: "Gravity Pulse", mechanic: "pulse", body: "#d946ef", shade: "#701a75", visor: "#fae8ff", accent: "#e879f9", stripe: "#f0abfc" },
  { lvl: 17, title: "Railgun Colossus", mechanic: "laser", body: "#f43f5e", shade: "#9f1239", visor: "#ffe4e6", accent: "#fda4af", stripe: "#fecdd3" },
  { lvl: 18, title: "Cataclysm Zones", mechanic: "zones", body: "#eab308", shade: "#713f12", visor: "#fef9c3", accent: "#fde047", stripe: "#fef08a" },
  { lvl: 19, title: "Legion Dreadnought", mechanic: "minions", body: "#10b981", shade: "#064e3b", visor: "#d1fae5", accent: "#34d399", stripe: "#6ee7b7" },
  { lvl: 20, title: "Omega Sovereign", mechanic: "pulse", body: "#38bdf8", shade: "#082f49", visor: "#ffffff", accent: "#fde047", stripe: "#67e8f9" }
];

const player = { x: 70, y: 220, speed: 4.8, radius: 17, aimAngle: 0, walkPhase: 0 };
const startPad = { x: 70, y: 220, radius: 30 };
const exitPad = { x: 720, y: 220, radius: 32 };
const keys = {}, obstacles = [], fallingTiles = [], camels = [], cars = [], zooAnimals = [], enemies = [], projectiles = [], enemyProjectiles = [], particles = [];

let nameSelectHits = [];
let homeButtons = [];
let pauseHudButtons = [];
let deathOverlayHits = [];
let shopOverlayHits = [];
let accessoriesOverlayHits = [];
let settingsOverlayHits = [];
let pvpLobbyHits = [];
let friendsOverlayHits = [];
let bossMapHits = [];
let selectedShopWeaponId = "pistol";

function getDisplayName() {
  return (state.playerName && state.playerName.trim()) || "Robot";
}

function getUniqueTag() {
  return ensureUniquePlayerTag();
}

function normalizeUniqueTag(raw) {
  const trimmed = (raw || "").trim();
  if (!trimmed) return "";
  const parts = trimmed.split("#");
  const pName = (parts[0] || "Player").trim().slice(0, 14) || "Player";
  const pCode = (parts[1] || generateFourDigitTagCode()).replace(/[^0-9]/g, "").slice(0, 4).padEnd(4, "0");
  return `${pName}#${pCode}`;
}

function buildProfileFromTag(tagStr) {
  const normalized = normalizeUniqueTag(tagStr);
  if (!normalized) return null;
  const existingFriend = netState.friends.find((f) => f.tag.toLowerCase() === normalized.toLowerCase());
  const pName = normalized.split("#")[0];
  let hash = 0;
  for (let i = 0; i < normalized.length; i++) {
    hash = (hash * 31 + normalized.charCodeAt(i)) % 100000;
  }
  const skinKeys = Object.keys(skins);
  const pickedSkin = existingFriend?.skin && skins[existingFriend.skin]
    ? existingFriend.skin
    : skinKeys[hash % skinKeys.length];

  return {
    tag: normalized,
    name: pName,
    online: existingFriend ? Boolean(existingFriend.online) : (hash % 3 !== 0),
    level: existingFriend?.level || (1 + (hash % 85)),
    coins: existingFriend?.coins ?? (120 + ((hash * 17) % 4500)),
    skin: pickedSkin
  };
}

function searchPlayerByUniqueTag() {
  const entered = prompt("Search Player by Unique Tag (e.g., Nova#4821):");
  if (!entered || !entered.trim()) return;
  const tag = normalizeUniqueTag(entered);
  if (tag.toLowerCase() === getUniqueTag().toLowerCase()) {
    alert("That is your own Unique Tag!");
    return;
  }
  if (netState.blockedTags.some((t) => t.toLowerCase() === tag.toLowerCase())) {
    alert("This player is blocked.");
    return;
  }
  if (netState.connected && netState.socket) {
    netState.socket.emit("search_player_tag", { tag });
  }
  state.inspectedProfile = buildProfileFromTag(tag);
}

function sendFriendRequestToProfile(profile) {
  if (!profile) return;
  const tag = profile.tag;
  if (netState.friends.some((f) => f.tag.toLowerCase() === tag.toLowerCase())) {
    alert("You are already friends!");
    return;
  }
  if (netState.outgoingRequests.some((r) => r.toLowerCase() === tag.toLowerCase())) {
    alert("Friend request already sent!");
    return;
  }
  netState.outgoingRequests.push(tag);
  if (netState.connected && netState.socket) {
    netState.socket.emit("send_friend_request", {
      fromTag: getUniqueTag(),
      fromName: getDisplayName(),
      toTag: tag,
      level: state.level,
      coins: state.coins,
      skin: state.skin
    });
  }
  saveProgress();
  alert(`Friend request sent to ${tag}!`);
}

function acceptFriendRequest(reqItem) {
  if (!reqItem) return;
  netState.incomingRequests = netState.incomingRequests.filter((r) => r.tag.toLowerCase() !== reqItem.tag.toLowerCase());
  if (!netState.friends.some((f) => f.tag.toLowerCase() === reqItem.tag.toLowerCase())) {
    netState.friends.push({
      tag: reqItem.tag,
      name: reqItem.name || reqItem.tag.split("#")[0],
      online: reqItem.online !== false,
      level: reqItem.level || 1,
      coins: reqItem.coins ?? 0,
      skin: reqItem.skin || "cyber"
    });
  }
  if (netState.connected && netState.socket) {
    netState.socket.emit("respond_friend_request", {
      fromTag: getUniqueTag(),
      targetTag: reqItem.tag,
      accepted: true
    });
  }
  saveProgress();
}

function declineFriendRequest(reqItem) {
  if (!reqItem) return;
  netState.incomingRequests = netState.incomingRequests.filter((r) => r.tag.toLowerCase() !== reqItem.tag.toLowerCase());
  if (netState.connected && netState.socket) {
    netState.socket.emit("respond_friend_request", {
      fromTag: getUniqueTag(),
      targetTag: reqItem.tag,
      accepted: false
    });
  }
  saveProgress();
}

function simulateIncomingRequestForTesting() {
  const sampleTag = `Player#${generateFourDigitTagCode()}`;
  const prof = buildProfileFromTag(sampleTag);
  if (!prof) return;
  if (netState.incomingRequests.some((r) => r.tag.toLowerCase() === prof.tag.toLowerCase())) return;
  netState.incomingRequests.push({
    tag: prof.tag,
    name: prof.name,
    online: true,
    level: prof.level,
    coins: prof.coins,
    skin: prof.skin
  });
  saveProgress();
}

function blockProfile(profile) {
  if (!profile) return;
  const tag = profile.tag;
  if (!netState.blockedTags.includes(tag)) netState.blockedTags.push(tag);
  netState.friends = netState.friends.filter((f) => f.tag.toLowerCase() !== tag.toLowerCase());
  netState.incomingRequests = netState.incomingRequests.filter((r) => r.tag.toLowerCase() !== tag.toLowerCase());
  if (netState.connected && netState.socket) {
    netState.socket.emit("block_player", { fromTag: getUniqueTag(), targetTag: tag });
  }
  state.inspectedProfile = null;
  saveProgress();
  alert(`Blocked ${tag}.`);
}

function reportProfile(profile) {
  if (!profile) return;
  const reason = prompt(`Report ${profile.tag} — enter reason (e.g., Cheating, Toxicity, Spam):`) || "General";
  if (!netState.reportedTags.includes(profile.tag)) netState.reportedTags.push(profile.tag);
  if (netState.connected && netState.socket) {
    netState.socket.emit("report_player", { fromTag: getUniqueTag(), targetTag: profile.tag, reason });
  }
  saveProgress();
  alert(`Report submitted for ${profile.tag}.`);
}

function requestNameChangeFromSettings() {
  if (!state.freeNameChangeUsed) {
    const nextName = prompt("First name change is FREE! Enter your new name:");
    if (nextName && nextName.trim()) {
      state.playerName = nextName.trim().slice(0, 14);
      state.freeNameChangeUsed = true;
      ensureUniquePlayerTag();
      saveProgress();
    }
    return;
  }
  if (state.coins < NAME_CHANGE_COST) {
    alert(`Changing your name again costs ${NAME_CHANGE_COST} coins!`);
    return;
  }
  const nextName = prompt(`Changing name costs ${NAME_CHANGE_COST} coins. Enter your new name:`);
  if (nextName && nextName.trim()) {
    state.coins -= NAME_CHANGE_COST;
    state.playerName = nextName.trim().slice(0, 14);
    ensureUniquePlayerTag();
    saveProgress();
  }
}

const musicEngine = {
  ctx: null,
  timerId: null,
  step: 0,
  notes: [110, 130.81, 146.83, 164.81, 196.00, 164.81, 146.83, 130.81],
  lead: [440, 523.25, 587.33, 659.25, 783.99, 659.25, 587.33, 440],
  ensureCtx() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) this.ctx = new AudioCtx();
    }
    if (this.ctx && this.ctx.state === "suspended") {
      this.ctx.resume().catch(() => {});
    }
  },
  playBeat() {
    if (!state.musicEnabled || state.musicVolume <= 0 || !this.ctx || this.ctx.state !== "running") return;
    const now = this.ctx.currentTime;
    const bassFreq = this.notes[this.step % this.notes.length];
    const leadFreq = this.lead[(this.step * 2) % this.lead.length];

    const oscBass = this.ctx.createOscillator();
    const gainBass = this.ctx.createGain();
    oscBass.type = "sawtooth";
    oscBass.frequency.setValueAtTime(bassFreq, now);
    gainBass.gain.setValueAtTime(0.08 * state.musicVolume, now);
    gainBass.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
    oscBass.connect(gainBass);
    gainBass.connect(this.ctx.destination);
    oscBass.start(now);
    oscBass.stop(now + 0.23);

    if (this.step % 2 === 0) {
      const oscLead = this.ctx.createOscillator();
      const gainLead = this.ctx.createGain();
      oscLead.type = "triangle";
      oscLead.frequency.setValueAtTime(leadFreq, now);
      gainLead.gain.setValueAtTime(0.06 * state.musicVolume, now);
      gainLead.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
      oscLead.connect(gainLead);
      gainLead.connect(this.ctx.destination);
      oscLead.start(now);
      oscLead.stop(now + 0.17);
    }

    this.step += 1;
  },
  startLoop() {
    if (this.timerId) return;
    this.timerId = setInterval(() => this.playBeat(), 210);
  }
};

function setupDuelArenaWallsAndSpawns(w, h) {
  obstacles.length = 0;
  fallingTiles.length = 0;
  camels.length = 0;
  cars.length = 0;
  zooAnimals.length = 0;
  enemies.length = 0;
  projectiles.length = 0;
  enemyProjectiles.length = 0;
  particles.length = 0;
  state.boss = null;
  state.bossZones = [];
  state.bossMinions = [];
  state.bossLaserBeam = null;

  const cx = w * 0.5;
  const cy = h * 0.5;

  const arenaWalls = [
    { x: cx - 22, y: cy - 64, w: 44, h: 26, kind: "building", height3d: 16, seed: 101 },
    { x: cx - 22, y: cy + 38, w: 44, h: 26, kind: "building", height3d: 16, seed: 202 },
    { x: cx - 140, y: cy - 22, w: 30, h: 44, kind: "building", height3d: 16, seed: 303 },
    { x: cx + 110, y: cy - 22, w: 30, h: 44, kind: "building", height3d: 16, seed: 404 }
  ];
  for (const wall of arenaWalls) obstacles.push(wall);

  player.x = Math.max(52, w * 0.16);
  player.y = h * 0.5;
  player.aimAngle = 0;

  netState.opponent = {
    id: netState.opponent?.id || `opp_${generateUniqueCode(4)}`,
    name: netState.opponent?.name || `Rival_${generateUniqueCode(3)}`,
    tag: netState.opponent?.tag || `Rival#${generateFourDigitTagCode()}`,
    x: Math.min(w - 52, w * 0.84),
    y: h * 0.5,
    aimAngle: Math.PI,
    skin: netState.opponent?.skin || "crimson",
    shape: netState.opponent?.shape || "striker",
    hp: 100,
    weapon: netState.opponent?.weapon || "pistol",
    moveTimer: 24,
    vx: 0,
    vy: 0
  };
}

function openPvpLobby() {
  musicEngine.ensureCtx();
  musicEngine.startLoop();
  state.pvpLobbyOpen = true;
  closeOtherModals("pvp");
  netState.myReady = false;
  netState.opponentReady = false;
  netState.guestConnected = false;
}

function beginPvpWeaponSelectionPhase() {
  const wager = netState.pvpMode === "wager" ? netState.wagerAmount : 0;
  if (wager > 0) {
    if (state.coins < wager) {
      alert(`Not enough coins for a ${wager} wager!`);
      return false;
    }
    state.coins -= wager;
    netState.lockedWagerAmount = wager;
    saveProgress();
  } else {
    netState.lockedWagerAmount = 0;
  }

  const cw = el.canvas ? el.canvas.width : 800;
  const ch = el.canvas ? el.canvas.height : 450;

  state.pvpLobbyOpen = false;
  state.screen = "playing";
  state.mode = "pvp1v1";
  state.maxBattery = 100;
  state.battery = 100;
  state.deathAnim = null;
  state.paused = false;
  state.pointerDown = false;

  setupDuelArenaWallsAndSpawns(cw, ch);
  netState.pvpPhase = "weapon_select";
  netState.pvpWeaponChoice = "pistol";
  netState.weaponSelectTimer = 5.0;
  netState.countdownTimer = 3.0;
  netState.fightBannerTimer = 0;
  return true;
}

function setupTournamentArena(w, h) {
  obstacles.length = 0;
  fallingTiles.length = 0;
  camels.length = 0;
  cars.length = 0;
  zooAnimals.length = 0;
  enemies.length = 0;
  projectiles.length = 0;
  enemyProjectiles.length = 0;
  particles.length = 0;
  state.boss = null;
  state.bossZones = [];
  state.bossMinions = [];
  state.bossLaserBeam = null;

  const cx = w * 0.5;
  const cy = h * 0.5;
  const maxZoneRadius = Math.max(120, Math.min(w, h) * 0.45);
  const minZoneRadius = 24;

  const wallDefs = [
    { x: cx - 22, y: cy - 55, w: 44, h: 24, kind: "building", height3d: 16, seed: 11 },
    { x: cx - 22, y: cy + 31, w: 44, h: 24, kind: "building", height3d: 16, seed: 22 },
    { x: cx - 125, y: cy - 18, w: 28, h: 36, kind: "building", height3d: 16, seed: 33 },
    { x: cx + 97, y: cy - 18, w: 28, h: 36, kind: "building", height3d: 16, seed: 44 }
  ];
  for (const wd of wallDefs) obstacles.push(wd);

  const spawnCount = Math.max(2, netState.tourneySize || 4);
  const spawns = [];
  for (let i = 0; i < spawnCount; i++) {
    const ang = (Math.PI * 2 * i) / spawnCount - Math.PI * 0.25;
    spawns.push({
      x: cx + Math.cos(ang) * Math.min(w * 0.32, 195),
      y: cy + Math.sin(ang) * Math.min(h * 0.32, 125)
    });
  }

  player.x = spawns[0].x;
  player.y = spawns[0].y;
  player.aimAngle = Math.atan2(cy - player.y, cx - player.x);

  const skinKeys = Object.keys(skins);
  const shapeKeys = Object.keys(robotShapes);
  const rivals = [];
  for (let i = 1; i < spawns.length; i++) {
    const sp = spawns[i];
    rivals.push({
      id: `rival_${i}_${generateUniqueCode(3)}`,
      name: `Bot_${i}`,
      tag: `Bot#${generateFourDigitTagCode()}`,
      x: sp.x,
      y: sp.y,
      radius: player.radius,
      hp: 100,
      maxHp: 100,
      aimAngle: Math.atan2(cy - sp.y, cx - sp.x),
      skin: skinKeys[(i * 3) % skinKeys.length],
      shape: shapeKeys[i % shapeKeys.length],
      shootCooldown: 32 + i * 10,
      moveTimer: 20 + i * 10,
      vx: 0,
      vy: 0
    });
  }

  state.maxBattery = 100;
  state.battery = 100;
  state.deathAnim = null;
  state.paused = false;

  netState.tourneyArena = {
    cx,
    cy,
    zoneRadius: maxZoneRadius,
    maxZoneRadius,
    minZoneRadius,
    elapsedSec: 0,
    maxDurationSec: TOURNEY_MAX_DURATION_SEC,
    zoneTickTimer: 0,
    rivals
  };
}

function startTournamentMatch(w, h) {
  musicEngine.ensureCtx();
  musicEngine.startLoop();
  state.screen = "playing";
  state.mode = "tournament";
  closeOtherModals("none");
  state.pointerDown = false;
  setupTournamentArena(w || (el.canvas ? el.canvas.width : 800), h || (el.canvas ? el.canvas.height : 450));
}

function initMultiplayerClient() {
  if (typeof io !== "function" || netState.socket) return;
  const socket = io(MULTIPLAYER_URL, { autoConnect: true });
  netState.socket = socket;

  socket.on("connect", () => {
    netState.connected = true;
    netState.myId = socket.id;
    socket.emit("register_player", {
      id: socket.id,
      name: getDisplayName(),
      tag: getUniqueTag(),
      level: state.level,
      coins: state.coins,
      skin: state.skin,
      shape: state.robotShape
    });
  });

  socket.on("disconnect", () => {
    netState.connected = false;
  });

  socket.on("player_profile_found", (prof) => {
    if (prof && prof.tag) {
      state.inspectedProfile = {
        tag: prof.tag,
        name: prof.name || prof.tag.split("#")[0],
        online: Boolean(prof.online),
        level: prof.level ?? 1,
        coins: prof.coins ?? 0,
        skin: skins[prof.skin] ? prof.skin : "cyber"
      };
    }
  });

  socket.on("incoming_friend_request", (reqData) => {
    if (!reqData || !reqData.tag) return;
    if (netState.blockedTags.includes(reqData.tag)) return;
    if (netState.friends.some((f) => f.tag.toLowerCase() === reqData.tag.toLowerCase())) return;
    if (!netState.incomingRequests.some((r) => r.tag.toLowerCase() === reqData.tag.toLowerCase())) {
      netState.incomingRequests.push({
        tag: reqData.tag,
        name: reqData.name || reqData.tag.split("#")[0],
        online: true,
        level: reqData.level ?? 1,
        coins: reqData.coins ?? 0,
        skin: skins[reqData.skin] ? reqData.skin : "cyber"
      });
      saveProgress();
    }
  });

  socket.on("friend_request_accepted", (friendData) => {
    if (!friendData || !friendData.tag) return;
    netState.outgoingRequests = netState.outgoingRequests.filter((t) => t.toLowerCase() !== friendData.tag.toLowerCase());
    if (!netState.friends.some((f) => f.tag.toLowerCase() === friendData.tag.toLowerCase())) {
      netState.friends.push({
        tag: friendData.tag,
        name: friendData.name || friendData.tag.split("#")[0],
        online: true,
        level: friendData.level ?? 1,
        coins: friendData.coins ?? 0,
        skin: skins[friendData.skin] ? friendData.skin : "cyber"
      });
      saveProgress();
    }
  });

  socket.on("room_1v1_created", ({ code }) => {
    netState.roomCode = code;
    netState.hostConnected = true;
  });

  socket.on("room_1v1_ready", ({ code, hostId, guestId, pvpMode, wagerAmount }) => {
    netState.joinedRoomCode = code;
    netState.guestConnected = true;
    netState.pvpMode = pvpMode === "wager" ? "wager" : "friendly";
    if (WAGER_AMOUNTS.includes(wagerAmount)) netState.wagerAmount = wagerAmount;
    const oppId = hostId === socket.id ? guestId : hostId;
    if (oppId) {
      netState.opponent = {
        id: oppId,
        name: `Player_${generateUniqueCode(3)}`,
        tag: `Player#${generateFourDigitTagCode()}`,
        x: 640,
        y: 220,
        aimAngle: Math.PI,
        skin: "crimson",
        shape: "striker",
        hp: 100
      };
    }
  });

  socket.on("pvp_1v1_ready_status", ({ ready }) => {
    netState.opponentReady = Boolean(ready);
  });

  socket.on("opponent_1v1_state", ({ fromId, payload }) => {
    if (!payload) return;
    netState.opponent = {
      id: fromId,
      name: payload.name || netState.opponent?.name || `Player_${generateUniqueCode(3)}`,
      tag: payload.tag || netState.opponent?.tag || `Player#${generateFourDigitTagCode()}`,
      x: payload.x ?? 640,
      y: payload.y ?? 220,
      aimAngle: payload.aimAngle ?? Math.PI,
      skin: payload.skin || "crimson",
      shape: payload.shape || "striker",
      hp: payload.hp ?? 100,
      weapon: payload.weapon || netState.opponent?.weapon || "pistol"
    };
  });

  socket.on("match_1v1_over", ({ winnerId, wagerAmount }) => {
    const won = winnerId === socket.id;
    const pot = (wagerAmount || netState.lockedWagerAmount || 0) * 2;
    if (won && pot > 0) {
      state.coins += pot;
      saveProgress();
      alert(`1v1 Victory! You won ${pot} coins!`);
    } else {
      alert(won ? "1v1 Victory!" : "1v1 Defeat!");
    }
    netState.lockedWagerAmount = 0;
    netState.pvpPhase = "none";
    netState.opponent = null;
    state.mode = "normal";
    state.screen = "home";
  });

  socket.on("tournament_update", (t) => {
    netState.tournament = t;
  });

  socket.on("error_msg", ({ message }) => {
    if (message) alert(message);
  });
}

function send1v1State() {
  if (!netState.socket || !netState.connected || state.mode !== "pvp1v1") return;
  const activeCode = netState.joinedRoomCode || netState.roomCode;
  if (!activeCode) return;
  netState.socket.emit("player_1v1_state", {
    code: activeCode,
    payload: {
      name: getDisplayName(),
      tag: getUniqueTag(),
      x: player.x,
      y: player.y,
      aimAngle: player.aimAngle,
      skin: state.skin,
      shape: state.robotShape,
      hp: state.battery,
      weapon: netState.pvpWeaponChoice
    }
  });
}

function getWeaponStats(weaponId) {
  if (state.mode === "pvp1v1") {
    const dw = equalizedDuelWeapons[weaponId] || equalizedDuelWeapons.pistol;
    return { ...dw, upg: { power: 0, speed: 0, strength: 0 }, life: dw.life || 78 };
  }
  if (state.mode === "tournament") {
    const tw = tournamentWeapons[weaponId] || tournamentWeapons.pistol;
    return { ...tw, upg: { power: 0, speed: 0, strength: 0 }, life: tw.life || 75 };
  }
  const base = weapons[weaponId] || weapons.pistol;
  const upg = state.weaponUpgrades[weaponId] || { power: 0, speed: 0, strength: 0 };
  return {
    ...base,
    upg,
    damage: base.damage * (1 + upg.power * 0.28),
    cooldown: Math.max(2, Math.round(base.cooldown * Math.pow(0.84, upg.speed))),
    speed: base.speed * (1 + upg.strength * 0.14),
    life: Math.round(78 * (1 + upg.strength * 0.12))
  };
}

function getUpgradeCost(weaponId, statKey) {
  const upg = (state.weaponUpgrades[weaponId] && state.weaponUpgrades[weaponId][statKey]) || 0;
  return 55 + upg * 40;
}

function saveProgress() {
  try {
    const payload = {
      coins: state.coins,
      score: state.score,
      level: state.level,
      secretLevel: state.secretLevel,
      highestBossCleared: state.highestBossCleared,
      robotShape: state.robotShape,
      ownedShapes: state.ownedShapes,
      skin: state.skin,
      weapon: state.weapon,
      ownedWeapons: state.ownedWeapons,
      ownedSkins: state.ownedSkins,
      weaponUpgrades: state.weaponUpgrades,
      ownedAccessories: state.ownedAccessories,
      equippedAccessories: state.equippedAccessories,
      musicEnabled: state.musicEnabled,
      musicVolume: state.musicVolume,
      tourneyWeapon: netState.tourneyWeapon,
      playerName: state.playerName,
      uniqueTag: state.uniqueTag,
      nameSetOnce: state.nameSetOnce,
      freeNameChangeUsed: state.freeNameChangeUsed,
      friends: netState.friends,
      incomingRequests: netState.incomingRequests,
      outgoingRequests: netState.outgoingRequests,
      blockedTags: netState.blockedTags,
      reportedTags: netState.reportedTags
    };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
  } catch (err) {}
}

function loadProgress() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return;
    const data = JSON.parse(raw);
    if (typeof data.playerName === "string") state.playerName = data.playerName.slice(0, 14);
    if (typeof data.uniqueTag === "string") state.uniqueTag = data.uniqueTag;
    if (typeof data.nameSetOnce === "boolean") state.nameSetOnce = data.nameSetOnce;
    if (typeof data.freeNameChangeUsed === "boolean") state.freeNameChangeUsed = data.freeNameChangeUsed;
    if (Array.isArray(data.friends)) {
      netState.friends = data.friends.filter((f) => f && typeof f.tag === "string" && typeof f.name === "string");
    }
    if (Array.isArray(data.incomingRequests)) {
      netState.incomingRequests = data.incomingRequests.filter((r) => r && typeof r.tag === "string");
    }
    if (Array.isArray(data.outgoingRequests)) {
      netState.outgoingRequests = data.outgoingRequests.filter((t) => typeof t === "string");
    }
    if (Array.isArray(data.blockedTags)) {
      netState.blockedTags = data.blockedTags.filter((t) => typeof t === "string");
    }
    if (Array.isArray(data.reportedTags)) {
      netState.reportedTags = data.reportedTags.filter((t) => typeof t === "string");
    }
    if (state.nameSetOnce && state.playerName) {
      ensureUniquePlayerTag();
      state.screen = "home";
    }
    if (typeof data.coins === "number" && Number.isFinite(data.coins)) state.coins = Math.max(0, data.coins);
    if (typeof data.score === "number" && Number.isFinite(data.score)) state.score = Math.max(0, data.score);
    if (typeof data.level === "number" && Number.isFinite(data.level)) state.level = Math.max(1, Math.min(state.maxLevel, Math.floor(data.level)));
    if (typeof data.secretLevel === "number" && Number.isFinite(data.secretLevel)) state.secretLevel = Math.max(1, Math.min(state.maxSecretLevel, Math.floor(data.secretLevel)));
    if (typeof data.highestBossCleared === "number" && Number.isFinite(data.highestBossCleared)) {
      state.highestBossCleared = Math.max(0, Math.min(state.maxSecretLevel, Math.floor(data.highestBossCleared)));
    }
    if (typeof data.robotShape === "string" && robotShapes[data.robotShape]) state.robotShape = data.robotShape;
    if (Array.isArray(data.ownedShapes)) {
      const validSh = data.ownedShapes.filter((s) => robotShapes[s]);
      if (validSh.length > 0) {
        if (!validSh.includes("scout")) validSh.unshift("scout");
        state.ownedShapes = validSh;
      }
    }
    if (typeof data.skin === "string" && skins[data.skin]) state.skin = data.skin;
    if (typeof data.weapon === "string" && weapons[data.weapon]) {
      state.weapon = data.weapon;
      selectedShopWeaponId = data.weapon;
    }
    if (typeof data.tourneyWeapon === "string" && tournamentWeapons[data.tourneyWeapon]) {
      netState.tourneyWeapon = data.tourneyWeapon;
    }
    if (typeof data.musicEnabled === "boolean") state.musicEnabled = data.musicEnabled;
    if (typeof data.musicVolume === "number" && Number.isFinite(data.musicVolume)) {
      state.musicVolume = Math.max(0, Math.min(1, data.musicVolume));
    }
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
    if (data.weaponUpgrades && typeof data.weaponUpgrades === "object") {
      state.weaponUpgrades = data.weaponUpgrades;
    }
    if (Array.isArray(data.ownedAccessories)) {
      const validIds = new Set(accessoriesCatalog.map((a) => a.id));
      state.ownedAccessories = data.ownedAccessories.filter((id) => validIds.has(id));
    }
    if (data.equippedAccessories && typeof data.equippedAccessories === "object") {
      const validIds = new Set(accessoriesCatalog.map((a) => a.id));
      for (const cat of accessoryCategories) {
        const val = data.equippedAccessories[cat.id];
        state.equippedAccessories[cat.id] = typeof val === "string" && validIds.has(val) ? val : null;
      }
    }
  } catch (err) {}
}

function seededRandom(seed) {
  let s = Math.abs(Math.floor(seed)) % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return Math.min(0.999999, Math.max(0, (s - 1) / 2147483646));
  };
}

function circleHitsBox(cx, cy, r, box) {
  if (!box) return false;
  const dx = cx - Math.max(box.x, Math.min(cx, box.x + box.w));
  const dy = cy - Math.max(box.y, Math.min(cy, box.y + box.h));
  return dx * dx + dy * dy < r * r;
}

function resolveBoxCollisions(entity) {
  if (!entity) return;
  for (let pass = 0; pass < 2; pass++) {
    for (const box of obstacles) {
      if (!circleHitsBox(entity.x, entity.y, entity.radius, box)) continue;
      const dx = entity.x - Math.max(box.x, Math.min(entity.x, box.x + box.w));
      const dy = entity.y - Math.max(box.y, Math.min(entity.y, box.y + box.h));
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
}

function getDifficulty(lvl) {
  const safeLvl = Math.max(1, lvl);
  return {
    botCount: Math.min(7, 2 + Math.floor(safeLvl * 0.6)),
    botSpeedBoost: Math.min(1.55, 0.1 + (safeLvl - 1) * 0.035),
    botHpBoost: Math.floor((safeLvl - 1) / 4),
    cooldownFactor: Math.max(0.7, 1.08 - (safeLvl - 1) * 0.014),
    obsCount: Math.min(7, 4 + Math.floor(safeLvl * 0.3)),
    carSpeed: 1.7 + Math.min(2.1, safeLvl * 0.05),
    camelSpeed: 1.2 + Math.min(1.7, safeLvl * 0.04)
  };
}

function createSecretBoss(w, h, sLvl) {
  const cfg = bossLevelConfigs[(sLvl - 1) % bossLevelConfigs.length];
  const tier = Math.floor((sLvl - 1) / 20);
  const maxHp = Math.round(45 + sLvl * 22 + tier * 50);
  return {
    levelNum: sLvl,
    name: `Boss ${sLvl}: ${cfg.title}`,
    mechanic: cfg.mechanic,
    x: w * 0.72,
    y: h * 0.5,
    vx: 1.6 + Math.min(2.6, sLvl * 0.11),
    vy: (2.0 + Math.min(3.4, sLvl * 0.13)) * (sLvl % 2 === 0 ? -1 : 1),
    radius: Math.min(46, 33 + Math.floor(sLvl * 0.45)),
    hp: maxHp,
    maxHp,
    shootCooldown: Math.max(14, 38 - sLvl),
    specialCooldown: 95,
    shotSpeed: 4.8 + Math.min(3.6, sLvl * 0.16),
    palette: {
      body: cfg.body,
      shade: cfg.shade,
      visor: cfg.visor,
      accent: cfg.accent,
      stripe: cfg.stripe
    },
    angleOffset: 0
  };
}

function findSafePoint(w, h, preferredX, preferredY, margin = 28) {
  const candidate = {
    x: Math.min(w - 90, Math.max(90, preferredX)),
    y: Math.min(h - 46, Math.max(46, preferredY))
  };
  const blocked = obstacles.some((b) => circleHitsBox(candidate.x, candidate.y, margin, b));
  if (!blocked) return candidate;

  for (let offsetY = -60; offsetY <= 60; offsetY += 20) {
    const ty = Math.min(h - 46, Math.max(46, candidate.y + offsetY));
    if (!obstacles.some((b) => circleHitsBox(candidate.x, ty, margin, b))) {
      return { x: candidate.x, y: ty };
    }
  }
  return candidate;
}

function buildMazeObstacles(w, h, lvl, rand, count) {
  obstacles.length = 0;
  zooAnimals.length = 0;
  const colCount = Math.min(3, 2 + Math.floor(lvl / 5));
  const usableLeft = startPad.x + 88;
  const usableRight = exitPad.x - 96;
  const spanX = Math.max(160, usableRight - usableLeft);

  for (let c = 0; c < colCount; c++) {
    const colX = usableLeft + ((c + 0.35) / colCount) * spanX;
    const gapY = 74 + rand() * Math.max(40, h - 148);
    const gapH = Math.max(82, 100 - Math.min(14, lvl));

    if (gapY - gapH * 0.5 > 46) {
      obstacles.push({
        x: colX,
        y: 26,
        w: 20,
        h: Math.max(20, gapY - gapH * 0.5 - 26),
        kind: state.theme === "cinema" ? "hall_wall" : state.theme === "stadium" ? "bleacher" : "building",
        height3d: 16,
        seed: Math.floor(rand() * 999),
        label: state.theme === "cinema" ? `Hall ${c + 1}` : ""
      });
    }
    const lowTop = gapY + gapH * 0.5;
    if (h - 26 - lowTop > 20) {
      obstacles.push({
        x: colX,
        y: lowTop,
        w: 20,
        h: Math.max(20, h - 26 - lowTop),
        kind: state.theme === "cinema" ? "hall_wall" : state.theme === "stadium" ? "bleacher" : "building",
        height3d: 16,
        seed: Math.floor(rand() * 999),
        label: state.theme === "cinema" ? `Hall ${c + 2}` : ""
      });
    }
  }

  const extraCount = Math.max(0, Math.min(count - colCount, 2));
  const storeLabels = ["Fashion", "Sports", "Tech"];
  const foodLabels = ["Pizza", "Burger", "Cafe"];
  for (let i = 0; i < extraCount; i++) {
    const bw = 48 + Math.floor(rand() * 24);
    const bh = 34 + Math.floor(rand() * 18);
    const bx = usableLeft + 25 + rand() * Math.max(30, spanX - bw - 50);
    const by = 52 + rand() * Math.max(30, h - 104 - bh);
    const isFood = i % 2 === 1;
    const kind =
      state.theme === "zoo" ? (i % 2 === 0 ? "cage" : "habitat") :
      state.theme === "mall" ? (isFood ? "restaurant" : "store") :
      state.theme === "antarctica" ? "icewall" :
      state.theme === "desert" ? "tent" :
      state.theme === "market" ? "stall" :
      state.theme === "airport" ? "gate_kiosk" :
      state.theme === "parking" ? "pillar" : "building";

    const box = {
      x: bx, y: by, w: bw, h: bh,
      height3d: 16,
      kind,
      seed: Math.floor(rand() * 999),
      label: state.theme === "mall" ? (isFood ? foodLabels[i % foodLabels.length] : storeLabels[i % storeLabels.length]) : ""
    };
    if (!circleHitsBox(startPad.x, startPad.y, startPad.radius + 36, box) && !circleHitsBox(exitPad.x, exitPad.y, exitPad.radius + 36, box)) {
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

  const safeCp = findSafePoint(w, h, w * 0.5, h * 0.5, 26);
  const reqKills = Math.min(2, 1 + Math.floor(lvl / 6));
  state.levelGate = {
    cpX: safeCp.x,
    cpY: safeCp.y,
    cpRadius: 20,
    checkpointVisited: false,
    killsDone: 0,
    requiredKills: reqKills,
    unlocked: false
  };
}

function buildThemeWorld(w, h, lvl) {
  const safeW = Math.max(360, w || 800);
  const safeH = Math.max(260, h || 450);
  const rand = seededRandom(lvl * 104729 + 313 + (state.mode === "secret" ? 99991 : 0));
  const diff = getDifficulty(state.mode === "secret" ? Math.ceil(lvl * 1.4) : lvl);
  const themeIndex = ((lvl - 1) % themes.length + themes.length) % themes.length;
  state.theme = state.mode === "secret"
    ? themes[(lvl + 1) % themes.length]
    : themes[themeIndex];

  startPad.x = Math.max(60, Math.min(96, safeW * 0.1));
  startPad.y = Math.min(safeH - 54, Math.max(54, (0.28 + rand() * 0.44) * safeH));
  exitPad.x = Math.min(safeW - 64, Math.max(safeW - 108, safeW * 0.9));
  exitPad.y = Math.min(safeH - 54, Math.max(54, (0.25 + rand() * 0.5) * safeH));

  player.x = startPad.x;
  player.y = startPad.y;
  state.levelGate = null;

  fallingTiles.length = 0;
  camels.length = 0;
  cars.length = 0;
  zooAnimals.length = 0;

  if (state.mode === "secret") {
    obstacles.length = 0;
    const bObs = Math.min(4, 2 + Math.floor(lvl / 6));
    for (let i = 0; i < bObs; i++) {
      const bx = safeW * 0.28 + i * 95;
      const by = i % 2 === 0 ? 52 : Math.max(52, safeH - 96);
      obstacles.push({ x: bx, y: by, w: 42, h: 42, kind: "building", height3d: 16, seed: 50 + i });
    }
    return;
  }

  buildMazeObstacles(safeW, safeH, lvl, rand, diff.obsCount);

  const minX = startPad.x + 95;
  const maxX = exitPad.x - 105;

  if (state.theme === "street" || state.theme === "parking") {
    const carColors = ["#ef4444", "#3b82f6", "#f59e0b", "#10b981"];
    const carCount = Math.min(3, 2 + Math.floor(lvl / 5));
    for (let c = 0; c < carCount; c++) {
      const dir = c % 2 === 0 ? 1 : -1;
      const laneY = 64 + ((c + 0.5) / carCount) * Math.max(50, safeH - 128);
      cars.push({
        x: minX + 25 + rand() * Math.max(40, maxX - minX - 50),
        y: laneY,
        w: 42, h: 20, radius: 14,
        vx: dir * (diff.carSpeed + rand() * 0.5),
        color: carColors[c % carColors.length]
      });
    }
  }

  if (state.theme === "antarctica") {
    const tileCount = Math.min(5, 3 + Math.floor(lvl / 4));
    for (let t = 0; t < tileCount; t++) {
      const tx = minX + 25 + rand() * Math.max(30, maxX - minX - 80);
      const ty = 56 + rand() * Math.max(30, safeH - 140);
      if (Math.hypot(tx + 24 - startPad.x, ty + 24 - startPad.y) >= 74 && Math.hypot(tx + 24 - exitPad.x, ty + 24 - exitPad.y) >= 74) {
        fallingTiles.push({ x: tx, y: ty, w: 48, h: 48, state: "solid", timer: 0 });
      }
    }
  }

  if (state.theme === "desert") {
    const camelCount = Math.min(4, 2 + Math.floor(lvl / 4));
    for (let c = 0; c < camelCount; c++) {
      camels.push({
        x: minX + 35 + rand() * Math.max(40, maxX - minX - 70),
        y: 62 + rand() * Math.max(30, safeH - 124),
        radius: 17,
        vx: (rand() > 0.5 ? 1 : -1) * (diff.camelSpeed + rand() * 0.4),
        vy: (rand() > 0.5 ? 1 : -1) * (0.8 + rand() * 0.5),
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
  state.bossZones = [];
  state.bossMinions = [];
  state.bossLaserBeam = null;

  if (state.mode === "pvp1v1" || state.mode === "tournament") return;
  if (state.mode === "secret") {
    state.boss = createSecretBoss(w, h, lvl);
    return;
  }

  const safeW = Math.max(360, w || 800);
  const safeH = Math.max(260, h || 450);
  const diff = getDifficulty(lvl);
  const types = ["aimed", "burst", "rapid", "heavy", "nova"];

  for (let i = 0; i < diff.botCount; i++) {
    const botType = types[(lvl + i) % types.length];
    const rawX = Math.min(safeW - 135, Math.max(safeW * 0.28, safeW * 0.26 + ((i + 0.6) / (diff.botCount + 0.4)) * (safeW * 0.56)));
    const rawY = 54 + ((i * 73 + lvl * 29) % Math.max(50, safeH - 108));
    const pt = findSafePoint(safeW, safeH, rawX, rawY, 24);
    const baseSpeed = botType === "rapid" ? 1.55 : botType === "heavy" ? 0.85 : 1.1;
    const radius = botType === "heavy" ? 20 : botType === "rapid" ? 13 : botType === "nova" ? 16 : 15;
    const hpBase = botType === "heavy" ? 2 : 1;
    const enemy = {
      type: botType,
      x: pt.x,
      y: pt.y,
      radius,
      speed: baseSpeed + diff.botSpeedBoost,
      hp: hpBase + diff.botHpBoost,
      shootCooldown: Math.max(38, Math.round((58 + ((i * 19) % 36)) * diff.cooldownFactor)),
      phase: i * 1.1
    };
    resolveBoxCollisions(enemy);
    enemies.push(enemy);
  }
}

function configureLevel(lvl, modeOverride) {
  if (modeOverride) state.mode = modeOverride;
  if (state.mode === "tournament") {
    startTournamentMatch(el.canvas ? el.canvas.width : 800, el.canvas ? el.canvas.height : 450);
    return;
  }
  if (state.mode === "secret") {
    state.secretLevel = Math.max(1, Math.min(state.maxSecretLevel, Math.floor(lvl) || 1));
  } else {
    state.level = Math.max(1, Math.min(state.maxLevel, Math.floor(lvl) || 1));
  }
  const activeLvl = state.mode === "secret" ? state.secretLevel : state.level;
  state.maxBattery = 100;
  state.battery = 100;
  state.deathAnim = null;
  state.levelTransitionLock = 18;
  state.fireCooldown = 0;
  state.paused = false;
  state.pointerDown = false;
  touchStick.active = false;
  touchStick.touchId = null;
  touchStick.dx = 0;
  touchStick.dy = 0;
  projectiles.length = 0;
  enemyProjectiles.length = 0;
  particles.length = 0;
  state.boss = null;
  state.bossZones = [];
  state.bossMinions = [];
  state.bossLaserBeam = null;

  const w = el.canvas && el.canvas.width >= 360 ? el.canvas.width : 800;
  const h = el.canvas && el.canvas.height >= 260 ? el.canvas.height : 450;
  buildThemeWorld(w, h, activeLvl);
  spawnBotsForLevel(w, h, activeLvl);
  updateHud();
  saveProgress();
}

function closeOtherModals(keep) {
  if (keep !== "shop") state.shopModalOpen = false;
  if (keep !== "acc") state.accessoriesModalOpen = false;
  if (keep !== "settings") state.settingsModalOpen = false;
  if (keep !== "pvp") state.pvpLobbyOpen = false;
  if (keep !== "friends") { state.friendsModalOpen = false; state.inspectedProfile = null; }
  if (keep !== "bossMap") state.bossMapModalOpen = false;
}

function startGameFromHome(mode = "normal", specificLevel = null) {
  musicEngine.ensureCtx();
  musicEngine.startLoop();
  state.screen = "playing";
  state.mode = mode;
  closeOtherModals("none");
  state.pointerDown = false;
  state.paused = false;
  if (mode === "tournament") {
    startTournamentMatch(el.canvas ? el.canvas.width : 800, el.canvas ? el.canvas.height : 450);
  } else if (mode === "secret") {
    configureLevel(specificLevel || state.secretLevel || 1, "secret");
  } else {
    configureLevel(specificLevel || state.level || 1, "normal");
  }
}

function returnToHomeFromGame() {
  state.paused = false;
  state.deathAnim = null;
  state.levelTransitionLock = 0;
  state.boss = null;
  state.bossZones = [];
  state.bossMinions = [];
  state.bossLaserBeam = null;
  state.pointerDown = false;
  touchStick.active = false;
  touchStick.touchId = null;
  touchStick.dx = 0;
  touchStick.dy = 0;
  netState.pvpPhase = "none";
  netState.tourneyArena = null;
  state.mode = "normal";
  state.screen = "home";
  updateHud();
  saveProgress();
}

function openShopWithTab(tab) {
  musicEngine.ensureCtx();
  musicEngine.startLoop();
  state.shopTab = tab || "weapons";
  state.shopModalOpen = true;
  closeOtherModals("shop");
  state.pointerDown = false;
  if (!state.ownedWeapons.includes(selectedShopWeaponId)) {
    selectedShopWeaponId = state.weapon || "pistol";
  }
}

function openAccessoriesModal() {
  musicEngine.ensureCtx();
  musicEngine.startLoop();
  state.accessoriesModalOpen = true;
  closeOtherModals("acc");
  state.pointerDown = false;
}

function openSettingsModal() {
  musicEngine.ensureCtx();
  musicEngine.startLoop();
  state.settingsModalOpen = true;
  closeOtherModals("settings");
  state.pointerDown = false;
}

function openFriendsModal() {
  musicEngine.ensureCtx();
  musicEngine.startLoop();
  state.friendsModalOpen = true;
  state.friendsTab = "friends";
  state.inspectedProfile = null;
  closeOtherModals("friends");
  state.pointerDown = false;
}

function openBossMapModal() {
  musicEngine.ensureCtx();
  musicEngine.startLoop();
  state.bossMapModalOpen = true;
  closeOtherModals("bossMap");
  state.pointerDown = false;
}

function closeOverlays() {
  closeOtherModals("none");
}

function triggerLossAndResetLevel() {
  if (state.deathAnim || state.screen !== "playing") return;
  state.pointerDown = false;
  touchStick.active = false;
  touchStick.touchId = null;
  touchStick.dx = 0;
  touchStick.dy = 0;

  if (state.mode === "pvp1v1") {
    if (netState.socket && netState.connected && netState.opponent) {
      netState.socket.emit("match_1v1_win", {
        code: netState.joinedRoomCode || netState.roomCode,
        winnerId: netState.opponent.id
      });
    }
    spawnBurst(player.x, player.y, "#f43f5e", 26);
    alert("נפסלת ב-1v1!");
    netState.lockedWagerAmount = 0;
    netState.pvpPhase = "none";
    netState.opponent = null;
    state.mode = "normal";
    state.screen = "home";
    return;
  }
  if (state.mode === "tournament") {
    spawnBurst(player.x, player.y, "#f43f5e", 26);
    alert("נפסלת בטורניר!");
    netState.tourneyArena = null;
    state.mode = "normal";
    state.screen = "home";
    return;
  }
  const palette = skins[state.skin] || skins.cyber;
  spawnBurst(player.x, player.y, palette.body, 28);
  spawnBurst(player.x, player.y, "#f43f5e", 22);
  const failedLvl = state.mode === "secret" ? state.secretLevel : state.level;
  state.deathAnim = { x: player.x, y: player.y, timer: 180, maxTimer: 180, failedLevel };
  updateHud();
}

function applyDamage(amount) {
  if (state.deathAnim || state.levelTransitionLock > 0 || state.screen !== "playing" || state.paused) return;
  const safeDmg = Math.max(0, Number(amount) || 0);
  state.battery = Math.max(0, Number((state.battery - safeDmg).toFixed(1)));
  updateHud();
  if (state.battery <= 0) triggerLossAndResetLevel();
}

function resizeCanvas() {
  if (!el.canvas || !ctx) return;
  const rect = el.canvas.getBoundingClientRect();
  const width = Math.max(360, Math.floor(rect.width || el.canvas.width || 800));
  const height = Math.max(260, Math.floor(rect.height || el.canvas.height || 450));
  if (el.canvas.width !== width || el.canvas.height !== height) {
    el.canvas.width = width;
    el.canvas.height = height;
    startPad.x = Math.max(60, Math.min(96, width * 0.1));
    startPad.y = Math.min(height - 54, Math.max(54, startPad.y));
    exitPad.x = Math.min(width - 64, Math.max(width - 108, width * 0.9));
    exitPad.y = Math.min(height - 54, Math.max(54, exitPad.y));
    player.x = Math.min(width - player.radius - 12, Math.max(player.radius + 12, player.x));
    player.y = Math.min(height - player.radius - 12, Math.max(player.radius + 12, player.y));
  }
}

function advanceLevel() {
  if (state.deathAnim || state.levelTransitionLock > 0) return;
  state.levelTransitionLock = 20;
  const perfectClear = Math.ceil(state.battery) >= 100;

  if (state.mode === "secret") {
    const cleared = state.secretLevel;
    if (cleared > state.highestBossCleared) {
      state.highestBossCleared = cleared;
    }
    const reward = 65 + cleared * 5 + (perfectClear ? 20 : 0);
    state.coins += reward;
    state.score += 300;
    state.clearBanner = {
      text: perfectClear ? `Boss ${cleared} Cleared! +${reward} Coins (100 HP!)` : `Boss ${cleared} Cleared! +${reward} Coins`,
      perfect: perfectClear,
      timer: 110
    };
    if (cleared >= state.maxSecretLevel) {
      state.secretLevel = 1;
      state.screen = "home";
      updateHud();
      saveProgress();
      alert("All 20 Bosses Defeated! You are the Robot100 Champion!");
      return;
    }
    configureLevel(cleared + 1, "secret");
    return;
  }
  if (state.level >= state.maxLevel) return;
  const bonus = perfectClear ? 15 : 0;
  const gained = 25 + bonus;
  state.coins += gained;
  state.score += 60;
  state.clearBanner = {
    text: perfectClear ? `Level ${state.level} Clear! +${gained} Coins (100 HP!)` : `Level ${state.level} Clear! +${gained} Coins`,
    perfect: perfectClear,
    timer: 95
  };
  configureLevel(state.level + 1, "normal");
}

function updateHud() {
  const hpVal = Math.max(0, Math.min(100, Math.round(state.battery)));
  if (el.battery) el.battery.textContent = `${hpVal}/100 HP`;
  if (el.level) el.level.textContent = state.mode === "secret" ? `Boss ${state.secretLevel}` : `Lv.${state.level}`;
  if (el.coins) el.coins.textContent = `${state.coins}`;
}

function fireEnemyShot(fromX, fromY, angle, speed = 4.2, color = "#fb7185", radius = 5, fromDuel = false) {
  enemyProjectiles.push({
    x: fromX + Math.cos(angle) * 18,
    y: fromY + Math.sin(angle) * 18,
    vx: Math.cos(angle) * speed,
    vy: Math.sin(angle) * speed,
    color,
    radius,
    life: 150,
    fromDuel
  });
}

function spawnBurst(x, y, color, count = 12) {
  for (let i = 0; i < count; i++) {
    const angle = (Math.PI * 2 * i) / count + Math.random() * 0.4;
    const speed = 1.5 + Math.random() * 3.8;
    particles.push({ x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, life: 22 + Math.random() * 14, maxLife: 36, color });
  }
}

function shoot() {
  if (!el.canvas || state.screen !== "playing" || state.paused || state.shopModalOpen || state.accessoriesModalOpen || state.settingsModalOpen || state.friendsModalOpen || state.bossMapModalOpen || state.deathAnim) return;
  if (state.mode === "pvp1v1" && netState.pvpPhase !== "fight") return;
  if (state.fireCooldown > 0) return;
  if (state.battery <= 0) { triggerLossAndResetLevel(); return; }

  const activeWeaponId =
    state.mode === "pvp1v1" ? netState.pvpWeaponChoice :
    state.mode === "tournament" ? netState.tourneyWeapon :
    state.weapon;
  const wp = getWeaponStats(activeWeaponId);
  state.fireCooldown = wp.cooldown;
  if (state.mode !== "tournament" && state.mode !== "pvp1v1") {
    state.coins += state.coinGainPerShot;
    state.score += state.scorePerShot;
  }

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
      style: wp.style,
      life: wp.life
    });
  }

  spawnBurst(player.x + Math.cos(player.aimAngle) * (player.radius + 6), player.y + Math.sin(player.aimAngle) * (player.radius + 6), wp.color, 6);
  updateHud();
  if (state.mode !== "tournament" && state.mode !== "pvp1v1") saveProgress();
}

function updatePvp1v1SequenceAndCombat(w, h) {
  if (netState.pvpPhase === "weapon_select") {
    netState.weaponSelectTimer = Math.max(0, netState.weaponSelectTimer - 1 / 60);
    if (netState.weaponSelectTimer <= 0) {
      netState.pvpPhase = "countdown";
      netState.countdownTimer = 3.0;
    }
    return;
  }

  if (netState.pvpPhase === "countdown") {
    netState.countdownTimer = Math.max(0, netState.countdownTimer - 1 / 60);
    if (netState.countdownTimer <= 0) {
      netState.pvpPhase = "fight";
      netState.fightBannerTimer = 1.2;
    }
    return;
  }

  if (netState.fightBannerTimer > 0) {
    netState.fightBannerTimer = Math.max(0, netState.fightBannerTimer - 1 / 60);
  }

  if (netState.opponent) {
    if (!netState.connected) {
      const opp = netState.opponent;
      opp.moveTimer = (opp.moveTimer || 0) - 1;
      if (opp.moveTimer <= 0) {
        opp.moveTimer = 26 + Math.floor(Math.random() * 26);
        const ang = Math.atan2(player.y - opp.y, player.x - opp.x) + (Math.random() - 0.5) * 1.4;
        opp.vx = Math.cos(ang) * 1.6;
        opp.vy = Math.sin(ang) * 1.6;
      }
      opp.x = Math.min(w - player.radius - 12, Math.max(player.radius + 12, opp.x + (opp.vx || 0)));
      opp.y = Math.min(h - player.radius - 12, Math.max(player.radius + 12, opp.y + (opp.vy || 0)));
      resolveBoxCollisions({ x: opp.x, y: opp.y, radius: player.radius });
      opp.aimAngle = Math.atan2(player.y - opp.y, player.x - opp.x);
      opp.shootCooldown = (opp.shootCooldown || 42) - 1;
      if (opp.shootCooldown <= 0) {
        opp.shootCooldown = 44;
        fireEnemyShot(opp.x, opp.y, opp.aimAngle + (Math.random() - 0.5) * 0.1, 5.2, "#fb7185", 4.5, true);
      }
    }

    for (let i = projectiles.length - 1; i >= 0; i--) {
      const p = projectiles[i];
      if (Math.hypot(p.x - netState.opponent.x, p.y - netState.opponent.y) < player.radius + 6) {
        netState.opponent.hp = Math.max(0, (netState.opponent.hp || 100) - p.dmg * 12);
        spawnBurst(p.x, p.y, p.color, 10);
        projectiles.splice(i, 1);
        if (netState.opponent.hp <= 0) {
          const pot = netState.lockedWagerAmount * 2;
          if (pot > 0) {
            state.coins += pot;
            saveProgress();
            alert(`1v1 Victory! You won ${pot} coins!`);
          } else {
            alert("1v1 Victory!");
          }
          netState.lockedWagerAmount = 0;
          netState.pvpPhase = "none";
          netState.opponent = null;
          state.mode = "normal";
          state.screen = "home";
          return;
        }
      }
    }
  }

  send1v1State();
}

function updateBossAi(w, h) {
  const b = state.boss;
  if (!b) return;

  b.x += b.vx;
  b.y += b.vy;
  if (b.x < w * 0.35) { b.x = w * 0.35; b.vx = Math.abs(b.vx); }
  if (b.x > w - b.radius - 26) { b.x = w - b.radius - 26; b.vx = -Math.abs(b.vx); }
  if (b.y < b.radius + 48) { b.y = b.radius + 48; b.vy = Math.abs(b.vy); }
  if (b.y > h - b.radius - 36) { b.y = h - b.radius - 36; b.vy = -Math.abs(b.vy); }
  resolveBoxCollisions(b);

  b.angleOffset += 0.04;
  const aim = Math.atan2(player.y - b.y, player.x - b.x);

  if (b.mechanic === "laser") {
    if (!state.bossLaserBeam && --b.specialCooldown <= 0) {
      b.specialCooldown = 165;
      state.bossLaserBeam = {
        angle: aim + (Math.random() - 0.5) * 0.35,
        chargeTimer: 42,
        activeTimer: 26,
        length: Math.max(w, h) * 1.15
      };
    }
    if (state.bossLaserBeam) {
      const beam = state.bossLaserBeam;
      if (beam.chargeTimer > 0) {
        beam.chargeTimer -= 1;
        beam.angle += (aim - beam.angle) * 0.04;
      } else if (beam.activeTimer > 0) {
        beam.activeTimer -= 1;
        const dx = Math.cos(beam.angle);
        const dy = Math.sin(beam.angle);
        const px = player.x - b.x;
        const py = player.y - b.y;
        const proj = px * dx + py * dy;
        if (proj > 0 && proj < beam.length) {
          const perpDist = Math.abs(px * -dy + py * dx);
          if (perpDist < player.radius + 6 && state.tick % 8 === 0) {
            applyDamage(12);
            if (state.deathAnim) return;
          }
        }
      } else {
        state.bossLaserBeam = null;
      }
    }
    if (--b.shootCooldown <= 0) {
      b.shootCooldown = Math.max(24, 52 - b.levelNum);
      fireEnemyShot(b.x, b.y, aim, b.shotSpeed * 0.9, b.palette.accent, 5);
    }
  } else if (b.mechanic === "zones") {
    if (--b.specialCooldown <= 0) {
      b.specialCooldown = Math.max(65, 115 - b.levelNum * 2);
      const zx = Math.min(w - 50, Math.max(50, player.x + (Math.random() - 0.5) * 140));
      const zy = Math.min(h - 50, Math.max(50, player.y + (Math.random() - 0.5) * 120));
      state.bossZones.push({ x: zx, y: zy, radius: 42, timer: 68, maxTimer: 68 });
    }
    if (--b.shootCooldown <= 0) {
      b.shootCooldown = Math.max(26, 56 - b.levelNum);
      fireEnemyShot(b.x, b.y, aim - 0.22, b.shotSpeed * 0.85, b.palette.accent, 5);
      fireEnemyShot(b.x, b.y, aim + 0.22, b.shotSpeed * 0.85, b.palette.accent, 5);
    }
  } else if (b.mechanic === "minions") {
    if (--b.specialCooldown <= 0) {
      b.specialCooldown = Math.max(95, 155 - b.levelNum * 2);
      if (state.bossMinions.length < 5) {
        state.bossMinions.push({
          x: b.x - 24,
          y: b.y + (Math.random() - 0.5) * 30,
          radius: 12,
          speed: 2.0 + Math.min(1.4, b.levelNum * 0.05),
          hp: 2,
          shootCooldown: 55
        });
      }
    }
    if (--b.shootCooldown <= 0) {
      b.shootCooldown = Math.max(28, 58 - b.levelNum);
      fireEnemyShot(b.x, b.y, aim, b.shotSpeed * 0.9, "#fb7185", 5);
    }
  } else {
    if (--b.shootCooldown <= 0) {
      b.shootCooldown = Math.max(22, 46 - b.levelNum);
      const count = 8;
      for (let k = 0; k < count; k++) {
        const ang = b.angleOffset + (Math.PI * 2 * k) / count;
        fireEnemyShot(b.x, b.y, ang, b.shotSpeed * 0.85, b.palette.accent, 5);
      }
    }
  }

  for (let z = state.bossZones.length - 1; z >= 0; z--) {
    const zn = state.bossZones[z];
    zn.timer -= 1;
    if (zn.timer <= 0) {
      spawnBurst(zn.x, zn.y, "#f97316", 18);
      if (Math.hypot(player.x - zn.x, player.y - zn.y) < zn.radius + player.radius * 0.7) {
        applyDamage(16);
        if (state.deathAnim) return;
      }
      state.bossZones.splice(z, 1);
    }
  }

  for (let m = state.bossMinions.length - 1; m >= 0; m--) {
    const mn = state.bossMinions[m];
    const mAng = Math.atan2(player.y - mn.y, player.x - mn.x);
    mn.x += Math.cos(mAng) * mn.speed;
    mn.y += Math.sin(mAng) * mn.speed;
    resolveBoxCollisions(mn);
    if (--mn.shootCooldown <= 0) {
      mn.shootCooldown = 68;
      fireEnemyShot(mn.x, mn.y, mAng, 4.1, "#fde047", 4);
    }
    if (Math.hypot(mn.x - player.x, mn.y - player.y) < mn.radius + player.radius) {
      state.bossMinions.splice(m, 1);
      applyDamage(10);
      if (state.deathAnim) return;
    }
  }

  if (Math.hypot(b.x - player.x, b.y - player.y) < b.radius + player.radius) {
    const away = Math.atan2(player.y - b.y, player.x - b.x);
    player.x = Math.min(w - player.radius - 12, Math.max(player.radius + 12, player.x + Math.cos(away) * 28));
    player.y = Math.min(h - player.radius - 12, Math.max(player.radius + 12, player.y + Math.sin(away) * 28));
    applyDamage(12);
  }
}

function updateTournamentArena(w, h) {
  const arena = netState.tourneyArena;
  if (!arena) return;

  arena.elapsedSec = Math.min(arena.maxDurationSec, arena.elapsedSec + 1 / 60);
  const progress = arena.elapsedSec / arena.maxDurationSec;
  arena.zoneRadius = Math.max(
    arena.minZoneRadius,
    arena.maxZoneRadius - (arena.maxZoneRadius - arena.minZoneRadius) * progress
  );

  arena.zoneTickTimer += 1;
  if (arena.zoneTickTimer >= 30) {
    arena.zoneTickTimer = 0;
    const distFromCenter = Math.hypot(player.x - arena.cx, player.y - arena.cy);
    if (distFromCenter > arena.zoneRadius) {
      applyDamage(6);
      if (state.deathAnim || state.screen !== "playing") return;
    }
    for (let i = arena.rivals.length - 1; i >= 0; i--) {
      const rv = arena.rivals[i];
      if (Math.hypot(rv.x - arena.cx, rv.y - arena.cy) > arena.zoneRadius) {
        rv.hp -= 8;
        if (rv.hp <= 0) {
          spawnBurst(rv.x, rv.y, "#38bdf8", 18);
          arena.rivals.splice(i, 1);
        }
      }
    }
  }

  for (let i = arena.rivals.length - 1; i >= 0; i--) {
    const rv = arena.rivals[i];
    rv.moveTimer -= 1;
    if (rv.moveTimer <= 0) {
      rv.moveTimer = 35 + Math.floor(Math.random() * 35);
      const toCenter = Math.atan2(arena.cy - rv.y, arena.cx - rv.x);
      const distCenter = Math.hypot(rv.x - arena.cx, rv.y - arena.cy);
      const moveAng = distCenter > arena.zoneRadius * 0.72 ? toCenter : Math.random() * Math.PI * 2;
      rv.vx = Math.cos(moveAng) * 1.65;
      rv.vy = Math.sin(moveAng) * 1.65;
    }
    rv.x = Math.min(w - rv.radius - 12, Math.max(rv.radius + 12, rv.x + rv.vx));
    rv.y = Math.min(h - rv.radius - 12, Math.max(rv.radius + 12, rv.y + rv.vy));
    resolveBoxCollisions(rv);

    rv.aimAngle = Math.atan2(player.y - rv.y, player.x - rv.x);
    if (--rv.shootCooldown <= 0) {
      rv.shootCooldown = 46;
      fireEnemyShot(rv.x, rv.y, rv.aimAngle + (Math.random() - 0.5) * 0.14, 4.4, "#fb7185", 4.5);
    }
  }

  for (let i = projectiles.length - 1; i >= 0; i--) {
    const p = projectiles[i];
    for (let r = arena.rivals.length - 1; r >= 0; r--) {
      const rv = arena.rivals[r];
      if (Math.hypot(p.x - rv.x, p.y - rv.y) < rv.radius + 6) {
        rv.hp -= p.dmg * 14;
        projectiles.splice(i, 1);
        if (rv.hp <= 0) {
          spawnBurst(rv.x, rv.y, "#fbbf24", 22);
          arena.rivals.splice(r, 1);
        } else {
          spawnBurst(p.x, p.y, p.color, 7);
        }
        break;
      }
    }
  }

  if (arena.rivals.length === 0) {
    state.coins += 100;
    saveProgress();
    alert("Tournament Champion! +100 Coins!");
    netState.tourneyArena = null;
    state.mode = "normal";
    state.screen = "home";
    return;
  }

  if (arena.elapsedSec >= arena.maxDurationSec) {
    const playerDist = Math.hypot(player.x - arena.cx, player.y - arena.cy);
    const closestRivalDist = Math.min(...arena.rivals.map((r) => Math.hypot(r.x - arena.cx, r.y - arena.cy)));
    if (playerDist <= closestRivalDist) {
      state.coins += 100;
      saveProgress();
      alert("2:00 Zone Closed — You held center and won the Tournament! +100 Coins!");
    } else {
      alert("2:00 Zone Closed — Tournament Ended!");
    }
    netState.tourneyArena = null;
    state.mode = "normal";
    state.screen = "home";
  }
}

function updateSimulation() {
  if (!el.canvas) return;
  resizeCanvas();
  state.tick += 1;
  if (state.levelTransitionLock > 0) state.levelTransitionLock -= 1;

  const w = Math.max(360, el.canvas.width || 800);
  const h = Math.max(260, el.canvas.height || 450);
  if (state.fireCooldown > 0) state.fireCooldown -= 1;

  if (state.clearBanner) {
    state.clearBanner.timer -= 1;
    if (state.clearBanner.timer <= 0) state.clearBanner = null;
  }

  for (let i = particles.length - 1; i >= 0; i--) {
    const pt = particles[i];
    pt.x += pt.vx; pt.y += pt.vy; pt.vx *= 0.96; pt.vy *= 0.96;
    if (--pt.life <= 0) particles.splice(i, 1);
  }

  if (state.screen !== "playing" || state.paused || state.shopModalOpen || state.accessoriesModalOpen || state.settingsModalOpen || state.friendsModalOpen || state.bossMapModalOpen) return;

  if (state.deathAnim) {
    state.deathAnim.timer -= 1;
    if (state.deathAnim.timer <= 0) {
      const lvlToRetry = state.deathAnim.failedLevel || (state.mode === "secret" ? state.secretLevel : state.level);
      configureLevel(lvlToRetry, state.mode);
    }
    return;
  }

  if (state.mode === "pvp1v1") {
    updatePvp1v1SequenceAndCombat(w, h);
    if (state.screen !== "playing") return;
  }

  const canMoveAndFire = state.mode !== "pvp1v1" || netState.pvpPhase === "fight";
  if (canMoveAndFire) {
    if (state.pointerDown) shoot();

    for (const an of zooAnimals) {
      if (!an || !an.box) continue;
      an.phase += 0.04;
      an.offsetX = Math.sin(an.phase) * Math.max(4, an.box.w * 0.22);
      an.
