const STORAGE_KEY = "robot100_en_save_v1";
const MULTIPLAYER_URL = "http://localhost:3000";

const WAGER_AMOUNTS = [50, 100, 200, 400];
const TOURNEY_MAX_DURATION_SEC = 120; // 2 minutes max match length
const NAME_CHANGE_COST = 500;

const state = {
  screen: "name_select", // "name_select" | "home" | "playing"
  mode: "normal", // "normal" | "secret" | "pvp1v1" | "tournament"
  paused: false,
  shopModalOpen: false,
  accessoriesModalOpen: false,
  settingsModalOpen: false,
  pvpLobbyOpen: false,
  friendsModalOpen: false,
  friendsTab: "friends", // "friends" | "requests"
  inspectedProfile: null,
  shopTab: "weapons", // "weapons" | "skins"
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
  coins: 0,
  score: 0,
  coinGainPerShot: 5,
  scorePerShot: 15,
  skin: "cyber",
  weapon: "pistol",
  ownedWeapons: ["pistol"],
  ownedSkins: ["cyber"],
  weaponUpgrades: {},
  theme: "street",
  boss: null,
  deathAnim: null,
  fireCooldown: 0,
  pointerDown: false,
  tick: 0,
  playerName: "",
  uniqueTag: "",
  nameSetOnce: false,
  freeNameChangeUsed: false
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

// Three distinct weapons with equalized overall combat power for 1v1 & arena fairness
const equalizedDuelWeapons = {
  pistol: { id: "pistol", name: "Balanced Pistol", style: "pistol", cooldown: 14, spread: 0.03, pellets: 1, speed: 11.2, damage: 1.0, drain: 2, color: "#38bdf8", life: 78 },
  rifle: { id: "rifle", name: "Balanced Rifle", style: "ar", cooldown: 11, spread: 0.06, pellets: 1, speed: 11.5, damage: 0.82, drain: 2, color: "#34d399", life: 78 },
  smg: { id: "smg", name: "Balanced SMG", style: "smg", cooldown: 8, spread: 0.11, pellets: 1, speed: 10.8, damage: 0.62, drain: 2, color: "#f472b6", life: 72 }
};

const netState = {
  connected: false,
  socket: null,
  myId: null,
  friends: [], // Only mutually confirmed friends
  incomingRequests: [], // Incoming friend requests to accept/decline
  outgoingRequests: [], // Sent friend requests awaiting acceptance
  blockedTags: [],
  reportedTags: [],
  roomCode: generateUniqueCode(5, "", usedRoomCodes),
  joinedRoomCode: "",
  hostConnected: true,
  guestConnected: false,
  myReady: false,
  opponentReady: false,
  pvpMode: "friendly", // "friendly" | "wager"
  wagerAmount: 50,
  lockedWagerAmount: 0,
  pvpPhase: "none", // "none" | "weapon_select" | "countdown" | "fight"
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
const themes = ["street", "zoo", "mall", "antarctica", "desert"];
const themeNamesEn = {
  street: "City Street",
  zoo: "Zoo",
  mall: "Mega Mall",
  antarctica: "Antarctica",
  desert: "Desert"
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
  pistol: { name: "Pistol", style: "pistol", cost: 0, cooldown: 18, spread: 0.04, pellets: 1, speed: 9.2, damage: 0.65, drain: 3, color: "#38bdf8" },
  mk: { name: "MK Blaster", style: "mk", cost: 75, cooldown: 13, spread: 0.06, pellets: 1, speed: 10.5, damage: 0.85, drain: 3, color: "#facc15" },
  smg: { name: "Rapid SMG", style: "smg", cost: 115, cooldown: 7, spread: 0.18, pellets: 1, speed: 10.2, damage: 0.55, drain: 2, color: "#f472b6" },
  ar: { name: "Assault Rifle", style: "ar", cost: 165, cooldown: 10, spread: 0.08, pellets: 1, speed: 12.0, damage: 1.05, drain: 3, color: "#34d399" },
  shotgun: { name: "Scatter Shotgun", style: "shotgun", cost: 210, cooldown: 24, spread: 0.36, pellets: 4, speed: 9.0, damage: 0.65, drain: 5, color: "#fb923c" },
  laser: { name: "Laser Beam", style: "laser", cost: 260, cooldown: 8, spread: 0.02, pellets: 1, speed: 15.5, damage: 1.25, drain: 3, color: "#22d3ee" },
  plasma: { name: "Plasma Twin", style: "plasma", cost: 310, cooldown: 16, spread: 0.12, pellets: 2, speed: 11.2, damage: 1.35, drain: 4, color: "#c084fc" },
  rocket: { name: "Rocket Launcher", style: "rocket", cost: 380, cooldown: 28, spread: 0.06, pellets: 1, speed: 8.6, damage: 2.2, drain: 6, color: "#ef4444" }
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

const bossTemplates = [
  { title: "Gate Keeper", body: "#f43f5e", shade: "#881337", visor: "#ffe4e6", accent: "#fb7185", stripe: "#fda4af", pattern: "aimed" },
  { title: "Iron Ripper", body: "#f97316", shade: "#7c2d12", visor: "#ffedd5", accent: "#fb923c", stripe: "#fdba74", pattern: "twin" },
  { title: "Storm Engine", body: "#eab308", shade: "#713f12", visor: "#fef9c3", accent: "#facc15", stripe: "#fde047", pattern: "spread" },
  { title: "Neon Goliath", body: "#a855f7", shade: "#4c1d95", visor: "#f3e8ff", accent: "#c084fc", stripe: "#d8b4fe", pattern: "spiral" },
  { title: "Metal Slayer", body: "#10b981", shade: "#064e3b", visor: "#d1fae5", accent: "#34d399", stripe: "#6ee7b7", pattern: "rapid" }
];

const player = { x: 70, y: 220, speed: 4.6, radius: 17, aimAngle: 0, walkPhase: 0 };
const startPad = { x: 70, y: 220, radius: 32 };
const exitPad = { x: 720, y: 220, radius: 34 };
const keys = {}, obstacles = [], fallingTiles = [], camels = [], cars = [], zooAnimals = [], enemies = [], projectiles = [], enemyProjectiles = [], particles = [];

let nameSelectHits = [];
let homeButtons = [];
let pauseHudButtons = [];
let shopOverlayHits = [];
let accessoriesOverlayHits = [];
let settingsOverlayHits = [];
let pvpLobbyHits = [];
let friendsOverlayHits = [];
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

function promptAndConfirmInitialName() {
  const current = state.playerName || "";
  const entered = prompt("Enter your player name (you will receive a unique tag to add friends):", current);
  if (entered && entered.trim()) {
    state.playerName = entered.trim().slice(0, 14);
    state.nameSetOnce = true;
    ensureUniquePlayerTag();
    state.screen = "home";
    saveProgress();
  }
}

function requestNameChangeFromSettings() {
  if (!state.nameSetOnce || !state.playerName) {
    promptAndConfirmInitialName();
    return;
  }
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
  state.shopModalOpen = false;
  state.accessoriesModalOpen = false;
  state.settingsModalOpen = false;
  state.friendsModalOpen = false;
  state.inspectedProfile = null;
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
  const rivals = [];
  for (let i = 1; i < spawns.length; i++) {
    const sp = spawns[i];
    const rSkin = skinKeys[(i * 3) % skinKeys.length];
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
      skin: rSkin,
      shootCooldown: 35 + i * 12,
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
  state.shopModalOpen = false;
  state.accessoriesModalOpen = false;
  state.settingsModalOpen = false;
  state.pvpLobbyOpen = false;
  state.friendsModalOpen = false;
  state.inspectedProfile = null;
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
      skin: state.skin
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
      hp: state.battery,
      weapon: netState.pvpWeaponChoice
    }
  });
}

function getWeaponStats(weaponId) {
  if (state.mode === "pvp1v1") {
    const dw = equalizedDuelWeapons[weaponId] || equalizedDuelWeapons.pistol;
    return {
      ...dw,
      upg: { power: 0, speed: 0, strength: 0 },
      life: dw.life || 78
    };
  }
  if (state.mode === "tournament") {
    const tw = tournamentWeapons[weaponId] || tournamentWeapons.pistol;
    return {
      ...tw,
      upg: { power: 0, speed: 0, strength: 0 },
      life: tw.life || 75
    };
  }
  const base = weapons[weaponId] || weapons.pistol;
  const upg = state.weaponUpgrades[weaponId] || { power: 0, speed: 0, strength: 0 };
  return {
    ...base,
    upg,
    damage: base.damage * (1 + upg.power * 0.28),
    cooldown: Math.max(2, Math.round(base.cooldown * Math.pow(0.84, upg.speed))),
    speed: base.speed * (1 + upg.strength * 0.14),
    life: Math.round(75 * (1 + upg.strength * 0.12))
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
  const storeLabels = ["Fashion", "Sports", "Tech"];
  const foodLabels = ["Pizza", "Burger", "Cafe"];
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

  if (state.mode === "pvp1v1" || state.mode === "tournament") return;
  if (state.mode === "secret") {
    state.boss = createSecretBoss(w, h, lvl);
    return;
  }

  const diff = getDifficulty(lvl);
  const types = ["aimed", "burst", "rapid", "heavy", "nova"];
  for (let i = 0; i < diff.botCount; i++) {
    const botType = types[(lvl + i) % types.length];
    const bx = Math.min(w - 135, Math.max(w * 0.36, w * 0.36 + ((i + 1) / (diff.botCount + 1)) * (w * 0.46)));
    const by = 56 + ((i * 73 + lvl * 29) % Math.max(60, h - 108));
    const baseSpeed = botType === "rapid" ? 1.9 : botType === "heavy" ? 0.78 : 1.1;
    const radius = botType === "heavy" ? 22 : botType === "rapid" ? 13 : botType === "nova" ? 18 : 16;
    const hpBase = botType === "heavy" ? 3 : botType === "burst" ? 2 : 1;
    const enemy = {
      type: botType, x: bx, y: by,
      radius,
      speed: baseSpeed + diff.botSpeedBoost,
      hp: hpBase + diff.botHpBoost,
      shootCooldown: Math.max(24, Math.round((52 + ((i * 19) % 45)) * diff.cooldownFactor)),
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
  musicEngine.ensureCtx();
  musicEngine.startLoop();
  state.screen = "playing";
  state.mode = mode;
  state.shopModalOpen = false;
  state.accessoriesModalOpen = false;
  state.settingsModalOpen = false;
  state.pvpLobbyOpen = false;
  state.friendsModalOpen = false;
  state.inspectedProfile = null;
  state.pointerDown = false;
  state.paused = false;
  if (mode === "tournament") {
    startTournamentMatch(el.canvas ? el.canvas.width : 800, el.canvas ? el.canvas.height : 450);
  } else if (mode === "secret") {
    configureLevel(state.secretLevel || 1, "secret");
  } else {
    configureLevel(state.level || 1, "normal");
  }
}

function openShopWithTab(tab) {
  musicEngine.ensureCtx();
  musicEngine.startLoop();
  state.shopTab = tab || "weapons";
  state.shopModalOpen = true;
  state.accessoriesModalOpen = false;
  state.settingsModalOpen = false;
  state.pvpLobbyOpen = false;
  state.friendsModalOpen = false;
  state.inspectedProfile = null;
  state.pointerDown = false;
  if (!state.ownedWeapons.includes(selectedShopWeaponId)) {
    selectedShopWeaponId = state.weapon || "pistol";
  }
}

function openAccessoriesModal() {
  musicEngine.ensureCtx();
  musicEngine.startLoop();
  state.accessoriesModalOpen = true;
  state.shopModalOpen = false;
  state.settingsModalOpen = false;
  state.pvpLobbyOpen = false;
  state.friendsModalOpen = false;
  state.inspectedProfile = null;
  state.pointerDown = false;
}

function openSettingsModal() {
  musicEngine.ensureCtx();
  musicEngine.startLoop();
  state.settingsModalOpen = true;
  state.shopModalOpen = false;
  state.accessoriesModalOpen = false;
  state.pvpLobbyOpen = false;
  state.friendsModalOpen = false;
  state.inspectedProfile = null;
  state.pointerDown = false;
}

function openFriendsModal() {
  musicEngine.ensureCtx();
  musicEngine.startLoop();
  state.friendsModalOpen = true;
  state.friendsTab = "friends";
  state.inspectedProfile = null;
  state.settingsModalOpen = false;
  state.shopModalOpen = false;
  state.accessoriesModalOpen = false;
  state.pvpLobbyOpen = false;
  state.pointerDown = false;
}

function closeOverlays() {
  state.shopModalOpen = false;
  state.accessoriesModalOpen = false;
  state.settingsModalOpen = false;
  state.pvpLobbyOpen = false;
  state.friendsModalOpen = false;
  state.inspectedProfile = null;
}

function triggerLossAndResetLevel() {
  if (state.deathAnim || state.screen !== "playing") return;
  if (state.mode === "pvp1v1") {
    if (netState.socket && netState.connected && netState.opponent) {
      netState.socket.emit("match_1v1_win", {
        code: netState.joinedRoomCode || netState.roomCode,
        winnerId: netState.opponent.id
      });
    }
    spawnBurst(player.x, player.y, "#f43f5e", 26);
    alert("Defeated in 1v1!");
    netState.lockedWagerAmount = 0;
    netState.pvpPhase = "none";
    netState.opponent = null;
    state.mode = "normal";
    state.screen = "home";
    return;
  }
  if (state.mode === "tournament") {
    spawnBurst(player.x, player.y, "#f43f5e", 26);
    alert("Eliminated from Tournament!");
    netState.tourneyArena = null;
    state.mode = "normal";
    state.screen = "home";
    return;
  }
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
  if (el.battery) el.battery.textContent = "";
  if (el.level) el.level.textContent = "";
  if (el.coins) el.coins.textContent = "";
}

function fireEnemyShot(fromX, fromY, angle, speed = 4.0, color = "#fb7185", radius = 5, fromDuel = false) {
  enemyProjectiles.push({
    x: fromX + Math.cos(angle) * 18,
    y: fromY + Math.sin(angle) * 18,
    vx: Math.cos(angle) * speed,
    vy: Math.sin(angle) * speed,
    color,
    radius,
    life: 155,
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
  if (!el.canvas || state.screen !== "playing" || state.paused || state.shopModalOpen || state.accessoriesModalOpen || state.settingsModalOpen || state.friendsModalOpen || state.deathAnim) return;
  if (state.mode === "pvp1v1" && netState.pvpPhase !== "fight") return;
  if (state.fireCooldown > 0) return;
  if (state.battery <= 0) { triggerLossAndResetLevel(); return; }

  const activeWeaponId =
    state.mode === "pvp1v1" ? netState.pvpWeaponChoice :
    state.mode === "tournament" ? netState.tourneyWeapon :
    state.weapon;
  const wp = getWeaponStats(activeWeaponId);
  state.fireCooldown = wp.cooldown;
  state.battery = Math.max(0, state.battery - wp.drain);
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
  if (state.battery <= 0) triggerLossAndResetLevel();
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
  if (b.x < w * 0.42) { b.x = w * 0.42; b.vx = Math.abs(b.vx); }
  if (b.x > w - b.radius - 26) { b.x = w - b.radius - 26; b.vx = -Math.abs(b.vx); }
  if (b.y < b.radius + 46) { b.y = b.radius + 46; b.vy = Math.abs(b.vy); }
  if (b.y > h - b.radius - 36) { b.y = h - b.radius - 36; b.vy = -Math.abs(b.vy); }
  resolveBoxCollisions(b);

  b.angleOffset += 0.25;
  if (--b.shootCooldown <= 0) {
    const aim = Math.atan2(player.y - b.y, player.x - b.x);
    if (b.pattern === "twin") {
      fireEnemyShot(b.x, b.y, aim - 0.16, b.shotSpeed, b.palette.accent, 5.5);
      fireEnemyShot(b.x, b.y, aim + 0.16, b.shotSpeed, b.palette.accent, 5.5);
      b.shootCooldown = Math.max(18, 42 - state.secretLevel);
    } else if (b.pattern === "spread") {
      for (let k = -2; k <= 2; k++) {
        fireEnemyShot(b.x, b.y, aim + k * 0.18, b.shotSpeed * 0.95, b.palette.accent, 5);
      }
      b.shootCooldown = Math.max(22, 48 - state.secretLevel);
    } else if (b.pattern === "spiral") {
      for (let k = 0; k < 4; k++) {
        fireEnemyShot(b.x, b.y, b.angleOffset + (k * Math.PI) / 2, b.shotSpeed * 0.9, b.palette.accent, 5);
      }
      b.shootCooldown = Math.max(15, 34 - state.secretLevel);
    } else if (b.pattern === "rapid") {
      fireEnemyShot(b.x, b.y, aim, b.shotSpeed * 1.15, "#f43f5e", 4.5);
      b.shootCooldown = Math.max(12, 26 - Math.floor(state.secretLevel * 0.6));
    } else {
      fireEnemyShot(b.x, b.y, aim - 0.2, b.shotSpeed, b.palette.accent, 5);
      fireEnemyShot(b.x, b.y, aim, b.shotSpeed * 1.05, "#fb7185", 6.5);
      fireEnemyShot(b.x, b.y, aim + 0.2, b.shotSpeed, b.palette.accent, 5);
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
  const w = el.canvas.width, h = el.canvas.height;
  if (state.fireCooldown > 0) state.fireCooldown -= 1;

  for (let i = particles.length - 1; i >= 0; i--) {
    const pt = particles[i];
    pt.x += pt.vx; pt.y += pt.vy; pt.vx *= 0.96; pt.vy *= 0.96;
    if (--pt.life <= 0) particles.splice(i, 1);
  }

  if (state.screen !== "playing" || state.paused || state.shopModalOpen || state.accessoriesModalOpen || state.settingsModalOpen || state.friendsModalOpen) return;

  if (state.deathAnim) {
    state.deathAnim.timer -= 1;
    if (state.deathAnim.timer <= 0) configureLevel(state.deathAnim.failedLevel, state.mode);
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
  }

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

  if (state.mode === "tournament") {
    updateTournamentArena(w, h);
    if (state.screen !== "playing" || state.deathAnim) return;
  }

  const diff = getDifficulty(state.level);
  if (state.boss) {
    updateBossAi(w, h);
    if (state.deathAnim) return;
  } else if (state.mode !== "pvp1v1" && state.mode !== "tournament") {
    for (let i = enemies.length - 1; i >= 0; i--) {
      const e = enemies[i];
      const ang = Math.atan2(player.y - e.y, player.x - e.x);
      e.x += Math.cos(ang) * e.speed; e.y += Math.sin(ang) * e.speed; e.phase += 0.18;
      resolveBoxCollisions(e);
      if (--e.shootCooldown <= 0) {
        const shotSpd = 4.0 + diff.botSpeedBoost * 0.45;
        if (e.type === "burst") {
          fireEnemyShot(e.x, e.y, ang - 0.16, shotSpd, "#f59e0b", 5);
          fireEnemyShot(e.x, e.y, ang + 0.16, shotSpd, "#f59e0b", 5);
          e.shootCooldown = Math.max(42, Math.round(92 * diff.cooldownFactor));
        } else if (e.type === "rapid") {
          fireEnemyShot(e.x, e.y, ang, shotSpd + 0.8, "#f43f5e", 4);
          e.shootCooldown = Math.max(24, Math.round(50 * diff.cooldownFactor));
        } else if (e.type === "heavy") {
          fireEnemyShot(e.x, e.y, ang, shotSpd * 0.85, "#ef4444", 8);
          e.shootCooldown = Math.max(48, Math.round(98 * diff.cooldownFactor));
        } else if (e.type === "nova") {
          for (let k = -1; k <= 1; k++) {
            fireEnemyShot(e.x, e.y, ang + k * 0.35, shotSpd * 0.9, "#c084fc", 4.5);
          }
          e.shootCooldown = Math.max(46, Math.round(95 * diff.cooldownFactor));
        } else {
          fireEnemyShot(e.x, e.y, ang, shotSpd, "#fb7185", 5);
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
    if (!hit && !state.boss && state.mode !== "pvp1v1" && state.mode !== "tournament") {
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
    if (!blocked && Math.hypot(ep.x - player.x, ep.y - player.y) < player.radius + (ep.radius || 4)) {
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

function drawNameTagAboveRobot(x, y, radius, labelText, color = "#f8fafc") {
  if (!ctx || !labelText) return;
  ctx.save();
  ctx.font = "bold 9.5px sans-serif";
  const tw = ctx.measureText(labelText).width + 10;
  const bh = 14;
  const bx = x - tw * 0.5;
  const by = y - radius - 26;
  ctx.fillStyle = "rgba(15, 23, 42, 0.78)";
  ctx.strokeStyle = "rgba(148, 163, 184, 0.45)";
  ctx.lineWidth = 1;
  ctx.beginPath(); ctx.roundRect(bx, by, tw, bh, 5); ctx.fill(); ctx.stroke();
  ctx.fillStyle = color;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(labelText, x, by + bh * 0.5 + 0.5);
  ctx.restore();
}

function drawTournamentZoneOverlay(w, h) {
  if (!ctx || state.mode !== "tournament" || !netState.tourneyArena) return;
  const arena = netState.tourneyArena;
  ctx.save();

  ctx.beginPath();
  ctx.rect(0, 0, w, h);
  ctx.arc(arena.cx, arena.cy, arena.zoneRadius, 0, Math.PI * 2, true);
  ctx.fillStyle = "rgba(239, 68, 68, 0.24)";
  ctx.fill();

  ctx.strokeStyle = "#38bdf8";
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(arena.cx, arena.cy, arena.zoneRadius, 0, Math.PI * 2);
  ctx.stroke();

  const remaining = Math.max(0, Math.ceil(arena.maxDurationSec - arena.elapsedSec));
  const mins = Math.floor(remaining / 60);
  const secs = remaining % 60;
  const timeStr = `${mins}:${secs < 10 ? "0" : ""}${secs}`;

  ctx.fillStyle = "rgba(15, 23, 42, 0.82)";
  ctx.strokeStyle = "#facc15";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(14, 12, 165, 24, 8);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = "#fde047";
  ctx.font = "bold 11.5px sans-serif";
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.fillText(`Zone • ${timeStr} • Alive: ${arena.rivals.length + 1}`, 22, 24.5);
  ctx.restore();
}

function drawPvpPhaseOverlays(w, h) {
  if (!ctx || state.mode !== "pvp1v1") return;

  if (netState.pvpPhase === "weapon_select") {
    pvpLobbyHits = [];
    ctx.save();
    ctx.fillStyle = "rgba(2, 6, 23, 0.86)";
    ctx.fillRect(0, 0, w, h);

    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "#38bdf8";
    ctx.font = "900 22px sans-serif";
    ctx.fillText(`Choose Your Equalized Weapon (${Math.ceil(netState.weaponSelectTimer)}s)`, w * 0.5, h * 0.2);

    ctx.fillStyle = "#cbd5e1";
    ctx.font = "13px sans-serif";
    ctx.fillText("All 3 weapons are balanced at equal power — choose your playstyle", w * 0.5, h * 0.27);

    const choices = Object.values(equalizedDuelWeapons);
    const cardW = Math.min(185, (w - 80) / choices.length);
    const cardH = 115;
    const gap = 14;
    const totalW = choices.length * cardW + (choices.length - 1) * gap;
    const startX = (w - totalW) * 0.5;
    const cardY = h * 0.36;

    choices.forEach((wp, idx) => {
      const cx = startX + idx * (cardW + gap);
      const selected = netState.pvpWeaponChoice === wp.id;
      ctx.fillStyle = selected ? "rgba(2, 132, 199, 0.42)" : "rgba(30, 41, 59, 0.92)";
      ctx.strokeStyle = selected ? "#fde047" : "#64748b";
      ctx.lineWidth = selected ? 2.5 : 1.4;
      ctx.beginPath(); ctx.roundRect(cx, cardY, cardW, cardH, 11); ctx.fill(); ctx.stroke();

      drawWeaponIllustration(ctx, cx + cardW * 0.5, cardY + 34, wp.style, wp.color, 1.3);
      ctx.fillStyle = "#ffffff";
      ctx.font = "bold 13px sans-serif";
      ctx.fillText(wp.name, cx + cardW * 0.5, cardY + 72);

      ctx.fillStyle = selected ? "#fde047" : "#94a3b8";
      ctx.font = "bold 11px sans-serif";
      ctx.fillText(selected ? "Selected" : "Click to Pick", cx + cardW * 0.5, cardY + 94);

      pvpLobbyHits.push({ id: "pickDuelWeapon", weaponId: wp.id, x: cx, y: cardY, w: cardW, h: cardH });
    });

    ctx.restore();
    return;
  }

  if (netState.pvpPhase === "countdown") {
    ctx.save();
    ctx.fillStyle = "rgba(2, 6, 23, 0.65)";
    ctx.fillRect(0, 0, w, h);

    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "#f8fafc";
    ctx.font = "bold 18px sans-serif";
    ctx.fillText("Arena Map & Positions — Get Ready!", w * 0.5, h * 0.24);

    const countNum = Math.max(1, Math.ceil(netState.countdownTimer));
    ctx.fillStyle = "#fde047";
    ctx.font = "900 54px sans-serif";
    ctx.fillText(String(countNum), w * 0.5, h * 0.48);
    ctx.restore();
    return;
  }

  if (netState.pvpPhase === "fight" && netState.fightBannerTimer > 0) {
    ctx.save();
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "#fde047";
    ctx.strokeStyle = "#0f172a";
    ctx.lineWidth = 5;
    ctx.font = "900 40px sans-serif";
    ctx.strokeText("FIGHT", w * 0.5, h * 0.34);
    ctx.fillText("FIGHT", w * 0.5, h * 0.34);
    ctx.restore();
  }
}

function drawPvpLobbyModal(w, h) {
  if (!ctx || !state.pvpLobbyOpen || state.screen !== "home") return;
  pvpLobbyHits = [];
  ctx.save();
  ctx.fillStyle = "rgba(2, 6, 23, 0.86)";
  ctx.fillRect(0, 0, w, h);

  const mw = Math.min(w - 24, 520);
  const mh = Math.min(h - 24, 350);
  const mx = (w - mw) * 0.5;
  const my = (h - mh) * 0.5;

  ctx.fillStyle = "#0f172a";
  ctx.strokeStyle = "#38bdf8";
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.roundRect(mx, my, mw, mh, 14); ctx.fill(); ctx.stroke();

  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.fillStyle = "#ffffff";
  ctx.font = "bold 18px sans-serif";
  ctx.fillText("1v1 Lobby", mx + 18, my + 24);

  const closeBox = { id: "closePvpLobby", x: mx + mw - 46, y: my + 10, w: 32, h: 28 };
  pvpLobbyHits.push(closeBox);
  ctx.fillStyle = "#be123c";
  ctx.beginPath(); ctx.roundRect(closeBox.x, closeBox.y, closeBox.w, closeBox.h, 7); ctx.fill();
  ctx.fillStyle = "#ffffff";
  ctx.font = "bold 14px sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("✕", closeBox.x + closeBox.w * 0.5, closeBox.y + closeBox.h * 0.5 + 1);

  ctx.fillStyle = "#7dd3fc";
  ctx.font = "bold 13px sans-serif";
  ctx.fillText(`Your Room Code: ${netState.roomCode}`, mx + mw * 0.5, my + 62);

  const joinBox = { id: "lobbyJoinRoom", x: mx + 24, y: my + 84, w: mw - 48, h: 34 };
  pvpLobbyHits.push(joinBox);
  ctx.fillStyle = "#1e293b";
  ctx.strokeStyle = "#38bdf8";
  ctx.lineWidth = 1.4;
  ctx.beginPath(); ctx.roundRect(joinBox.x, joinBox.y, joinBox.w, joinBox.h, 8); ctx.fill(); ctx.stroke();
  ctx.fillStyle = "#f8fafc";
  ctx.font = "bold 12.5px sans-serif";
  ctx.fillText(
    netState.joinedRoomCode ? `Joined Room: ${netState.joinedRoomCode} (Click to Change)` : "Enter Room Code to Join",
    joinBox.x + joinBox.w * 0.5,
    joinBox.y + joinBox.h * 0.5 + 1
  );

  const modeToggle = { id: "lobbyToggleMode", x: mx + 24, y: my + 128, w: mw - 48, h: 30 };
  pvpLobbyHits.push(modeToggle);
  ctx.fillStyle = netState.pvpMode === "wager" ? "#78350f" : "#1e3a8a";
  ctx.strokeStyle = netState.pvpMode === "wager" ? "#fbbf24" : "#93c5fd";
  ctx.lineWidth = 1.2;
  ctx.beginPath(); ctx.roundRect(modeToggle.x, modeToggle.y, modeToggle.w, modeToggle.h, 7); ctx.fill(); ctx.stroke();
  ctx.fillStyle = "#ffffff";
  ctx.font = "bold 12px sans-serif";
  ctx.fillText(
    netState.pvpMode === "wager" ? `Match Type: Wager (${netState.wagerAmount} Coins)` : "Match Type: Friendly",
    modeToggle.x + modeToggle.w * 0.5,
    modeToggle.y + modeToggle.h * 0.5 + 1
  );

  const betGap = 8;
  const betW = (mw - 48 - betGap * (WAGER_AMOUNTS.length - 1)) / WAGER_AMOUNTS.length;
  const betY = my + 166;
  WAGER_AMOUNTS.forEach((amt, idx) => {
    const bx = mx + 24 + idx * (betW + betGap);
    const activeBet = netState.pvpMode === "wager" && netState.wagerAmount === amt;
    ctx.fillStyle = activeBet ? "#d97706" : "#1e293b";
    ctx.strokeStyle = activeBet ? "#fde047" : "#475569";
    ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.roundRect(bx, betY, betW, 28, 6); ctx.fill(); ctx.stroke();
    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 12px sans-serif";
    ctx.fillText(`${amt}`, bx + betW * 0.5, betY + 14.5);
    pvpLobbyHits.push({ id: "lobbyPickWager", amount: amt, x: bx, y: betY, w: betW, h: 28 });
  });

  const connStatus = netState.guestConnected || netState.joinedRoomCode
    ? `Connected together: ${getDisplayName()}  ↔  ${netState.opponent?.name || "Opponent"}`
    : `Waiting in Room ${netState.roomCode} — Click "Link Second Player" or join by code`;
  ctx.fillStyle = netState.guestConnected || netState.joinedRoomCode ? "#6ee7b7" : "#cbd5e1";
  ctx.font = "bold 11.5px sans-serif";
  ctx.fillText(connStatus, mx + mw * 0.5, my + 216);

  const connectRivalBtn = { id: "lobbyConnectRival", x: mx + 24, y: my + 236, w: (mw - 56) * 0.5, h: 34 };
  const startBtn = { id: "lobbyStartBtn", x: mx + 32 + (mw - 56) * 0.5, y: my + 236, w: (mw - 56) * 0.5, h: 34 };
  pvpLobbyHits.push(connectRivalBtn, startBtn);

  ctx.fillStyle = "#334155";
  ctx.strokeStyle = "#94a3b8";
  ctx.lineWidth = 1.2;
  ctx.beginPath(); ctx.roundRect(connectRivalBtn.x, connectRivalBtn.y, connectRivalBtn.w, connectRivalBtn.h, 8); ctx.fill(); ctx.stroke();
  ctx.fillStyle = "#ffffff";
  ctx.font = "bold 11.5px sans-serif";
  ctx.fillText(netState.guestConnected ? "Opponent Connected ✓" : "Link Second Player", connectRivalBtn.x + connectRivalBtn.w * 0.5, connectRivalBtn.y + 17.5);

  const canStart = netState.guestConnected || Boolean(netState.joinedRoomCode);
  ctx.fillStyle = canStart ? "#047857" : "#1e293b";
  ctx.strokeStyle = canStart ? "#6ee7b7" : "#475569";
  ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.roundRect(startBtn.x, startBtn.y, startBtn.w, startBtn.h, 8); ctx.fill(); ctx.stroke();
  ctx.fillStyle = canStart ? "#ffffff" : "#94a3b8";
  ctx.font = "bold 13px sans-serif";
  ctx.fillText(netState.myReady ? "Starting..." : "Start", startBtn.x + startBtn.w * 0.5, startBtn.y + 17.5);

  ctx.fillStyle = "#94a3b8";
  ctx.font = "10.5px sans-serif";
  ctx.fillText("Once both players are connected and Start is pressed, weapon selection opens.", mx + mw * 0.5, my + 292);

  ctx.restore();
}

function drawFriendsModal(w, h) {
  if (!ctx || !state.friendsModalOpen) return;
  friendsOverlayHits = [];
  ctx.save();

  const dimGrad = ctx.createLinearGradient(0, 0, 0, h);
  dimGrad.addColorStop(0, "rgba(2, 6, 23, 0.86)");
  dimGrad.addColorStop(1, "rgba(15, 23, 42, 0.92)");
  ctx.fillStyle = dimGrad;
  ctx.fillRect(0, 0, w, h);

  const mw = Math.min(w - 22, 560);
  const mh = Math.min(h - 22, 390);
  const mx = (w - mw) * 0.5;
  const my = (h - mh) * 0.5;

  ctx.fillStyle = "#0b1324";
  ctx.strokeStyle = "#38bdf8";
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.roundRect(mx, my, mw, mh, 16); ctx.fill(); ctx.stroke();

  // Header
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.fillStyle = "#ffffff";
  ctx.font = "900 17px sans-serif";
  ctx.fillText("Social Hub", mx + 18, my + 24);

  ctx.fillStyle = "#fde047";
  ctx.font = "bold 12px sans-serif";
  ctx.textAlign = "right";
  ctx.fillText(`My Tag: ${getUniqueTag()}`, mx + mw - 58, my + 24);

  const closeBox = { id: "closeFriends", x: mx + mw - 46, y: my + 11, w: 32, h: 26 };
  friendsOverlayHits.push(closeBox);
  ctx.fillStyle = "#be123c";
  ctx.beginPath(); ctx.roundRect(closeBox.x, closeBox.y, closeBox.w, closeBox.h, 8); ctx.fill();
  ctx.fillStyle = "#ffffff";
  ctx.font = "bold 13px sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("✕", closeBox.x + closeBox.w * 0.5, closeBox.y + closeBox.h * 0.5 + 1);

  // Inspected Player Profile View
  if (state.inspectedProfile) {
    const prof = state.inspectedProfile;
    const skObj = skins[prof.skin] || skins.cyber;
    const isAlreadyFriend = netState.friends.some((f) => f.tag.toLowerCase() === prof.tag.toLowerCase());
    const isPendingOut = netState.outgoingRequests.some((t) => t.toLowerCase() === prof.tag.toLowerCase());

    const backBtn = { id: "backFromProfile", x: mx + 18, y: my + 46, w: 96, h: 28 };
    friendsOverlayHits.push(backBtn);
    ctx.fillStyle = "#1e293b";
    ctx.strokeStyle = "#64748b";
    ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.roundRect(backBtn.x, backBtn.y, backBtn.w, backBtn.h, 8); ctx.fill(); ctx.stroke();
    ctx.fillStyle = "#f8fafc";
    ctx.font = "bold 12px sans-serif";
    ctx.fillText("← Back", backBtn.x + backBtn.w * 0.5, backBtn.y + 14.5);

    const cardX = mx + 18;
    const cardY = my + 84;
    const cardW = mw - 36;
    const cardH = 196;

    ctx.fillStyle = "rgba(15, 23, 42, 0.95)";
    ctx.strokeStyle = "#38bdf8";
    ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.roundRect(cardX, cardY, cardW, cardH, 14); ctx.fill(); ctx.stroke();

    // Avatar box on left
    ctx.fillStyle = "rgba(30, 41, 59, 0.7)";
    ctx.beginPath(); ctx.roundRect(cardX + 14, cardY + 16, 104, cardH - 32, 12); ctx.fill();
    drawCuteRobotToContext(
      ctx,
      cardX + 66,
      cardY + cardH * 0.56,
      20,
      0.2,
      skObj,
      Math.sin(state.tick * 0.06) * 2,
      "round",
      false
    );

    // Stats on right
    const infoX = cardX + 134;
    ctx.textAlign = "left";
    ctx.fillStyle = "#ffffff";
    ctx.font = "900 18px sans-serif";
    ctx.fillText(prof.tag, infoX, cardY + 34);

    ctx.fillStyle = prof.online ? "#34d399" : "#94a3b8";
    ctx.font = "bold 12px sans-serif";
    ctx.fillText(prof.online ? "● Online" : "● Offline", infoX, cardY + 56);

    ctx.fillStyle = "#e2e8f0";
    ctx.font = "bold 13px sans-serif";
    ctx.fillText(`Current Level: Level ${prof.level}`, infoX, cardY + 86);

    ctx.fillStyle = "#fde047";
    ctx.fillText(`Coins: ${prof.coins} 🪙`, infoX, cardY + 112);

    ctx.fillStyle = "#7dd3fc";
    ctx.fillText(`Equipped Skin: ${skObj.name}`, infoX, cardY + 138);

    // Action buttons row
    const actY = cardY + cardH + 14;
    const gap = 10;
    const actW = (cardW - gap * 2) / 3;
    const actH = 36;

    const addBtn = { id: "profileSendRequest", x: cardX, y: actY, w: actW, h: actH };
    const blockBtn = { id: "profileBlock", x: cardX + actW + gap, y: actY, w: actW, h: actH };
    const reportBtn = { id: "profileReport", x: cardX + (actW + gap) * 2, y: actY, w: actW, h: actH };
    friendsOverlayHits.push(addBtn, blockBtn, reportBtn);

    ctx.textAlign = "center";
    ctx.fillStyle = isAlreadyFriend ? "#047857" : isPendingOut ? "#334155" : "#0284c7";
    ctx.strokeStyle = isAlreadyFriend ? "#6ee7b7" : "#7dd3fc";
    ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.roundRect(addBtn.x, addBtn.y, addBtn.w, addBtn.h, 9); ctx.fill(); ctx.stroke();
    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 12px sans-serif";
    ctx.fillText(isAlreadyFriend ? "Friends ✓" : isPendingOut ? "Request Sent" : "Add Friend", addBtn.x + addBtn.w * 0.5, addBtn.y + actH * 0.5 + 1);

    ctx.fillStyle = "#7f1d1d";
    ctx.strokeStyle = "#fca5a5";
    ctx.beginPath(); ctx.roundRect(blockBtn.x, blockBtn.y, blockBtn.w, blockBtn.h, 9); ctx.fill(); ctx.stroke();
    ctx.fillStyle = "#ffffff";
    ctx.fillText("Block", blockBtn.x + blockBtn.w * 0.5, blockBtn.y + actH * 0.5 + 1);

    ctx.fillStyle = "#78350f";
    ctx.strokeStyle = "#fde047";
    ctx.beginPath(); ctx.roundRect(reportBtn.x, reportBtn.y, reportBtn.w, reportBtn.h, 9); ctx.fill(); ctx.stroke();
    ctx.fillStyle = "#ffffff";
    ctx.fillText("Report", reportBtn.x + reportBtn.w * 0.5, reportBtn.y + actH * 0.5 + 1);

    ctx.restore();
    return;
  }

  // Tabs: Friends | Requests
  const tabY = my + 46;
  const tabGap = 8;
  const tabW = (mw - 36 - tabGap) * 0.5;
  const tabH = 30;
  const friendsTabBtn = { id: "tabFriends", x: mx + 18, y: tabY, w: tabW, h: tabH };
  const requestsTabBtn = { id: "tabRequests", x: mx + 26 + tabW, y: tabY, w: tabW, h: tabH };
  friendsOverlayHits.push(friendsTabBtn, requestsTabBtn);

  ctx.textAlign = "center";
  ctx.font = "bold 12.5px sans-serif";

  ctx.fillStyle = state.friendsTab === "friends" ? "#0284c7" : "#1e293b";
  ctx.strokeStyle = state.friendsTab === "friends" ? "#7dd3fc" : "#475569";
  ctx.lineWidth = 1.4;
  ctx.beginPath(); ctx.roundRect(friendsTabBtn.x, friendsTabBtn.y, friendsTabBtn.w, friendsTabBtn.h, 8); ctx.fill(); ctx.stroke();
  ctx.fillStyle = "#ffffff";
  ctx.fillText(`Friends (${netState.friends.length})`, friendsTabBtn.x + tabW * 0.5, tabY + tabH * 0.5 + 1);

  ctx.fillStyle = state.friendsTab === "requests" ? "#7e22ce" : "#1e293b";
  ctx.strokeStyle = state.friendsTab === "requests" ? "#e879f9" : "#475569";
  ctx.beginPath(); ctx.roundRect(requestsTabBtn.x, requestsTabBtn.y, requestsTabBtn.w, requestsTabBtn.h, 8); ctx.fill(); ctx.stroke();
  ctx.fillStyle = "#ffffff";
  ctx.fillText(`Requests (${netState.incomingRequests.length})`, requestsTabBtn.x + tabW * 0.5, tabY + tabH * 0.5 + 1);

  if (state.friendsTab === "friends") {
    const searchBtn = { id: "searchByUniqueTag", x: mx + 18, y: my + 86, w: mw - 36, h: 34 };
    friendsOverlayHits.push(searchBtn);
    ctx.fillStyle = "#0369a1";
    ctx.strokeStyle = "#7dd3fc";
    ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.roundRect(searchBtn.x, searchBtn.y, searchBtn.w, searchBtn.h, 9); ctx.fill(); ctx.stroke();
    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 12.5px sans-serif";
    ctx.fillText("🔍 Search Player by Unique Tag (Name#1234)", searchBtn.x + searchBtn.w * 0.5, searchBtn.y + 17.5);

    const listTop = my + 130;
    const rowH = 42;
    const gap = 7;
    const maxVisible = Math.max(1, Math.floor((mh - 144) / (rowH + gap)));

    if (netState.friends.length === 0) {
      ctx.fillStyle = "rgba(30, 41, 59, 0.65)";
      ctx.strokeStyle = "rgba(148, 163, 184, 0.3)";
      ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.roundRect(mx + 18, listTop, mw - 36, 92, 10); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#cbd5e1";
      ctx.font = "bold 13px sans-serif";
      ctx.fillText("No friends added yet", mx + mw * 0.5, listTop + 36);
      ctx.fillStyle = "#94a3b8";
      ctx.font = "11.5px sans-serif";
      ctx.fillText("Search by Unique Tag to view a profile and send a friend request.", mx + mw * 0.5, listTop + 58);
    } else {
      netState.friends.slice(0, maxVisible).forEach((fr, idx) => {
        const ry = listTop + idx * (rowH + gap);
        ctx.fillStyle = "rgba(30, 41, 59, 0.9)";
        ctx.strokeStyle = fr.online ? "rgba(52, 211, 153, 0.5)" : "rgba(148, 163, 184, 0.3)";
        ctx.lineWidth = 1.2;
        ctx.beginPath(); ctx.roundRect(mx + 18, ry, mw - 36, rowH, 9); ctx.fill(); ctx.stroke();

        ctx.fillStyle = fr.online ? "#34d399" : "#94a3b8";
        ctx.beginPath(); ctx.arc(mx + 34, ry + rowH * 0.5, 5.5, 0, Math.PI * 2); ctx.fill();

        ctx.fillStyle = "#ffffff";
        ctx.font = "bold 13px sans-serif";
        ctx.textAlign = "left";
        ctx.fillText(`${fr.tag}  •  Lv.${fr.level || 1}`, mx + 48, ry + rowH * 0.5);

        ctx.fillStyle = fr.online ? "#6ee7b7" : "#94a3b8";
        ctx.font = "bold 11.5px sans-serif";
        ctx.textAlign = "right";
        ctx.fillText(`${fr.online ? "Online" : "Offline"}  •  Profile ›`, mx + mw - 30, ry + rowH * 0.5);

        friendsOverlayHits.push({ id: "openFriendProfile", friend: fr, x: mx + 18, y: ry, w: mw - 36, h: rowH });
      });
    }
  } else {
    // Requests Column
    const simBtn = { id: "simulateIncomingRequest", x: mx + 18, y: my + 86, w: mw - 36, h: 30 };
    friendsOverlayHits.push(simBtn);
    ctx.fillStyle = "#1e293b";
    ctx.strokeStyle = "#c084fc";
    ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.roundRect(simBtn.x, simBtn.y, simBtn.w, simBtn.h, 8); ctx.fill(); ctx.stroke();
    ctx.fillStyle = "#e9d5ff";
    ctx.font = "bold 11.5px sans-serif";
    ctx.fillText("+ Simulate Incoming Request (Offline Test)", simBtn.x + simBtn.w * 0.5, simBtn.y + 15.5);

    const listTop = my + 126;
    const rowH = 44;
    const gap = 8;
    const maxVisible = Math.max(1, Math.floor((mh - 140) / (rowH + gap)));

    if (netState.incomingRequests.length === 0) {
      ctx.fillStyle = "rgba(30, 41, 59, 0.65)";
      ctx.strokeStyle = "rgba(148, 163, 184, 0.3)";
      ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.roundRect(mx + 18, listTop, mw - 36, 92, 10); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#cbd5e1";
      ctx.font = "bold 13px sans-serif";
      ctx.fillText("No pending friend requests", mx + mw * 0.5, listTop + 36);
      ctx.fillStyle = "#94a3b8";
      ctx.font = "11.5px sans-serif";
      ctx.fillText("Incoming requests will appear here with Accept and Decline options.", mx + mw * 0.5, listTop + 58);
    } else {
      netState.incomingRequests.slice(0, maxVisible).forEach((reqItem, idx) => {
        const ry = listTop + idx * (rowH + gap);
        ctx.fillStyle = "rgba(30, 41, 59, 0.92)";
        ctx.strokeStyle = "#c084fc";
        ctx.lineWidth = 1.2;
        ctx.beginPath(); ctx.roundRect(mx + 18, ry, mw - 36, rowH, 9); ctx.fill(); ctx.stroke();

        ctx.fillStyle = "#ffffff";
        ctx.font = "bold 12.5px sans-serif";
        ctx.textAlign = "left";
        ctx.fillText(`${reqItem.tag}  (Lv.${reqItem.level || 1})`, mx + 30, ry + rowH * 0.5);

        const decW = 64;
        const accW = 68;
        const decX = mx + mw - 28 - decW;
        const accX = decX - 8 - accW;
        const btnY = ry + 9;
        const btnH = rowH - 18;

        ctx.textAlign = "center";
        ctx.fillStyle = "#047857";
        ctx.strokeStyle = "#6ee7b7";
        ctx.beginPath(); ctx.roundRect(accX, btnY, accW, btnH, 7); ctx.fill(); ctx.stroke();
        ctx.fillStyle = "#ffffff";
        ctx.font = "bold 11px sans-serif";
        ctx.fillText("Accept", accX + accW * 0.5, btnY + btnH * 0.5 + 0.5);

        ctx.fillStyle = "#9f1239";
        ctx.strokeStyle = "#fda4af";
        ctx.beginPath(); ctx.roundRect(decX, btnY, decW, btnH, 7); ctx.fill(); ctx.stroke();
        ctx.fillStyle = "#ffffff";
        ctx.fillText("Decline", decX + decW * 0.5, btnY + btnH * 0.5 + 0.5);

        friendsOverlayHits.push({ id: "acceptRequest", reqItem, x: accX, y: btnY, w: accW, h: btnH });
        friendsOverlayHits.push({ id: "declineRequest", reqItem, x: decX, y: btnY, w: decW, h: btnH });
      });
    }
  }

  ctx.restore();
}

function drawNameSelectScreen(w, h) {
  if (!ctx) return;
  nameSelectHits = [];
  const bgGrad = ctx.createLinearGradient(0, 0, 0, h);
  bgGrad.addColorStop(0, "#08192c");
  bgGrad.addColorStop(0.55, "#0d2540");
  bgGrad.addColorStop(1, "#070c16");
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, w, h);

  ctx.save();
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";

  ctx.fillStyle = "#38bdf8";
  ctx.font = "900 30px sans-serif";
  ctx.fillText("Choose Your Name", w * 0.5, h * 0.24);

  ctx.fillStyle = "#cbd5e1";
  ctx.font = "13px sans-serif";
  ctx.fillText("Pick a name before entering the home screen and get a unique ID to add friends", w * 0.5, h * 0.33);

  const previewTag = getUniqueTag();
  ctx.fillStyle = "rgba(15, 23, 42, 0.85)";
  ctx.strokeStyle = "#fde047";
  ctx.lineWidth = 1.5;
  const tagBoxW = Math.min(280, w * 0.72);
  ctx.beginPath(); ctx.roundRect((w - tagBoxW) * 0.5, h * 0.42, tagBoxW, 34, 9); ctx.fill(); ctx.stroke();
  ctx.fillStyle = "#fde047";
  ctx.font = "bold 13.5px sans-serif";
  ctx.fillText(`Unique Tag: ${previewTag}`, w * 0.5, h * 0.42 + 17.5);

  const btnW = Math.min(240, w * 0.62);
  const enterNameBtn = { id: "pickNameInput", label: state.playerName ? `Name: ${state.playerName} (Edit)` : "Type Your Name", x: (w - btnW) * 0.5, y: h * 0.56, w: btnW, h: 36, bg: "#1e293b", border: "#38bdf8" };
  const continueBtn = { id: "confirmNameContinue", label: "Continue to Home", x: (w - btnW) * 0.5, y: h * 0.68, w: btnW, h: 40, bg: "#047857", border: "#6ee7b7" };
  nameSelectHits.push(enterNameBtn, continueBtn);

  for (const b of [enterNameBtn, continueBtn]) {
    ctx.fillStyle = b.bg;
    ctx.strokeStyle = b.border;
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.roundRect(b.x, b.y, b.w, b.h, 10); ctx.fill(); ctx.stroke();
    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 14px sans-serif";
    ctx.fillText(b.label, b.x + b.w * 0.5, b.y + b.h * 0.5 + 1);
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
  ctx.fillText(box.label || (isFood ? "Food" : "Shop"), box.x + box.w * 0.5, box.y + 11.5);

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

function drawWeaponIllustration(targetCtx, cx, cy, style, color, scale = 1) {
  if (!targetCtx) return;
  targetCtx.save();
  targetCtx.translate(cx, cy);
  targetCtx.scale(scale, scale);

  if (style === "pistol") {
    targetCtx.fillStyle = "#cbd5e1";
    targetCtx.fillRect(-10, -3, 18, 5);
    targetCtx.fillStyle = "#475569";
    targetCtx.fillRect(-7, 2, 5, 7);
  } else if (style === "mk") {
    targetCtx.fillStyle = "#facc15";
    targetCtx.fillRect(-12, -3.5, 22, 5.5);
    targetCtx.fillStyle = "#1e293b";
    targetCtx.fillRect(-8, 2, 6, 7);
    targetCtx.fillRect(2, -5.5, 6, 2);
  } else if (style === "smg") {
    targetCtx.fillStyle = "#f472b6";
    targetCtx.fillRect(-11, -3.5, 20, 6);
    targetCtx.fillStyle = "#0f172a";
    targetCtx.fillRect(-3, 2.5, 4.5, 8);
    targetCtx.strokeStyle = "#e2e8f0";
    targetCtx.lineWidth = 2;
    targetCtx.beginPath(); targetCtx.moveTo(-11, -2); targetCtx.lineTo(-16, 4); targetCtx.stroke();
  } else if (style === "ar") {
    targetCtx.fillStyle = "#34d399";
    targetCtx.fillRect(-14, -3, 26, 5.5);
    targetCtx.fillStyle = "#1e293b";
    targetCtx.fillRect(-9, 2.5, 5, 7);
    targetCtx.fillRect(-1, 2.5, 4, 8);
    targetCtx.fillRect(2, -5.5, 7, 2.5);
  } else if (style === "shotgun") {
    targetCtx.fillStyle = "#fb923c";
    targetCtx.fillRect(-14, -3, 25, 5);
    targetCtx.fillStyle = "#78350f";
    targetCtx.fillRect(-14, -1, 8, 7);
    targetCtx.fillRect(2, 2, 8, 3.5);
  } else if (style === "laser") {
    targetCtx.fillStyle = "#22d3ee";
    targetCtx.beginPath(); targetCtx.roundRect(-13, -4, 25, 7, 3); targetCtx.fill();
    targetCtx.fillStyle = "#e0f2fe";
    targetCtx.fillRect(-5, -2, 11, 3);
  } else if (style === "plasma") {
    targetCtx.fillStyle = "#7e22ce";
    targetCtx.beginPath(); targetCtx.roundRect(-12, -5, 22, 9, 4); targetCtx.fill();
    targetCtx.fillStyle = "#e879f9";
    targetCtx.beginPath(); targetCtx.arc(2, -0.5, 4.5, 0, Math.PI * 2); targetCtx.fill();
  } else if (style === "rocket") {
    targetCtx.fillStyle = "#991b1b";
    targetCtx.beginPath(); targetCtx.roundRect(-14, -5.5, 26, 10, 4); targetCtx.fill();
    targetCtx.fillStyle = "#facc15";
    targetCtx.beginPath(); targetCtx.arc(10, -0.5, 3, 0, Math.PI * 2); targetCtx.fill();
  }

  targetCtx.restore();
}

function drawAccessoryIllustration(targetCtx, cx, cy, acc, scale = 1) {
  if (!targetCtx || !acc) return;
  targetCtx.save();
  targetCtx.translate(cx, cy);
  targetCtx.scale(scale, scale);

  if (acc.category === "hat") {
    targetCtx.fillStyle = acc.color;
    targetCtx.strokeStyle = acc.accent;
    targetCtx.lineWidth = 1.5;
    targetCtx.beginPath(); targetCtx.arc(0, 1, 9, Math.PI, 0); targetCtx.closePath(); targetCtx.fill(); targetCtx.stroke();
    targetCtx.fillRect(-3, 0, 13, 3);
  } else if (acc.category === "shoes") {
    targetCtx.fillStyle = acc.color;
    targetCtx.strokeStyle = acc.accent;
    targetCtx.lineWidth = 1.4;
    targetCtx.beginPath(); targetCtx.roundRect(-9, -3, 18, 8, 3); targetCtx.fill(); targetCtx.stroke();
  } else if (acc.category === "necklace") {
    targetCtx.strokeStyle = acc.color;
    targetCtx.lineWidth = 2;
    targetCtx.beginPath(); targetCtx.arc(0, -4, 8, 0.2, Math.PI - 0.2); targetCtx.stroke();
    targetCtx.fillStyle = acc.accent;
    targetCtx.beginPath(); targetCtx.arc(0, 4, 4, 0, Math.PI * 2); targetCtx.fill();
  } else if (acc.category === "bracelets") {
    targetCtx.fillStyle = acc.color;
    targetCtx.strokeStyle = acc.accent;
    targetCtx.lineWidth = 1.4;
    targetCtx.beginPath(); targetCtx.arc(-6, 0, 5, 0, Math.PI * 2); targetCtx.arc(6, 0, 5, 0, Math.PI * 2); targetCtx.fill(); targetCtx.stroke();
  } else if (acc.category === "socks") {
    targetCtx.fillStyle = acc.color;
    targetCtx.strokeStyle = acc.accent;
    targetCtx.lineWidth = 1.4;
    targetCtx.beginPath(); targetCtx.roundRect(-6, -7, 8, 13, 3); targetCtx.fill(); targetCtx.stroke();
    targetCtx.fillRect(-6, 2, 13, 4);
  } else if (acc.category === "glasses") {
    targetCtx.fillStyle = acc.color;
    targetCtx.strokeStyle = acc.accent;
    targetCtx.lineWidth = 1.6;
    targetCtx.beginPath(); targetCtx.roundRect(-10, -4, 8.5, 7, 2); targetCtx.roundRect(1.5, -4, 8.5, 7, 2); targetCtx.fill(); targetCtx.stroke();
    targetCtx.beginPath(); targetCtx.moveTo(-1.5, -1); targetCtx.lineTo(1.5, -1); targetCtx.stroke();
  } else if (acc.category === "cape") {
    targetCtx.fillStyle = acc.color;
    targetCtx.strokeStyle = acc.accent;
    targetCtx.lineWidth = 1.5;
    targetCtx.beginPath(); targetCtx.moveTo(-6, -8); targetCtx.lineTo(6, -8); targetCtx.lineTo(11, 9); targetCtx.lineTo(-11, 9); targetCtx.closePath(); targetCtx.fill(); targetCtx.stroke();
  } else if (acc.category === "mask") {
    targetCtx.fillStyle = acc.color;
    targetCtx.strokeStyle = acc.accent;
    targetCtx.lineWidth = 1.5;
    targetCtx.beginPath(); targetCtx.roundRect(-9, -6, 18, 12, 5); targetCtx.fill(); targetCtx.stroke();
  }

  targetCtx.restore();
}

function drawEquippedAccessoriesOnRobot(targetCtx, x, y, radius, aimAngle, bob = 0, equippedMap = null) {
  if (!targetCtx) return;
  const eq = equippedMap || state.equippedAccessories;
  if (!eq) return;
  const lift = 8 + bob;
  const lookX = Math.cos(aimAngle) * 4;
  const lookY = Math.sin(aimAngle) * 3;
  const byId = (id) => (id ? accessoriesCatalog.find((a) => a.id === id) : null);

  const cape = byId(eq.cape);
  const socks = byId(eq.socks);
  const shoes = byId(eq.shoes);
  const bracelets = byId(eq.bracelets);
  const necklace = byId(eq.necklace);
  const mask = byId(eq.mask);
  const glasses = byId(eq.glasses);
  const hat = byId(eq.hat);

  if (cape) {
    targetCtx.save();
    targetCtx.translate(x - Math.cos(aimAngle) * 6, y - lift + 2);
    targetCtx.fillStyle = cape.color;
    targetCtx.strokeStyle = cape.accent;
    targetCtx.lineWidth = 1.5;
    targetCtx.beginPath();
    targetCtx.moveTo(-radius * 0.7, -4);
    targetCtx.lineTo(radius * 0.7, -4);
    targetCtx.lineTo(radius * 1.15, radius * 0.95);
    targetCtx.lineTo(-radius * 1.15, radius * 0.95);
    targetCtx.closePath();
    targetCtx.fill(); targetCtx.stroke();
    targetCtx.restore();
  }

  if (socks) {
    targetCtx.save();
    targetCtx.translate(x, y + 3 + bob * 0.3);
    targetCtx.fillStyle = socks.color;
    targetCtx.strokeStyle = socks.accent;
    targetCtx.lineWidth = 1.3;
    targetCtx.beginPath();
    targetCtx.roundRect(-8, -2, 5, 7, 2);
    targetCtx.roundRect(3, -2, 5, 7, 2);
    targetCtx.fill(); targetCtx.stroke();
    targetCtx.restore();
  }

  if (shoes) {
    targetCtx.save();
    targetCtx.translate(x, y + 6 + bob * 0.25);
    targetCtx.fillStyle = shoes.color;
    targetCtx.strokeStyle = shoes.accent;
    targetCtx.lineWidth = 1.4;
    targetCtx.beginPath();
    targetCtx.roundRect(-10, -2, 8, 5.5, 2);
    targetCtx.roundRect(2, -2, 8, 5.5, 2);
    targetCtx.fill(); targetCtx.stroke();
    targetCtx.restore();
  }

  targetCtx.save();
  targetCtx.translate(x, y - lift);

  if (bracelets) {
    targetCtx.fillStyle = bracelets.color;
    targetCtx.strokeStyle = bracelets.accent;
    targetCtx.lineWidth = 1.3;
    targetCtx.beginPath();
    targetCtx.arc(-radius * 0.95, 5, 4.2, 0, Math.PI * 2);
    targetCtx.arc(radius * 0.95, 5, 4.2, 0, Math.PI * 2);
    targetCtx.fill(); targetCtx.stroke();
  }

  if (necklace) {
    targetCtx.strokeStyle = necklace.color;
    targetCtx.lineWidth = 1.8;
    targetCtx.beginPath();
    targetCtx.arc(0, radius * 0.35, radius * 0.55, 0.2, Math.PI - 0.2);
    targetCtx.stroke();
    targetCtx.fillStyle = necklace.accent;
    targetCtx.beginPath();
    targetCtx.arc(0, radius * 0.88, 3.5, 0, Math.PI * 2);
    targetCtx.fill();
  }

  if (mask) {
    targetCtx.fillStyle = mask.color;
    targetCtx.strokeStyle = mask.accent;
    targetCtx.lineWidth = 1.4;
    targetCtx.beginPath();
    targetCtx.roundRect(-radius * 0.55 + lookX * 0.4, 1 + lookY * 0.4, radius * 1.1, radius * 0.48, 4);
    targetCtx.fill(); targetCtx.stroke();
  }

  if (glasses) {
    targetCtx.fillStyle = glasses.color;
    targetCtx.strokeStyle = glasses.accent;
    targetCtx.lineWidth = 1.8;
    targetCtx.beginPath();
    targetCtx.roundRect(-9.5 + lookX * 0.65, -5.5 + lookY * 0.65, 8, 6, 2);
    targetCtx.roundRect(1.5 + lookX * 0.65, -5.5 + lookY * 0.65, 8, 6, 2);
    targetCtx.fill(); targetCtx.stroke();
    targetCtx.beginPath();
    targetCtx.moveTo(-1.5 + lookX * 0.65, -2.5 + lookY * 0.65);
    targetCtx.lineTo(1.5 + lookX * 0.65, -2.5 + lookY * 0.65);
    targetCtx.stroke();
  }

  if (hat) {
    targetCtx.fillStyle = hat.color;
    targetCtx.strokeStyle = hat.accent;
    targetCtx.lineWidth = 1.5;
    targetCtx.beginPath();
    targetCtx.arc(0, -radius * 0.65, radius * 0.76, Math.PI, 0);
    targetCtx.closePath();
    targetCtx.fill(); targetCtx.stroke();
    targetCtx.fillRect(-radius * 0.15, -radius * 0.72, radius * 1.05, 3);
  }

  targetCtx.restore();
}

function drawCuteRobotToContext(targetCtx, x, y, radius, aimAngle, palette, bob = 0, shape = "round", withAccessories = false, equippedMap = null) {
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
  if (shape === "box") {
    targetCtx.beginPath(); targetCtx.roundRect(-radius * 0.9, -radius * 0.85, radius * 1.8, radius * 1.7, 5); targetCtx.fill(); targetCtx.stroke();
  } else if (shape === "hex") {
    targetCtx.beginPath();
    for (let k = 0; k < 6; k++) {
      const a = (Math.PI / 3) * k;
      const px = Math.cos(a) * radius * 0.95;
      const py = Math.sin(a) * radius * 0.95;
      if (k === 0) targetCtx.moveTo(px, py); else targetCtx.lineTo(px, py);
    }
    targetCtx.closePath(); targetCtx.fill(); targetCtx.stroke();
  } else {
    targetCtx.beginPath(); targetCtx.arc(0, 0, radius * 0.88, 0, Math.PI * 2); targetCtx.fill(); targetCtx.stroke();
  }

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

  if (withAccessories) {
    drawEquippedAccessoriesOnRobot(targetCtx, x, y, radius, aimAngle, bob, equippedMap);
  }
}

function drawCuteRobot(x, y, radius, aimAngle, palette, bob = 0, shape = "round", withAccessories = false) {
  drawCuteRobotToContext(ctx, x, y, radius, aimAngle, palette, bob, shape, withAccessories);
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
  const place = themeNamesEn[state.theme] || "City Street";
  const signText = `Start • ${place}`;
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
  const wpName =
    state.mode === "pvp1v1" ? (equalizedDuelWeapons[netState.pvpWeaponChoice]?.name || "Balanced Pistol") :
    state.mode === "tournament" ? (tournamentWeapons[netState.tourneyWeapon]?.name || "Arena Pistol") :
    (weapons[state.weapon]?.name || "Pistol");
  const modePrefix = state.mode === "pvp1v1"
    ? `1v1 (${netState.joinedRoomCode || netState.roomCode} • ${netState.pvpMode === "wager" ? `Wager ${netState.lockedWagerAmount || netState.wagerAmount}🪙` : "Friendly"}) • `
    : state.mode === "tournament"
      ? "Tournament Arena • "
      : "";
  const text = `${modePrefix}${wpName} • ${themeNamesEn[state.theme] || "City Street"}`;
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
  if (!ctx || !state.paused || state.shopModalOpen || state.accessoriesModalOpen || state.settingsModalOpen || state.friendsModalOpen) return;
  ctx.save();
  ctx.fillStyle = "rgba(2, 6, 23, 0.68)";
  ctx.fillRect(0, 0, w, h);

  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = "#ffffff";
  ctx.font = "900 30px sans-serif";
  ctx.fillText("Game Paused", w * 0.5, h * 0.36);

  const btnW = Math.min(210, w * 0.62);
  const btnH = 38;
  const resumeBtn = { id: "resume", label: "Resume", x: (w - btnW) * 0.5, y: h * 0.47, w: btnW, h: btnH, bg: "#0284c7", border: "#7dd3fc" };
  const homeBtn = { id: "toHome", label: "Home Screen", x: (w - btnW) * 0.5, y: h * 0.47 + 48, w: btnW, h: btnH, bg: "#334155", border: "#cbd5e1" };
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
  ctx.strokeText("You Lost", w * 0.5, h * 0.45); ctx.fillText("You Lost", w * 0.5, h * 0.45);
  ctx.fillStyle = "#f8fafc"; ctx.font = "600 16px sans-serif";
  const prefix = state.mode === "secret" ? "Secret Level" : "Level";
  ctx.fillText(`Resetting ${prefix} ${state.deathAnim.failedLevel}...`, w * 0.5, h * 0.56);
  ctx.restore();
}

function drawSettingsModal(w, h) {
  if (!ctx || !state.settingsModalOpen) return;
  settingsOverlayHits = [];
  ctx.save();
  ctx.fillStyle = "rgba(2, 6, 23, 0.8)";
  ctx.fillRect(0, 0, w, h);

  const mw = Math.min(w - 32, 430);
  const mh = Math.min(h - 28, 295);
  const mx = (w - mw) * 0.5;
  const my = (h - mh) * 0.5;

  ctx.fillStyle = "#0f172a";
  ctx.strokeStyle = "#38bdf8";
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.roundRect(mx, my, mw, mh, 14); ctx.fill(); ctx.stroke();

  ctx.fillStyle = "#ffffff";
  ctx.font = "bold 18px sans-serif";
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.fillText("Settings", mx + 16, my + 24);

  const closeBox = { id: "closeSettings", x: mx + mw - 44, y: my + 10, w: 32, h: 28 };
  settingsOverlayHits.push(closeBox);
  ctx.fillStyle = "#be123c";
  ctx.beginPath(); ctx.roundRect(closeBox.x, closeBox.y, closeBox.w, closeBox.h, 7); ctx.fill();
  ctx.fillStyle = "#ffffff";
  ctx.font = "bold 14px sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("✕", closeBox.x + closeBox.w * 0.5, closeBox.y + closeBox.h * 0.5 + 1);

  const nameCostLabel = !state.freeNameChangeUsed ? "FREE" : `${NAME_CHANGE_COST}🪙`;
  const changeNameBox = { id: "changePlayerName", x: mx + 20, y: my + 48, w: mw - 40, h: 36 };
  settingsOverlayHits.push(changeNameBox);
  ctx.fillStyle = "#1e293b";
  ctx.strokeStyle = "#fde047";
  ctx.lineWidth = 1.4;
  ctx.beginPath(); ctx.roundRect(changeNameBox.x, changeNameBox.y, changeNameBox.w, changeNameBox.h, 8); ctx.fill(); ctx.stroke();
  ctx.fillStyle = "#fde047";
  ctx.font = "bold 12px sans-serif";
  ctx.fillText(`${getUniqueTag()}  •  Change Name (${nameCostLabel})`, changeNameBox.x + changeNameBox.w * 0.5, changeNameBox.y + changeNameBox.h * 0.5 + 1);

  const toggleBox = { id: "toggleMusic", x: mx + 20, y: my + 94, w: mw - 40, h: 38 };
  settingsOverlayHits.push(toggleBox);
  ctx.fillStyle = state.musicEnabled ? "#047857" : "#475569";
  ctx.strokeStyle = "#cbd5e1";
  ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.roundRect(toggleBox.x, toggleBox.y, toggleBox.w, toggleBox.h, 9); ctx.fill(); ctx.stroke();
  ctx.fillStyle = "#ffffff";
  ctx.font = "bold 13.5px sans-serif";
  ctx.fillText(state.musicEnabled ? "Music: ON (Click to Mute)" : "Music: OFF (Click to Enable)", toggleBox.x + toggleBox.w * 0.5, toggleBox.y + toggleBox.h * 0.5 + 1);

  const volPct = Math.round(state.musicVolume * 100);
  ctx.fillStyle = "#e2e8f0";
  ctx.font = "bold 13.5px sans-serif";
  ctx.fillText(`Music Volume: ${volPct}%`, mx + mw * 0.5, my + 154);

  const btnW = (mw - 56) * 0.5;
  const downBox = { id: "volDown", x: mx + 20, y: my + 176, w: btnW, h: 36 };
  const upBox = { id: "volUp", x: mx + 36 + btnW, y: my + 176, w: btnW, h: 36 };
  settingsOverlayHits.push(downBox, upBox);

  for (const vb of [downBox, upBox]) {
    ctx.fillStyle = "#1e293b";
    ctx.strokeStyle = "#38bdf8";
    ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.roundRect(vb.x, vb.y, vb.w, vb.h, 9); ctx.fill(); ctx.stroke();
    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 13.5px sans-serif";
    ctx.fillText(vb.id === "volDown" ? "Volume (-)" : "Volume (+)", vb.x + vb.w * 0.5, vb.y + vb.h * 0.5 + 1);
  }

  ctx.restore();
}

function drawAccessoriesModal(w, h) {
  if (!ctx || !state.accessoriesModalOpen) return;
  accessoriesOverlayHits = [];
  ctx.save();
  ctx.fillStyle = "rgba(2, 6, 23, 0.84)";
  ctx.fillRect(0, 0, w, h);

  const mw = Math.min(w - 20, 680);
  const mh = Math.min(h - 20, 420);
  const mx = (w - mw) * 0.5;
  const my = (h - mh) * 0.5;

  ctx.fillStyle = "#0f172a";
  ctx.strokeStyle = "#38bdf8";
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.roundRect(mx, my, mw, mh, 14); ctx.fill(); ctx.stroke();

  ctx.fillStyle = "#ffffff";
  ctx.font = "bold 17px sans-serif";
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.fillText(`Accessories  •  Coins: ${state.coins}`, mx + 16, my + 22);

  const closeBox = { id: "closeAccessories", x: mx + mw - 44, y: my + 9, w: 32, h: 26 };
  accessoriesOverlayHits.push(closeBox);
  ctx.fillStyle = "#be123c";
  ctx.beginPath(); ctx.roundRect(closeBox.x, closeBox.y, closeBox.w, closeBox.h, 7); ctx.fill();
  ctx.fillStyle = "#ffffff";
  ctx.font = "bold 13px sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("✕", closeBox.x + closeBox.w * 0.5, closeBox.y + closeBox.h * 0.5 + 1);

  const catTop = my + 44;
  const catGap = 5;
  const catCols = 4;
  const catW = (mw - 24 - catGap * (catCols - 1)) / catCols;
  const catH = 28;

  accessoryCategories.forEach((cat, idx) => {
    const col = idx % catCols;
    const row = Math.floor(idx / catCols);
    const bx = mx + 12 + col * (catW + catGap);
    const by = catTop + row * (catH + catGap);
    const active = state.selectedCategory === cat.id;

    ctx.fillStyle = active ? "#0284c7" : "#1e293b";
    ctx.strokeStyle = active ? "#7dd3fc" : "#475569";
    ctx.lineWidth = active ? 1.8 : 1.1;
    ctx.beginPath(); ctx.roundRect(bx, by, catW, catH, 7); ctx.fill(); ctx.stroke();

    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 11.5px sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(cat.label, bx + catW * 0.5, by + catH * 0.5 + 0.5);

    accessoriesOverlayHits.push({ id: "selectCategory", categoryId: cat.id, x: bx, y: by, w: catW, h: catH });
  });

  const contentTop = catTop + catH * 2 + catGap + 10;
  const contentH = mh - (contentTop - my) - 12;
  const previewW = Math.min(165, mw * 0.28);
  const previewX = mx + 12;

  ctx.fillStyle = "rgba(15, 23, 42, 0.92)";
  ctx.strokeStyle = "#334155";
  ctx.lineWidth = 1.3;
  ctx.beginPath(); ctx.roundRect(previewX, contentTop, previewW, contentH, 10); ctx.fill(); ctx.stroke();

  const pal = skins[state.skin] || skins.cyber;
  drawCuteRobotToContext(
    ctx,
    previewX + previewW * 0.5,
    contentTop + contentH * 0.54,
    22,
    0.15,
    pal,
    Math.sin(state.tick * 0.06) * 2.5,
    "round",
    true
  );

  ctx.fillStyle = "#e2e8f0";
  ctx.font = "bold 11px sans-serif";
  ctx.textAlign = "center";
  ctx.fillText(pal.name, previewX + previewW * 0.5, contentTop + 16);

  const itemsInCat = accessoriesCatalog.filter((a) => a.category === state.selectedCategory);
  const listX = previewX + previewW + 10;
  const listW = mw - (listX - mx) - 12;
  const itemGap = 7;
  const itemH = Math.max(40, Math.min(62, Math.floor((contentH - itemGap * (itemsInCat.length - 1)) / Math.max(1, itemsInCat.length))));

  itemsInCat.forEach((acc, i) => {
    const iy = contentTop + i * (itemH + itemGap);
    const owned = state.ownedAccessories.includes(acc.id);
    const equipped = state.equippedAccessories[acc.category] === acc.id;

    ctx.fillStyle = equipped ? "rgba(4, 120, 87, 0.45)" : "rgba(30, 41, 59, 0.9)";
    ctx.strokeStyle = equipped ? "#34d399" : "rgba(148, 163, 184, 0.35)";
    ctx.lineWidth = equipped ? 1.8 : 1.1;
    ctx.beginPath(); ctx.roundRect(listX, iy, listW, itemH, 8); ctx.fill(); ctx.stroke();

    drawAccessoryIllustration(ctx, listX + 24, iy + itemH * 0.5, acc, 1.05);

    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 12.5px sans-serif";
    ctx.textAlign = "left";
    ctx.fillText(acc.name, listX + 46, iy + itemH * 0.5);

    const statusText = equipped ? "Equipped (Click to Unequip)" : owned ? "Equip" : `Buy • ${acc.cost}🪙`;
    ctx.fillStyle = equipped ? "#6ee7b7" : owned ? "#7dd3fc" : "#fde047";
    ctx.font = "bold 11.5px sans-serif";
    ctx.textAlign = "right";
    ctx.fillText(statusText, listX + listW - 12, iy + itemH * 0.5);

    accessoriesOverlayHits.push({ id: "toggleAccessory", item: acc, x: listX, y: iy, w: listW, h: itemH });
  });

  ctx.restore();
}

function drawOnCanvasShopModal(w, h) {
  if (!ctx || !state.shopModalOpen) return;
  shopOverlayHits = [];
  ctx.save();
  ctx.fillStyle = "rgba(2, 6, 23, 0.82)";
  ctx.fillRect(0, 0, w, h);

  const mw = Math.min(w - 20, 660);
  const mh = Math.min(h - 20, 420);
  const mx = (w - mw) * 0.5;
  const my = (h - mh) * 0.5;

  ctx.fillStyle = "#0f172a";
  ctx.strokeStyle = "#38bdf8";
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.roundRect(mx, my, mw, mh, 14); ctx.fill(); ctx.stroke();

  const title = state.shopTab === "weapons" ? "Weapons & Upgrades" : "Robot Skins (12)";
  ctx.fillStyle = "#ffffff";
  ctx.font = "bold 17px sans-serif";
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.fillText(`${title}  •  Coins: ${state.coins}`, mx + 16, my + 22);

  const closeBox = { id: "closeShop", x: mx + mw - 44, y: my + 9, w: 32, h: 26 };
  shopOverlayHits.push(closeBox);
  ctx.fillStyle = "#be123c";
  ctx.beginPath(); ctx.roundRect(closeBox.x, closeBox.y, closeBox.w, closeBox.h, 7); ctx.fill();
  ctx.fillStyle = "#ffffff";
  ctx.font = "bold 13px sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("✕", closeBox.x + closeBox.w * 0.5, closeBox.y + closeBox.h * 0.5 + 1);

  const isWeaponFocus = state.shopTab === "weapons";
  const items = isWeaponFocus
    ? Object.keys(weapons).map((id) => ({ type: "weapon", id, name: weapons[id].name, cost: weapons[id].cost }))
    : Object.keys(skins).map((id) => ({ type: "skin", id, name: skins[id].name, cost: skins[id].cost }));

  const listTop = my + 44;
  const listH = isWeaponFocus ? Math.min(180, (mh - 56) * 0.52) : mh - 56;
  const cols = mw >= 480 ? 2 : 1;
  const gap = 7;
  const rows = Math.max(1, Math.ceil(items.length / cols));
  const rowH = Math.max(32, Math.min(46, Math.floor((listH - gap * (rows - 1)) / rows)));
  const cardW = (mw - 24 - gap * (cols - 1)) / cols;

  items.forEach((item, idx) => {
    const col = idx % cols;
    const row = Math.floor(idx / cols);
    const cx = mx + 12 + col * (cardW + gap);
    const cy = listTop + row * (rowH + gap);
    if (cy + rowH > my + mh - 8) return;

    const isSelectedWp = item.type === "weapon" && selectedShopWeaponId === item.id;
    ctx.fillStyle = isSelectedWp ? "rgba(2, 132, 199, 0.35)" : "rgba(30, 41, 59, 0.9)";
    ctx.strokeStyle = isSelectedWp ? "#38bdf8" : "rgba(148, 163, 184, 0.35)";
    ctx.lineWidth = isSelectedWp ? 1.8 : 1.1;
    ctx.beginPath(); ctx.roundRect(cx, cy, cardW, rowH, 8); ctx.fill(); ctx.stroke();

    let label = `${item.name} • ${item.cost}🪙`;
    if (item.type === "weapon") {
      const wp = weapons[item.id];
      drawWeaponIllustration(ctx, cx + 24, cy + rowH * 0.5, wp.style, wp.color, 0.95);
      const owned = state.ownedWeapons.includes(item.id);
      const active = state.weapon === item.id;
      label = active ? `${wp.name} (Equipped)` : owned ? `${wp.name} • Select` : `${wp.name} • ${wp.cost}🪙`;
    } else if (item.type === "skin") {
      const sk = skins[item.id];
      drawCuteRobotToContext(ctx, cx + 22, cy + rowH * 0.5 + 4, 8.5, 0, sk, 0, "round", false);
      const owned = state.ownedSkins.includes(item.id);
      const active = state.skin === item.id;
      label = active ? `${sk.name} (Equipped)` : owned ? `${sk.name} • Select` : `${sk.name} • ${sk.cost}🪙`;
    }

    ctx.fillStyle = "#f8fafc";
    ctx.font = "bold 11.5px sans-serif";
    ctx.textAlign = "left";
    ctx.fillText(label, cx + 44, cy + rowH * 0.5 + 0.5);

    shopOverlayHits.push({ id: "buyItem", item, x: cx, y: cy, w: cardW, h: rowH });
  });

  if (isWeaponFocus) {
    const upgTop = listTop + Math.min(listH + 10, rows * (rowH + gap) + 8);
    const upgH = Math.max(78, my + mh - upgTop - 10);
    const wpObj = weapons[selectedShopWeaponId] || weapons.pistol;
    const stats = getWeaponStats(selectedShopWeaponId);
    const owned = state.ownedWeapons.includes(selectedShopWeaponId);

    ctx.fillStyle = "rgba(15, 23, 42, 0.95)";
    ctx.strokeStyle = "#eab308";
    ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.roundRect(mx + 12, upgTop, mw - 24, upgH, 9); ctx.fill(); ctx.stroke();

    drawWeaponIllustration(ctx, mx + 36, upgTop + 20, wpObj.style, wpObj.color, 1.15);
    ctx.fillStyle = "#fde047";
    ctx.font = "bold 13px sans-serif";
    ctx.textAlign = "left";
    ctx.fillText(
      owned ? `${wpObj.name} Upgrades` : `Buy ${wpObj.name} first to upgrade`,
      mx + 62,
      upgTop + 18
    );

    const bGap = 6;
    const bW = (mw - 36 - bGap * 2) / 3;
    const bH = Math.min(36, Math.max(28, upgH - 42));
    const bY = upgTop + upgH - bH - 8;

    const specs = [
      { key: "power", title: `Power (${stats.upg.power})` },
      { key: "speed", title: `Speed (${stats.upg.speed})` },
      { key: "strength", title: `Strength (${stats.upg.strength})` }
    ];

    specs.forEach((sp, sIdx) => {
      const bx = mx + 18 + sIdx * (bW + bGap);
      const cost = getUpgradeCost(selectedShopWeaponId, sp.key);
      ctx.fillStyle = owned ? "#1e293b" : "#0f172a";
      ctx.strokeStyle = owned ? "#38bdf8" : "#475569";
      ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.roundRect(bx, bY, bW, bH, 7); ctx.fill(); ctx.stroke();

      ctx.fillStyle = owned ? "#ffffff" : "#94a3b8";
      ctx.font = "bold 10.5px sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(`${sp.title} • ${cost}🪙`, bx + bW * 0.5, bY + bH * 0.5 + 0.5);

      shopOverlayHits.push({ id: "upgradeWeapon", weaponId: selectedShopWeaponId, statKey: sp.key, x: bx, y: bY, w: bW, h: bH });
    });
  }

  ctx.restore();
}

function drawRiderHomeScreen(w, h) {
  if (!ctx) return;

  const bgGrad = ctx.createLinearGradient(0, 0, 0, h);
  bgGrad.addColorStop(0, "#08192c");
  bgGrad.addColorStop(0.55, "#0d2540");
  bgGrad.addColorStop(1, "#070c16");
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, w, h);

  ctx.save();
  const glow = ctx.createRadialGradient(w * 0.5, h * 0.22, 10, w * 0.5, h * 0.22, Math.max(w, h) * 0.45);
  glow.addColorStop(0, "rgba(56, 189, 248, 0.32)");
  glow.addColorStop(1, "rgba(56, 189, 248, 0)");
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, w, h);

  ctx.strokeStyle = "rgba(125, 211, 252, 0.16)";
  ctx.lineWidth = 1;
  const scrollY = (state.tick * 1.2) % 28;
  for (let y = h * 0.58 + scrollY; y < h; y += 28) {
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke();
  }
  for (let x = 0; x <= w; x += 56) {
    ctx.beginPath(); ctx.moveTo(x, h * 0.58); ctx.lineTo(w * 0.5 + (x - w * 0.5) * 1.45, h); ctx.stroke();
  }

  ctx.fillStyle = "rgba(15, 23, 42, 0.78)";
  ctx.strokeStyle = "#fbbf24";
  ctx.lineWidth = 1.5;
  const coinText = `Coins: ${state.coins} • ${getUniqueTag()}`;
  ctx.font = "bold 12px sans-serif";
  const coinBoxW = ctx.measureText(coinText).width + 24;
  ctx.beginPath(); ctx.roundRect((w - coinBoxW) * 0.5, 10, coinBoxW, 24, 9); ctx.fill(); ctx.stroke();
  ctx.fillStyle = "#fde047";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(coinText, w * 0.5, 22.5);

  const pulse = Math.sin(state.tick * 0.05) * 4;
  const palette = skins[state.skin] || skins.cyber;
  drawCuteRobot(w * 0.5, h * 0.15 + pulse * 0.35, 17, Math.sin(state.tick * 0.03) * 0.35, palette, pulse * 0.35, "round", true);

  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = "900 34px sans-serif";
  ctx.shadowColor = "#38bdf8";
  ctx.shadowBlur = 18;
  ctx.strokeStyle = "#082f49";
  ctx.lineWidth = 5;
  ctx.strokeText("Robot100", w * 0.5, h * 0.26);
  ctx.fillStyle = "#38bdf8";
  ctx.fillText("Robot100", w * 0.5, h * 0.26);
  ctx.shadowBlur = 0;

  const btnW = Math.min(232, w * 0.52);
  const centerLeft = (w - btnW) * 0.5;
  const centerRight = centerLeft + btnW;

  const mainModeW = Math.min(148, Math.max(106, centerLeft - 24));
  const mainModeH = 54;
  const mainModeY = h * 0.43;
  const leftPvpBtn = {
    id: "open1v1Lobby",
    label: "1v1",
    x: Math.max(14, centerLeft - mainModeW - 14),
    y: mainModeY,
    w: mainModeW,
    h: mainModeH,
    bg: "#0284c7",
    border: "#7dd3fc"
  };
  const rightTourneyBtn = {
    id: "startTournamentSide",
    label: "Tournament",
    x: Math.min(w - mainModeW - 14, centerRight + 14),
    y: mainModeY,
    w: mainModeW,
    h: mainModeH,
    bg: "#b45309",
    border: "#fde047"
  };

  const reqBadge = netState.incomingRequests.length > 0 ? ` (${netState.incomingRequests.length})` : "";
  const friendsBtn = {
    id: "openFriends",
    label: `Friends${reqBadge}`,
    x: 14,
    y: h * 0.64,
    w: Math.min(134, w * 0.22),
    h: 34,
    bg: "#1e3a8a",
    border: "#93c5fd"
  };

  const btnH = 29;
  const startY = h * 0.33;
  const gap = 33;

  homeButtons = [
    leftPvpBtn,
    rightTourneyBtn,
    friendsBtn,
    { id: "start", label: `Play • Level ${state.level}`, x: centerLeft, y: startY, w: btnW, h: btnH, bg: "#0284c7", border: "#7dd3fc" },
    { id: "weapons", label: "Weapons Shop", x: centerLeft, y: startY + gap, w: btnW, h: btnH, bg: "#7e22ce", border: "#e879f9" },
    { id: "skins", label: "Skins Shop", x: centerLeft, y: startY + gap * 2, w: btnW, h: btnH, bg: "#047857", border: "#6ee7b7" },
    { id: "secret", label: `Secret • Level ${state.secretLevel}`, x: centerLeft, y: startY + gap * 3, w: btnW, h: btnH, bg: "#b45309", border: "#fde047" },
    { id: "accessories", label: "Accessories", x: centerLeft, y: startY + gap * 4, w: btnW, h: btnH, bg: "#be123c", border: "#fda4af" },
    { id: "settings", label: "Settings", x: centerLeft, y: startY + gap * 5, w: btnW, h: btnH, bg: "#1e293b", border: "#94a3b8" }
  ];

  for (const b of homeButtons) {
    ctx.fillStyle = "rgba(2, 6, 23, 0.55)";
    ctx.beginPath(); ctx.roundRect(b.x + 2, b.y + 4, b.w, b.h, 10); ctx.fill();

    ctx.fillStyle = b.bg;
    ctx.strokeStyle = b.border;
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.roundRect(b.x, b.y, b.w, b.h, 10); ctx.fill(); ctx.stroke();

    ctx.fillStyle = "#ffffff";
    ctx.font = b.id === "open1v1Lobby" || b.id === "startTournamentSide" ? "900 16px sans-serif" : "bold 13px sans-serif";
    ctx.fillText(b.label, b.x + b.w * 0.5, b.y + b.h * 0.5 + 1);
  }

  ctx.restore();
}

function drawScene() {
  if (!ctx || !el.canvas) return;
  const w = el.canvas.width, h = el.canvas.height;
  if (state.screen === "name_select") {
    drawNameSelectScreen(w, h);
    return;
  }
  if (state.screen === "home") {
    drawRiderHomeScreen(w, h);
    drawPvpLobbyModal(w, h);
    drawFriendsModal(w, h);
    drawOnCanvasShopModal(w, h);
    drawAccessoriesModal(w, h);
    drawSettingsModal(w, h);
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

  if (state.mode !== "tournament" && state.mode !== "pvp1v1") {
    drawEntranceGate();
    if (state.mode === "normal" && !state.boss) drawPad(exitPad, "rgba(34, 197, 94, 0.24)", "#22c55e", "Goal");
  }

  for (const box of obstacles) drawObstacleIllustrated(box);
  for (const an of zooAnimals) drawZooAnimalReal(an);
  for (const car of cars) drawCar(car);
  for (const cam of camels) drawCamelReal(cam);

  if (state.mode === "tournament" && netState.tourneyArena) {
    for (const rv of netState.tourneyArena.rivals) {
      const rPal = skins[rv.skin] || skins.crimson;
      drawCuteRobot(rv.x, rv.y, rv.radius, rv.aimAngle, rPal, Math.sin(state.tick * 0.14) * 2, "round", false);
      drawNameTagAboveRobot(rv.x, rv.y, rv.radius, rv.name, "#fca5a5");
    }
  }

  if (state.mode === "pvp1v1" && netState.opponent) {
    const oppPal = skins[netState.opponent.skin] || skins.crimson;
    drawCuteRobot(netState.opponent.x, netState.opponent.y, player.radius, netState.opponent.aimAngle, oppPal, Math.sin(state.tick * 0.15) * 2, "round", false);
    drawNameTagAboveRobot(netState.opponent.x, netState.opponent.y, player.radius, netState.opponent.name || "Opponent", "#fda4af");
  }

  for (const e of enemies) {
    const ang = Math.atan2(player.y - e.y, player.x - e.x);
    const botPalette =
      e.type === "burst" ? { body: "#fbbf24", shade: "#b45309", visor: "#fef9c3", accent: "#f59e0b" } :
      e.type === "rapid" ? { body: "#f472b6", shade: "#be185d", visor: "#fce7f3", accent: "#ec4899" } :
      e.type === "heavy" ? { body: "#ef4444", shade: "#7f1d1d", visor: "#fee2e2", accent: "#f87171" } :
      e.type === "nova" ? { body: "#c084fc", shade: "#581c87", visor: "#f3e8ff", accent: "#d8b4fe" } :
      { body: "#fb7185", shade: "#be123c", visor: "#ffe4e6", accent: "#f43f5e" };
    const shape = e.type === "heavy" ? "box" : e.type === "nova" ? "hex" : "round";
    drawCuteRobot(e.x, e.y, e.radius, ang, botPalette, Math.sin(e.phase) * 2, shape, false);
  }

  if (state.boss) {
    const ang = Math.atan2(player.y - state.boss.y, player.x - state.boss.x);
    drawCuteRobot(state.boss.x, state.boss.y, state.boss.radius, ang, state.boss.palette, Math.sin(Date.now() * 0.008) * 3, "hex", false);
    const hpW = Math.min(280, w * 0.58), hpX = (w - hpW) * 0.5;
    ctx.fillStyle = "rgba(15, 23, 42, 0.88)"; ctx.fillRect(hpX, 36, hpW, 11);
    ctx.fillStyle = "#f43f5e"; ctx.fillRect(hpX, 36, hpW * Math.max(0, state.boss.hp / state.boss.maxHp), 11);
    ctx.fillStyle = "#ffffff"; ctx.font = "bold 10px sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.fillText(`${state.boss.name} (${Math.max(0, Math.ceil(state.boss.hp))}/${state.boss.maxHp})`, w * 0.5, 41.5);
  }

  if (!state.deathAnim) {
    drawCuteRobot(player.x, player.y, player.radius, player.aimAngle, palette, Math.sin(player.walkPhase) * 2.2, "round", true);
    drawNameTagAboveRobot(player.x, player.y, player.radius, getDisplayName(), "#7dd3fc");
  }

  for (const p of projectiles) {
    ctx.save(); ctx.shadowColor = p.color; ctx.shadowBlur = 12; ctx.fillStyle = p.style === "laser" ? p.color : "#ffffff";
    const rad = p.style === "rocket" ? 6.5 : p.style === "plasma" ? 6 : 4.5;
    ctx.beginPath(); ctx.arc(p.x, p.y - 6, rad, 0, Math.PI * 2); ctx.fill(); ctx.restore();
  }
  for (const ep of enemyProjectiles) {
    ctx.save(); ctx.shadowColor = ep.color; ctx.shadowBlur = 12; ctx.fillStyle = ep.color;
    ctx.beginPath(); ctx.arc(ep.x, ep.y - 6, ep.radius || 5, 0, Math.PI * 2); ctx.fill(); ctx.restore();
  }
  for (const pt of particles) {
    ctx.save(); ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife); ctx.fillStyle = pt.color;
    ctx.beginPath(); ctx.arc(pt.x, pt.y - 6, 3.5, 0, Math.PI * 2); ctx.fill(); ctx.restore();
  }

  drawTournamentZoneOverlay(w, h);
  drawLevelLocationBadge(w);
  drawSidePauseButton(w, h);
  drawPvpPhaseOverlays(w, h);
  drawPauseModal(w, h);
  drawOnCanvasShopModal(w, h);
  drawAccessoriesModal(w, h);
  drawSettingsModal(w, h);
  drawFriendsModal(w, h);
  drawDeathOverlay(w, h);
}

function handleShopBuyItem(item) {
  if (!item) return;
  if (item.type === "weapon") {
    selectedShopWeaponId = item.id;
    if (state.ownedWeapons.includes(item.id)) { state.weapon = item.id; updateHud(); saveProgress(); return; }
    if (state.coins < item.cost) { alert("Not enough coins!"); return; }
    state.coins -= item.cost;
    state.ownedWeapons.push(item.id);
    state.weapon = item.id;
    if (!state.weaponUpgrades[item.id]) state.weaponUpgrades[item.id] = { power: 0, speed: 0, strength: 0 };
    updateHud();
    saveProgress();
  } else if (item.type === "skin") {
    if (state.ownedSkins.includes(item.id)) { state.skin = item.id; updateHud(); saveProgress(); return; }
    if (state.coins < item.cost) { alert("Not enough coins!"); return; }
    state.coins -= item.cost; state.ownedSkins.push(item.id); state.skin = item.id;
    updateHud();
    saveProgress();
  }
}

function handleUpgradeWeapon(weaponId, statKey) {
  if (!state.ownedWeapons.includes(weaponId)) {
    alert("Buy this weapon first to upgrade it!");
    return;
  }
  if (!state.weaponUpgrades[weaponId]) {
    state.weaponUpgrades[weaponId] = { power: 0, speed: 0, strength: 0 };
  }
  const cost = getUpgradeCost(weaponId, statKey);
  if (state.coins < cost) {
    alert("Not enough coins for this upgrade!");
    return;
  }
  state.coins -= cost;
  state.weaponUpgrades[weaponId][statKey] = (state.weaponUpgrades[weaponId][statKey] || 0) + 1;
  updateHud();
  saveProgress();
}

function handleToggleAccessory(acc) {
  if (!acc) return;
  const owned = state.ownedAccessories.includes(acc.id);
  if (!owned) {
    if (state.coins < acc.cost) {
      alert("Not enough coins!");
      return;
    }
    state.coins -= acc.cost;
    state.ownedAccessories.push(acc.id);
    state.equippedAccessories[acc.category] = acc.id;
    saveProgress();
    return;
  }
  if (state.equippedAccessories[acc.category] === acc.id) {
    state.equippedAccessories[acc.category] = null;
  } else {
    state.equippedAccessories[acc.category] = acc.id;
  }
  saveProgress();
}

function handleNameSelectClick(px, py) {
  for (const b of nameSelectHits) {
    if (px >= b.x && px <= b.x + b.w && py >= b.y && py <= b.y + b.h) {
      if (b.id === "pickNameInput") {
        const entered = prompt("Enter your player name:", state.playerName || "");
        if (entered && entered.trim()) {
          state.playerName = entered.trim().slice(0, 14);
          state.nameSetOnce = true;
          ensureUniquePlayerTag();
          saveProgress();
        }
      } else if (b.id === "confirmNameContinue") {
        if (!state.playerName || !state.playerName.trim()) {
          const entered = prompt("Enter your player name to continue:");
          if (!entered || !entered.trim()) return true;
          state.playerName = entered.trim().slice(0, 14);
        }
        state.nameSetOnce = true;
        ensureUniquePlayerTag();
        state.screen = "home";
        saveProgress();
      }
      return true;
    }
  }
  return true;
}

function handlePvpLobbyClick(px, py) {
  if (!state.pvpLobbyOpen) return false;
  for (const b of pvpLobbyHits) {
    if (px >= b.x && px <= b.x + b.w && py >= b.y && py <= b.y + b.h) {
      if (b.id === "closePvpLobby") {
        closeOverlays();
      } else if (b.id === "lobbyJoinRoom") {
        const enteredCode = prompt("Enter 1v1 Room Code:", netState.joinedRoomCode || "");
        if (enteredCode && enteredCode.trim()) {
          netState.joinedRoomCode = enteredCode.trim().toUpperCase();
          netState.guestConnected = true;
          if (netState.connected && netState.socket) {
            netState.socket.emit("join_1v1_room", { code: netState.joinedRoomCode, tag: getUniqueTag() });
          }
        }
      } else if (b.id === "lobbyToggleMode") {
        netState.pvpMode = netState.pvpMode === "wager" ? "friendly" : "wager";
      } else if (b.id === "lobbyPickWager") {
        netState.pvpMode = "wager";
        netState.wagerAmount = b.amount;
      } else if (b.id === "lobbyConnectRival") {
        netState.guestConnected = true;
        if (!netState.opponent) {
          netState.opponent = {
            id: `opp_${generateUniqueCode(4)}`,
            name: `Rival_${generateUniqueCode(3)}`,
            tag: `Rival#${generateFourDigitTagCode()}`,
            x: 640,
            y: 220,
            aimAngle: Math.PI,
            skin: "crimson",
            hp: 100
          };
        }
      } else if (b.id === "lobbyStartBtn") {
        if (!netState.guestConnected && !netState.joinedRoomCode) {
          alert("Wait for the second player to connect first!");
          return true;
        }
        netState.myReady = true;
        if (netState.connected && netState.socket) {
          netState.socket.emit("pvp_1v1_ready", {
            code: netState.joinedRoomCode || netState.roomCode,
            ready: true
          });
        }
        beginPvpWeaponSelectionPhase();
      }
      return true;
    }
  }
  return true;
}

function handleFriendsOverlayClick(px, py) {
  for (const box of friendsOverlayHits) {
    if (px >= box.x && px <= box.x + box.w && py >= box.y && py <= box.y + box.h) {
      if (box.id === "closeFriends") closeOverlays();
      else if (box.id === "tabFriends") { state.friendsTab = "friends"; state.inspectedProfile = null; }
      else if (box.id === "tabRequests") { state.friendsTab = "requests"; state.inspectedProfile = null; }
      else if (box.id === "searchByUniqueTag") searchPlayerByUniqueTag();
      else if (box.id === "openFriendProfile") state.inspectedProfile = buildProfileFromTag(box.friend.tag);
      else if (box.id === "backFromProfile") state.inspectedProfile = null;
      else if (box.id === "profileSendRequest") sendFriendRequestToProfile(state.inspectedProfile);
      else if (box.id === "profileBlock") blockProfile(state.inspectedProfile);
      else if (box.id === "profileReport") reportProfile(state.inspectedProfile);
      else if (box.id === "simulateIncomingRequest") simulateIncomingRequestForTesting();
      else if (box.id === "acceptRequest") acceptFriendRequest(box.reqItem);
      else if (box.id === "declineRequest") declineFriendRequest(box.reqItem);
      return true;
    }
  }
  return true;
}

function handleActiveDuelWeaponPickClick(px, py) {
  if (state.mode !== "pvp1v1" || netState.pvpPhase !== "weapon_select") return false;
  for (const b of pvpLobbyHits) {
    if (b.id === "pickDuelWeapon" && px >= b.x && px <= b.x + b.w && py >= b.y && py <= b.y + b.h) {
      netState.pvpWeaponChoice = b.weaponId;
      return true;
    }
  }
  return true;
}

function handleShopOverlayClick(px, py) {
  for (const hBox of shopOverlayHits) {
    if (px >= hBox.x && px <= hBox.x + hBox.w && py >= hBox.y && py <= hBox.y + hBox.h) {
      if (hBox.id === "closeShop") closeOverlays();
      else if (hBox.id === "buyItem") handleShopBuyItem(hBox.item);
      else if (hBox.id === "upgradeWeapon") handleUpgradeWeapon(hBox.weaponId, hBox.statKey);
      return true;
    }
  }
  return true;
}

function handleAccessoriesOverlayClick(px, py) {
  for (const box of accessoriesOverlayHits) {
    if (px >= box.x && px <= box.x + box.w && py >= box.y && py <= box.y + box.h) {
      if (box.id === "closeAccessories") closeOverlays();
      else if (box.id === "selectCategory") state.selectedCategory = box.categoryId;
      else if (box.id === "toggleAccessory") handleToggleAccessory(box.item);
      return true;
    }
  }
  return true;
}

function handleSettingsOverlayClick(px, py) {
  for (const box of settingsOverlayHits) {
    if (px >= box.x && px <= box.x + box.w && py >= box.y && py <= box.y + box.h) {
      if (box.id === "closeSettings") closeOverlays();
      else if (box.id === "changePlayerName") requestNameChangeFromSettings();
      else if (box.id === "toggleMusic") {
        state.musicEnabled = !state.musicEnabled;
        musicEngine.ensureCtx();
        musicEngine.startLoop();
        saveProgress();
      } else if (box.id === "volDown") {
        state.musicVolume = Math.max(0, Number((state.musicVolume - 0.1).toFixed(2)));
        musicEngine.ensureCtx();
        musicEngine.startLoop();
        saveProgress();
      } else if (box.id === "volUp") {
        state.musicVolume = Math.min(1, Number((state.musicVolume + 0.1).toFixed(2)));
        musicEngine.ensureCtx();
        musicEngine.startLoop();
        saveProgress();
      }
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
        netState.pvpPhase = "none";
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
      else if (b.id === "open1v1Lobby") { initMultiplayerClient(); openPvpLobby(); }
      else if (b.id === "startTournamentSide") { initMultiplayerClient(); startTournamentMatch(el.canvas ? el.canvas.width : 800, el.canvas ? el.canvas.height : 450); }
      else if (b.id === "openFriends") openFriendsModal();
      else if (b.id === "weapons") openShopWithTab("weapons");
      else if (b.id === "skins") openShopWithTab("skins");
      else if (b.id === "secret") startGameFromHome("secret");
      else if (b.id === "accessories") openAccessoriesModal();
      else if (b.id === "settings") openSettingsModal();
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
  } catch (err) {}
  requestAnimationFrame(loop);
}

if (el.shootBtn) el.shootBtn.style.display = "none";
if (el.shopBtn) el.shopBtn.style.display = "none";
if (el.shopPanel) {
  el.shopPanel.classList.add("hidden");
  el.shopPanel.style.display = "none";
}
if (el.battery && el.battery.parentElement) el.battery.parentElement.style.display = "none";
if (el.level && el.level.parentElement) el.level.parentElement.style.display = "none";
if (el.coins && el.coins.parentElement) el.coins.parentElement.style.display = "none";

if (el.canvas) {
  el.canvas.style.touchAction = "none";
  el.canvas.addEventListener("mousemove", (event) => updateAimFromClientXY(event.clientX, event.clientY));
  el.canvas.addEventListener("mousedown", (event) => {
    if (event.button !== 0) return;
    musicEngine.ensureCtx();
    musicEngine.startLoop();
    const pt = updateAimFromClientXY(event.clientX, event.clientY);
    if (!pt) return;
    if (state.screen === "name_select") { handleNameSelectClick(pt.px, pt.py); return; }
    if (state.settingsModalOpen) { handleSettingsOverlayClick(pt.px, pt.py); return; }
    if (state.friendsModalOpen) { handleFriendsOverlayClick(pt.px, pt.py); return; }
    if (state.accessoriesModalOpen) { handleAccessoriesOverlayClick(pt.px, pt.py); return; }
    if (state.shopModalOpen) { handleShopOverlayClick(pt.px, pt.py); return; }
    if (state.pvpLobbyOpen) { handlePvpLobbyClick(pt.px, pt.py); return; }
    if (state.screen === "home") {
      handleHomePointerDown(pt.px, pt.py);
      return;
    }
    if (state.mode === "pvp1v1" && netState.pvpPhase === "weapon_select") {
      handleActiveDuelWeaponPickClick(pt.px, pt.py);
      return;
    }
    if (handlePauseClick(pt.px, pt.py)) return;
    if (state.paused) return;
    state.pointerDown = true;
    shoot();
  });
  window.addEventListener("mouseup", () => { state.pointerDown = false; });

  el.canvas.addEventListener("touchstart", (event) => {
    event.preventDefault();
    musicEngine.ensureCtx();
    musicEngine.startLoop();
    const t = event.changedTouches[0];
    if (!t) return;
    const pt = updateAimFromClientXY(t.clientX, t.clientY);
    if (!pt) return;
    if (state.screen === "name_select") { handleNameSelectClick(pt.px, pt.py); return; }
    if (state.settingsModalOpen) { handleSettingsOverlayClick(pt.px, pt.py); return; }
    if (state.friendsModalOpen) { handleFriendsOverlayClick(pt.px, pt.py); return; }
    if (state.accessoriesModalOpen) { handleAccessoriesOverlayClick(pt.px, pt.py); return; }
    if (state.shopModalOpen) { handleShopOverlayClick(pt.px, pt.py); return; }
    if (state.pvpLobbyOpen) { handlePvpLobbyClick(pt.px, pt.py); return; }
    if (state.screen === "home") {
      handleHomePointerDown(pt.px, pt.py);
      return;
    }
    if (state.mode === "pvp1v1" && netState.pvpPhase === "weapon_select") {
      handleActiveDuelWeaponPickClick(pt.px, pt.py);
      return;
    }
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
  musicEngine.ensureCtx();
  musicEngine.startLoop();
  if ((state.shopModalOpen || state.accessoriesModalOpen || state.settingsModalOpen || state.pvpLobbyOpen || state.friendsModalOpen) && event.code === "Escape") {
    closeOverlays();
    return;
  }
  if (state.screen === "home" && !state.shopModalOpen && !state.accessoriesModalOpen && !state.settingsModalOpen && !state.pvpLobbyOpen && !state.friendsModalOpen && (event.code === "Enter" || event.code === "Space")) {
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

window.addEventListener("resize", resizeCanvas);
loadProgress();
configureLevel(state.level, "normal");
resizeCanvas();
loop();
initMultiplayerClient();
