import type { LanguageId } from '../types/game';

export interface Translations {
  // Common
  close: string;
  cancel: string;
  save: string;
  reset: string;
  back: string;
  on: string;
  off: string;
  active: string;
  language: string;
  languageLabel: string;
  settings: string;
  customHud: string;
  customHudSub: string;
  // Auth / Loading
  loadingSub: string;
  loadingAssets: string;
  choiceTagline: string;
  signIn: string;
  guest: string;
  quickLocal: string;
  accountHeader: string;
  loginTab: string;
  registerTab: string;
  processing: string;
  createAccount: string;
  guestTitle: string;
  guestSub: string;
  guestPlaceholder: string;
  continueLobby: string;
  // Lobby
  shop: string;
  luckRoyale: string;
  royaleShort: string;
  events: string;
  missions: string;
  guild: string;
  redeem: string;
  ranked: string;
  vault: string;
  character: string;
  pet: string;
  armory: string;
  skill: string;
  loadout: string;
  deploy: string;
  chatPlaceholder: string;
  globalChat: string;
  friendsTeam: string;
  team: string;
  listTab: string;
  addTab: string;
  historyTab: string;
  searchNick: string;
  playerIdPlaceholder: string;
  noRequests: string;
  noHistory: string;
  dragHintLobby: string;
  // Profile
  profile: string;
  overview: string;
  statistics: string;
  matchHistory: string;
  changeAvatar: string;
  shareProfile: string;
  totalKills: string;
  winRate: string;
  kdRatio: string;
  totalMatches: string;
  noMatches: string;
  // Vault
  vaultTitle: string;
  vaultRotateHint: string;
  resetOutfit: string;
  saveReturn: string;
  tabOutfit: string;
  tabHeadgear: string;
  tabMask: string;
  tabBackpack: string;
  tabNeck: string;
  tabColors: string;
  tabBundles: string;
  none: string;
  equipped: string;
  select: string;
  // Armory
  armoryTitle: string;
  armoryRotateHint: string;
  damage: string;
  fireRate: string;
  range: string;
  accuracy: string;
  mobility: string;
  unequip: string;
  equipWeapon: string;
  buy: string;
  // Redeem
  redeemTitle: string;
  redeemSub: string;
  redeemCodeLabel: string;
  paste: string;
  clear: string;
  redeemBtn: string;
  redeemBusy: string;
  redeemGuide: string;
  claimHistory: string;
  noRedeems: string;
  rewardReceived: string;
  done: string;
  // Settings / Pause
  audio: string;
  graphics: string;
  smooth: string;
  standard: string;
  ultra: string;
  max: string;
  refreshRate: string;
  normal60: string;
  high120: string;
  shadows: string;
  autoBoost: string;
  lookSensitivity: string;
  adsSensitivity: string;
  sfxVolume: string;
  crosshairColor: string;
  autoSprint: string;
  leftFire: string;
  autoLoot: string;
  aimAssist: string;
  showFps: string;
  adminPanel: string;
  signOut: string;
  matchPaused: string;
  resume: string;
  exitLobby: string;
  // Match HUD
  outOfZone: string;
  dropNow: string;
  openParachute: string;
  pickDrop: string;
  freefall: string;
  parachute: string;
  alive: string;
  kills: string;
  backpack: string;
  tacticalMap: string;
  tapWaypoint: string;
  clearPin: string;
  buyShopTitle: string;
  readyFight: string;
  victory: string;
  eliminated: string;
  playAgain: string;
  returnLobby: string;
  headshot: string;
  reload: string;
  // Custom HUD Editor
  hudEditorTitle: string;
  hudSize: string;
  hudOpacity: string;
  hudRequired: string;
  hudPreset: string;
  hudPreset2: string;
  hudPreset3: string;
  hudPreset4: string;
  hudDragHint: string;
  collapse: string;
  expand: string;
  // Free Fire Hubs
  petTitle: string;
  loadoutTitle: string;
  guildTitle: string;
  leaderboardTitle: string;
  mailTitle: string;
  claimAll: string;
  claim: string;
  claimed: string;
}

const EN: Translations = {
  close: 'Close',
  cancel: 'Cancel',
  save: 'Save',
  reset: 'Reset',
  back: 'Back',
  on: 'ON',
  off: 'OFF',
  active: 'ACTIVE',
  language: 'Language',
  languageLabel: 'ENGLISH',
  settings: 'SETTINGS',
  customHud: 'CUSTOM HUD',
  customHudSub: 'LAYOUT & BUTTON SIZE',
  loadingSub: 'TACTICAL 3D BATTLE ROYALE',
  loadingAssets: 'Loading combat arena & 3D assets...',
  choiceTagline: 'Drag to inspect your operator. Choose an entry mode to deploy.',
  signIn: 'SIGN IN',
  guest: 'GUEST',
  quickLocal: 'Quick start with local profile',
  accountHeader: 'STRIKEPOINT ID',
  loginTab: 'LOGIN',
  registerTab: 'REGISTER',
  processing: 'PROCESSING...',
  createAccount: 'CREATE ACCOUNT',
  guestTitle: 'OPERATOR',
  guestSub: 'Enter your callsign to deploy directly into the STRIKEPOINT arena.',
  guestPlaceholder: 'Enter callsign (3–16 chars)...',
  continueLobby: 'ENTER LOBBY',
  shop: 'SHOP',
  luckRoyale: 'LUCK ROYALE',
  royaleShort: 'ROYALE',
  events: 'EVENTS',
  missions: 'MISSIONS',
  guild: 'CLAN',
  redeem: 'REDEEM',
  ranked: 'RANKED',
  vault: 'VAULT',
  character: 'OPERATOR',
  pet: 'COMPANION',
  armory: 'ARMORY',
  skill: 'SKILL',
  loadout: 'LOADOUT',
  deploy: 'DEPLOY',
  chatPlaceholder: 'Global channel: tap to open',
  globalChat: 'GLOBAL CHANNEL',
  friendsTeam: 'FRIENDS & SQUAD',
  team: 'Squad',
  listTab: 'Roster',
  addTab: 'Add',
  historyTab: 'History',
  searchNick: 'Search callsign...',
  playerIdPlaceholder: 'Player ID...',
  noRequests: 'No pending friend requests.',
  noHistory: 'No invite history yet.',
  dragHintLobby: 'Drag to rotate operator · Tap operator for Emotes',
  profile: 'PROFILE',
  overview: 'OVERVIEW',
  statistics: 'STATISTICS',
  matchHistory: 'MATCH HISTORY',
  changeAvatar: 'Change Avatar',
  shareProfile: 'SHARE PROFILE',
  totalKills: 'TOTAL KILLS',
  winRate: 'WIN RATE',
  kdRatio: 'K/D RATIO',
  totalMatches: 'MATCHES',
  noMatches: 'No completed matches yet. Press DEPLOY to enter combat.',
  vaultTitle: 'VAULT & GEAR',
  vaultRotateHint: 'Drag the 3D operator to inspect gear from every angle',
  resetOutfit: 'RESET GEAR',
  saveReturn: 'SAVE & RETURN',
  tabOutfit: 'OUTFIT',
  tabHeadgear: 'HEAD',
  tabMask: 'MASK',
  tabBackpack: 'BACK',
  tabNeck: 'NECK',
  tabColors: 'COLORS',
  tabBundles: 'BUNDLES',
  none: 'None',
  equipped: 'EQUIPPED',
  select: 'EQUIP',
  armoryTitle: 'ARMORY 3D',
  armoryRotateHint: 'Drag weapon model to inspect 360°',
  damage: 'Damage',
  fireRate: 'Fire Rate',
  range: 'Range',
  accuracy: 'Accuracy',
  mobility: 'Mobility',
  unequip: 'UNEQUIP',
  equipWeapon: 'EQUIP WEAPON',
  buy: 'BUY',
  redeemTitle: 'CODE REDEMPTION CENTER',
  redeemSub: 'Redeem official STRIKEPOINT reward codes directly into your account.',
  redeemCodeLabel: 'Redemption Code',
  paste: 'Paste',
  clear: 'Clear',
  redeemBtn: 'REDEEM CODE',
  redeemBusy: 'VERIFYING CODE...',
  redeemGuide: 'REDEMPTION GUIDELINES',
  claimHistory: 'CLAIM HISTORY',
  noRedeems: 'No codes redeemed on this account yet.',
  rewardReceived: 'REWARD GRANTED',
  done: 'DONE',
  audio: 'AUDIO',
  graphics: 'Graphics Quality',
  smooth: 'SMOOTH',
  standard: 'STANDARD',
  ultra: 'ULTRA',
  max: 'MAX',
  refreshRate: 'Frame Rate Target',
  normal60: 'NORMAL (60 FPS)',
  high120: 'HIGH (120 HZ)',
  shadows: 'Shadows',
  autoBoost: 'Auto Scale',
  lookSensitivity: 'Look Sensitivity',
  adsSensitivity: 'Scope Sensitivity (ADS)',
  sfxVolume: 'SFX Volume',
  crosshairColor: 'Crosshair Color',
  autoSprint: 'AUTO-SPRINT',
  leftFire: 'LEFT FIRE',
  autoLoot: 'AUTO LOOT',
  aimAssist: 'AIM ASSIST',
  showFps: 'FPS',
  adminPanel: 'ADMIN CONSOLE',
  signOut: 'SIGN OUT',
  matchPaused: 'MATCH PAUSED',
  resume: 'RESUME',
  exitLobby: 'EXIT TO LOBBY',
  outOfZone: 'OUTSIDE SAFE ZONE',
  dropNow: 'DEPLOY NOW',
  openParachute: 'OPEN CHUTE',
  pickDrop: 'SELECT DROP',
  freefall: 'FREEFALL',
  parachute: 'GLIDING',
  alive: 'ALIVE',
  kills: 'KILLS',
  backpack: 'PACK & ATTACHMENTS',
  tacticalMap: 'TACTICAL MAP',
  tapWaypoint: 'Tap anywhere to place a waypoint',
  clearPin: 'Clear Pin',
  buyShopTitle: 'ARMORY BUY — ROUND',
  readyFight: 'READY',
  victory: 'VICTORY!',
  eliminated: 'ELIMINATED',
  playAgain: 'PLAY AGAIN',
  returnLobby: 'LOBBY',
  headshot: 'HEADSHOTS',
  reload: 'RELOADING...',
  hudEditorTitle: 'CUSTOM HUD',
  hudSize: 'Size',
  hudOpacity: 'Opacity',
  hudRequired: 'FIXED',
  hudPreset: 'PRESET:',
  hudPreset2: '2-FINGER',
  hudPreset3: '3-FINGER',
  hudPreset4: '4-FINGER',
  hudDragHint: 'Drag controls to customize layout',
  collapse: 'HIDE',
  expand: 'OPEN',
  petTitle: 'COMPANION',
  loadoutTitle: 'PRE-MATCH LOADOUT',
  guildTitle: 'CLAN & SQUAD',
  leaderboardTitle: 'LEADERBOARD',
  mailTitle: 'INBOX',
  claimAll: 'CLAIM ALL',
  claim: 'CLAIM',
  claimed: 'CLAIMED',
};

const ID: Translations = {
  close: 'Tutup',
  cancel: 'Batal',
  save: 'Simpan',
  reset: 'Reset',
  back: 'Kembali',
  on: 'ON',
  off: 'OFF',
  active: 'AKTIF',
  language: 'Bahasa',
  languageLabel: 'INDONESIA',
  settings: 'PENGATURAN',
  customHud: 'CUSTOM HUD',
  customHudSub: 'POSISI & UKURAN TOMBOL',
  loadingSub: 'BATTLE ROYALE TAKTIS 3D',
  loadingAssets: 'Memuat arena tempur & aset 3D...',
  choiceTagline: 'Geser untuk memutar operator. Pilih metode masuk untuk bertempur.',
  signIn: 'MASUK',
  guest: 'TAMU',
  quickLocal: 'Mulai cepat dengan profil lokal',
  accountHeader: 'ID STRIKEPOINT',
  loginTab: 'MASUK',
  registerTab: 'DAFTAR',
  processing: 'MEMPROSES...',
  createAccount: 'BUAT AKUN',
  guestTitle: 'OPERATOR',
  guestSub: 'Masukkan nickname untuk langsung masuk ke arena STRIKEPOINT.',
  guestPlaceholder: 'Masukkan nama (3–16 karakter)...',
  continueLobby: 'MASUK LOBI',
  shop: 'TOKO',
  luckRoyale: 'LUCK ROYALE',
  royaleShort: 'ROYALE',
  events: 'EVENT',
  missions: 'MISI',
  guild: 'GUILD',
  redeem: 'REDEEM',
  ranked: 'RANKED',
  vault: 'VAULT',
  character: 'OPERATOR',
  pet: 'PET',
  armory: 'SENJATA',
  skill: 'SKILL',
  loadout: 'LOADOUT',
  deploy: 'MULAI',
  chatPlaceholder: 'Chat global: ketuk untuk membuka',
  globalChat: 'CHAT GLOBAL',
  friendsTeam: 'TEMAN & TIM',
  team: 'Tim',
  listTab: 'Daftar',
  addTab: 'Tambah',
  historyTab: 'Riwayat',
  searchNick: 'Cari nickname...',
  playerIdPlaceholder: 'ID Pemain...',
  noRequests: 'Tidak ada permintaan teman.',
  noHistory: 'Belum ada riwayat undangan.',
  dragHintLobby: 'Geser untuk putar operator · Ketuk karakter untuk Emote',
  profile: 'PROFIL',
  overview: 'RINGKASAN',
  statistics: 'STATISTIK',
  matchHistory: 'RIWAYAT MATCH',
  changeAvatar: 'Ubah Foto Profil',
  shareProfile: 'BAGIKAN PROFIL',
  totalKills: 'TOTAL KILL',
  winRate: 'WIN RATE',
  kdRatio: 'RASIO K/D',
  totalMatches: 'MATCH',
  noMatches: 'Belum ada pertandingan selesai. Tekan MULAI untuk bertempur.',
  vaultTitle: 'VAULT & PERLENGKAPAN',
  vaultRotateHint: 'Geser operator 3D untuk melihat perlengkapan dari semua sisi',
  resetOutfit: 'RESET GAYA',
  saveReturn: 'SIMPAN & KEMBALI',
  tabOutfit: 'BAJU',
  tabHeadgear: 'KEPALA',
  tabMask: 'MASKER',
  tabBackpack: 'TAS',
  tabNeck: 'LEHER',
  tabColors: 'WARNA',
  tabBundles: 'SETELAN',
  none: 'Polos',
  equipped: 'DIPAKAI',
  select: 'PAKAI',
  armoryTitle: 'ARMORY 3D',
  armoryRotateHint: 'Geser senjata 3D untuk memutar 360°',
  damage: 'Damage',
  fireRate: 'Laju Tembak',
  range: 'Jarak',
  accuracy: 'Akurasi',
  mobility: 'Mobilitas',
  unequip: 'LEPAS',
  equipWeapon: 'PAKAI SENJATA',
  buy: 'BELI',
  redeemTitle: 'PUSAT PENUKARAN KODE',
  redeemSub: 'Tukarkan kode hadiah resmi STRIKEPOINT langsung ke akunmu.',
  redeemCodeLabel: 'Kode Hadiah',
  paste: 'Tempel',
  clear: 'Hapus',
  redeemBtn: 'TUKARKAN KODE',
  redeemBusy: 'MEMVERIFIKASI KODE...',
  redeemGuide: 'PANDUAN PENUKARAN',
  claimHistory: 'RIWAYAT KLAIM',
  noRedeems: 'Belum ada kode yang ditukarkan pada akun ini.',
  rewardReceived: 'HADIAH DITERIMA',
  done: 'SELESAI',
  audio: 'SUARA',
  graphics: 'Kualitas Grafis',
  smooth: 'SMOOTH',
  standard: 'STANDAR',
  ultra: 'ULTRA',
  max: 'MAX',
  refreshRate: 'Target Frame Rate',
  normal60: 'NORMAL (60 FPS)',
  high120: 'HIGH (120 HZ)',
  shadows: 'Bayangan',
  autoBoost: 'Auto Skala',
  lookSensitivity: 'Sensitivitas Kamera',
  adsSensitivity: 'Sensitivitas Scope (ADS)',
  sfxVolume: 'Volume SFX',
  crosshairColor: 'Warna Crosshair',
  autoSprint: 'AUTO-SPRINT',
  leftFire: 'TEMBAK KIRI',
  autoLoot: 'AUTO LOOT',
  aimAssist: 'AIM ASSIST',
  showFps: 'FPS',
  adminPanel: 'PANEL ADMIN',
  signOut: 'KELUAR AKUN',
  matchPaused: 'PERTANDINGAN DIJEDA',
  resume: 'LANJUTKAN',
  exitLobby: 'KELUAR KE LOBI',
  outOfZone: 'DI LUAR ZONA AMAN',
  dropNow: 'TERJUN SEKARANG',
  openParachute: 'BUKA PARASUT',
  pickDrop: 'PILIH DROP',
  freefall: 'TERJUN',
  parachute: 'PARASUT',
  alive: 'SISA',
  kills: 'KILL',
  backpack: 'TAS & ATTACHMENT',
  tacticalMap: 'PETA TAKTIS',
  tapWaypoint: 'Ketuk peta untuk memasang waypoint',
  clearPin: 'Hapus Pin',
  buyShopTitle: 'TOKO RONDE',
  readyFight: 'SIAP TEMPUR',
  victory: 'MENANG!',
  eliminated: 'TERELIMINASI',
  playAgain: 'MAIN LAGI',
  returnLobby: 'LOBI',
  headshot: 'HEADSHOT',
  reload: 'RELOAD...',
  hudEditorTitle: 'CUSTOM HUD',
  hudSize: 'Ukuran',
  hudOpacity: 'Transparansi',
  hudRequired: 'WAJIB',
  hudPreset: 'PRESET:',
  hudPreset2: '2 JARI',
  hudPreset3: '3 JARI',
  hudPreset4: '4 JARI',
  hudDragHint: 'Geser tombol langsung ke posisi nyamanmu',
  collapse: 'RINGKAS',
  expand: 'BUKA',
  petTitle: 'COMPANION',
  loadoutTitle: 'LOADOUT PRA-PERTANDINGAN',
  guildTitle: 'GUILD & SKUAD',
  leaderboardTitle: 'PERINGKAT',
  mailTitle: 'KOTAK PESAN',
  claimAll: 'KLAIM SEMUA',
  claim: 'KLAIM',
  claimed: 'DIKLAIM',
};

export function getT(lang: LanguageId = 'en'): Translations {
  return lang === 'id' ? ID : EN;
}
