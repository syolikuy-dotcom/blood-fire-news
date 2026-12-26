import { initializeApp, type FirebaseApp } from 'firebase/app';
import {
  browserLocalPersistence,
  createUserWithEmailAndPassword,
  getAuth,
  GoogleAuthProvider,
  onAuthStateChanged,
  setPersistence,
  signInAnonymously,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  type Auth,
  type User,
} from 'firebase/auth';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  getFirestore,
  increment,
  limit,
  onSnapshot,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
  type Firestore,
  type Unsubscribe,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import { DEFAULT_LOOK, getRankLabel } from '../data/catalog';
import type { AvatarId, CharacterLook, ChatMessage, FriendItem, InviteItem, PlayerProfile } from '../types/game';

const STORAGE_KEY = 'bf_player_v2';
const CHAT_STORAGE_KEY = 'bf_chat_v2';
const ADMIN_EMAILS = new Set(['saominaja@gmail.com']);

export function isVerifiedAdminUser(user?: User | null): boolean {
  if (!user || !user.email) return false;
  return Boolean(user.emailVerified && ADMIN_EMAILS.has(user.email.trim().toLowerCase()));
}

export function isVerifiedAdminSession(): boolean {
  return isVerifiedAdminUser(auth?.currentUser);
}

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

let app: FirebaseApp | null = null;
let auth: Auth | null = null;
let db: Firestore | null = null;

try {
  app = initializeApp(firebaseConfig);
  auth = getAuth(app);
  // Persist session in localStorage/IndexedDB so users never have to re-login or recreate guest accounts
  setPersistence(auth, browserLocalPersistence).catch(() => {});
  db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
} catch (err) {
  console.warn('Firebase init fallback to local:', err);
}

export function getFirebaseInstances(): { app: FirebaseApp | null; auth: Auth | null; db: Firestore | null } {
  return { app, auth, db };
}

export interface RedeemCodeDoc {
  code: string;
  gold: number;
  ruby: number;
  maxUses: number;
  usedCount: number;
  active: boolean;
  expiresAtMs: number;
  createdBy: string;
  createdAtMs: number;
}

export function handleFirestoreError(error: unknown, operationType: OperationType, path: string | null): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth?.currentUser?.uid,
      email: auth?.currentUser?.email,
      emailVerified: auth?.currentUser?.emailVerified,
      isAnonymous: auth?.currentUser?.isAnonymous,
      tenantId: auth?.currentUser?.tenantId,
      providerInfo:
        auth?.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

function logFirestoreWarning(error: unknown, operationType: OperationType, path: string | null) {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth?.currentUser?.uid,
      email: auth?.currentUser?.email,
      emailVerified: auth?.currentUser?.emailVerified,
      isAnonymous: auth?.currentUser?.isAnonymous,
      tenantId: auth?.currentUser?.tenantId,
    },
    operationType,
    path,
  };
  console.warn('Firestore Warning: ', JSON.stringify(errInfo));
}

async function testConnection() {
  if (!db) return;
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}
void testConnection();

function toMillis(val: unknown): number {
  if (val && typeof val === 'object' && 'toMillis' in val && typeof (val as Timestamp).toMillis === 'function') {
    return (val as Timestamp).toMillis();
  }
  return typeof val === 'number' && Number.isFinite(val) ? val : Date.now();
}

function sanitizeNick(raw: string): string {
  const cleaned = raw.trim().slice(0, 24);
  return cleaned.length >= 2 ? cleaned : 'Pejuang';
}

function sanitizePid(raw?: string): string {
  const digits = String(raw || '').replace(/[^0-9]/g, '').slice(0, 16);
  return digits.length >= 6 ? digits : String(Math.floor(1e7 + Math.random() * 9e7));
}

function sanitizeCode(raw: string): string {
  return raw.trim().replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64);
}

function clampInt(val: number, min: number, max: number): number {
  if (!Number.isFinite(val)) return min;
  return Math.max(min, Math.min(max, Math.round(val)));
}

export function withTimeout<T>(promise: Promise<T>, ms = 6500): Promise<T> {
  return Promise.race([
    promise,
    new Promise<T>((_, reject) => setTimeout(() => reject({ code: 'timeout', message: 'Server timeout' }), ms)),
  ]);
}

export function friendlyError(err: unknown): string {
  const e = err as { code?: string; message?: string };
  const map: Record<string, string> = {
    'auth/invalid-email': 'Format email tidak valid.',
    'auth/invalid-credential': 'Email atau password salah.',
    'auth/user-not-found': 'Akun tidak ditemukan.',
    'auth/wrong-password': 'Password salah.',
    'auth/email-already-in-use': 'Akun sudah terdaftar. Silakan login di tab LOGIN.',
    'auth/weak-password': 'Password minimal 6 karakter.',
    'auth/too-many-requests': 'Terlalu banyak percobaan. Coba lagi nanti.',
    'auth/network-request-failed': 'Koneksi internet bermasalah.',
    'auth/popup-closed-by-user': 'Login Google dibatalkan.',
    'auth/popup-blocked': 'Popup login diblokir browser. Izinkan popup lalu coba lagi.',
    'auth/unauthorized-domain': 'Domain ini belum diizinkan di Firebase Console.',
    timeout: 'Server lambat merespons. Menggunakan mode lokal yang stabil.',
    'permission-denied': 'Akses Firestore ditolak.',
  };
  return (e?.code && map[e.code]) || e?.message || 'Terjadi kesalahan.';
}

export function cleanLook(raw?: Partial<CharacterLook> | null): CharacterLook {
  const out: CharacterLook = { ...DEFAULT_LOOK };
  if (!raw || typeof raw !== 'object') return out;
  const colorKeys: Array<'hair' | 'glasses' | 'scarf' | 'jacket' | 'pants' | 'boots'> = [
    'hair',
    'glasses',
    'scarf',
    'jacket',
    'pants',
    'boots',
  ];
  colorKeys.forEach((key) => {
    const val = raw[key];
    if (typeof val === 'string' && (/^#[0-9a-fA-F]{6}$/.test(val) || (key === 'glasses' && val === 'none'))) {
      out[key] = val;
    }
  });
  const outfitAllowed = ['tactical', 'hoodie', 'trench', 'exo', 'samurai'] as const;
  if (typeof raw.outfitStyle === 'string' && (outfitAllowed as readonly string[]).includes(raw.outfitStyle)) {
    out.outfitStyle = raw.outfitStyle;
  }
  const headAllowed = ['hair', 'helmet', 'cap', 'beret', 'hood', 'crown'] as const;
  if (typeof raw.headgear === 'string' && (headAllowed as readonly string[]).includes(raw.headgear)) {
    out.headgear = raw.headgear;
  }
  const maskAllowed = ['half', 'cyber', 'gasmask', 'none'] as const;
  if (typeof raw.mask === 'string' && (maskAllowed as readonly string[]).includes(raw.mask)) {
    out.mask = raw.mask;
  }
  const backAllowed = ['pack', 'wings', 'katana', 'shield', 'none'] as const;
  if (typeof raw.backpack === 'string' && (backAllowed as readonly string[]).includes(raw.backpack)) {
    out.backpack = raw.backpack;
  }
  const scarfAllowed = ['scarf', 'cape', 'collar'] as const;
  if (typeof raw.scarfStyle === 'string' && (scarfAllowed as readonly string[]).includes(raw.scarfStyle)) {
    out.scarfStyle = raw.scarfStyle;
  }
  const bodyAllowed = ['male', 'female'] as const;
  if (typeof raw.bodyType === 'string' && (bodyAllowed as readonly string[]).includes(raw.bodyType)) {
    out.bodyType = raw.bodyType;
  }
  const hairStyleAllowed = ['spiky', 'ponytail', 'twintails', 'bob'] as const;
  if (typeof raw.hairStyle === 'string' && (hairStyleAllowed as readonly string[]).includes(raw.hairStyle)) {
    out.hairStyle = raw.hairStyle;
  }
  return out;
}

function cleanAvatar(av?: unknown): AvatarId {
  const allowed: AvatarId[] = ['none', 'face', 'flame', 'shield', 'gem', 'trophy', 'person', 'wheel'];
  return typeof av === 'string' && allowed.includes(av as AvatarId) ? (av as AvatarId) : 'face';
}

export function createLocalProfile(nickname: string, accountType: 'email' | 'guest' | 'local' = 'local', uid?: string, email?: string): PlayerProfile {
  const saved = loadLocalProfile();
  const canReusePid = Boolean(saved && (!uid || saved.uid === uid) && saved.accountType === accountType);
  const basePid = canReusePid ? sanitizePid(saved?.playerId) : sanitizePid();
  const profile: PlayerProfile = {
    uid: uid || 'local-' + basePid,
    playerId: basePid,
    nickname: sanitizeNick(nickname),
    email,
    accountType,
    role: 'player',
    gold: 1500,
    ruby: 60,
    level: 1,
    exp: 0,
    rankPoints: 0,
    rank: 'BRONZE I',
    likes: 0,
    wins: 0,
    matches: 0,
    totalKills: 0,
    totalDamage: 0,
    avatar: 'face',
    look: { ...DEFAULT_LOOK },
    operatorSkill: 'kira',
    equippedWeapon: { weapon: 'm4a1', skin: 0 },
    unlockedSkins: ['m4a1:0', 'ak47:0', 'scar:0', 'famas:0', 'groza:0', 'mp40:0', 'p90:0', 'awm:0', 'kar98k:0', 'm1887:0', 'm1014:0', 'deagle:0'],
    ownedItems: [],
    claimedMissions: [],
    redeemedCodes: [],
    matchHistory: [],
    missionProgress: {
      loginDone: true,
      matchesPlayed: 0,
      killsToday: 0,
      winsToday: 0,
    },
  };
  return profile;
}

export function loadLocalProfile(): PlayerProfile | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<PlayerProfile>;
    if (!parsed.nickname) return null;
    const base = createLocalProfile(parsed.nickname, parsed.accountType || 'local', parsed.uid, parsed.email);
    const merged: PlayerProfile = {
      ...base,
      ...parsed,
      look: cleanLook(parsed.look),
      missionProgress: { ...base.missionProgress, ...(parsed.missionProgress || {}), loginDone: true },
      unlockedSkins: Array.isArray(parsed.unlockedSkins) ? Array.from(new Set([...base.unlockedSkins, ...parsed.unlockedSkins])) : base.unlockedSkins,
      claimedMissions: Array.isArray(parsed.claimedMissions) ? parsed.claimedMissions : [],
      redeemedCodes: Array.isArray(parsed.redeemedCodes) ? parsed.redeemedCodes : [],
      ownedItems: Array.isArray(parsed.ownedItems) ? parsed.ownedItems : [],
      matchHistory: Array.isArray(parsed.matchHistory) ? parsed.matchHistory.slice(0, 30) : [],
    };
    merged.rank = getRankLabel(merged.rankPoints || 0);
    return merged;
  } catch {
    return null;
  }
}

export function saveLocalProfile(profile: PlayerProfile) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(profile));
  } catch {
    // ignore quota errors
  }
}

export async function syncRemoteProfile(profile: PlayerProfile) {
  if (!db || !auth?.currentUser || profile.accountType === 'local') return;
  const uid = auth.currentUser.uid;
  const playerPath = `players/${uid}`;
  const profilePath = `profiles/${uid}`;
  const cleanName = sanitizeNick(profile.nickname);
  const cleanRank = String(profile.rank || 'BRONZE I').slice(0, 32);
  const cleanWp = profile.equippedWeapon ? `${profile.equippedWeapon.weapon}:${profile.equippedWeapon.skin}`.slice(0, 24) : '';
  const look = cleanLook(profile.look);

  try {
    await updateDoc(doc(db, 'players', uid), {
      nickname: cleanName,
      gold: clampInt(profile.gold, 0, 2000000),
      ruby: clampInt(profile.ruby, 0, 200000),
      level: clampInt(profile.level, 1, 200),
      exp: clampInt(profile.exp, 0, 100000),
      rank: cleanRank,
      rankPoints: clampInt(profile.rankPoints, 0, 50000),
      wins: clampInt(profile.wins, 0, 100000),
      matches: clampInt(profile.matches, 0, 200000),
      totalKills: clampInt(profile.totalKills, 0, 500000),
      lastLogin: serverTimestamp(),
    });
  } catch (err) {
    logFirestoreWarning(err, OperationType.UPDATE, playerPath);
  }

  try {
    await setDoc(
      doc(db, 'profiles', uid),
      {
        uid,
        playerId: sanitizePid(profile.playerId),
        nickname: cleanName,
        level: clampInt(profile.level, 1, 200),
        rank: cleanRank,
        av: cleanAvatar(profile.avatar),
        wp: cleanWp,
        look,
        updatedAt: serverTimestamp(),
      },
      { merge: true },
    );
  } catch (err) {
    logFirestoreWarning(err, OperationType.WRITE, profilePath);
  }
}

export function watchAuth(cb: (user: User | null) => void): () => void {
  if (!auth) {
    cb(null);
    return () => {};
  }
  return onAuthStateChanged(auth, cb);
}

export async function ensureRemotePlayer(user: User, nick: string, type: 'email' | 'guest', email?: string): Promise<PlayerProfile> {
  const local = loadLocalProfile();
  const safeNick = sanitizeNick(nick);
  const base = createLocalProfile(safeNick, type, user.uid, email || user.email || undefined);
  if (local && local.uid === user.uid) {
    Object.assign(base, local, { nickname: safeNick });
  }
  const derivedRole: 'player' | 'admin' = isVerifiedAdminUser(user) ? 'admin' : 'player';
  base.role = derivedRole;
  if (!db) return base;
  const playerPath = `players/${user.uid}`;
  const profilePath = `profiles/${user.uid}`;
  try {
    const ref = doc(db, 'players', user.uid);
    const snap = await withTimeout(getDoc(ref), 5000);
    if (!snap.exists()) {
      const pid = sanitizePid(base.playerId);
      const emailStr = String(base.email || '').slice(0, 120);
      await setDoc(ref, {
        uid: user.uid,
        playerId: pid,
        nickname: safeNick,
        accountType: type,
        email: emailStr,
        role: 'player',
        gold: clampInt(base.gold, 0, 5000),
        ruby: clampInt(base.ruby, 0, 250),
        level: 1,
        exp: 0,
        rank: 'BRONZE I',
        rankPoints: 0,
        wins: 0,
        matches: 0,
        totalKills: 0,
        createdAt: serverTimestamp(),
        lastLogin: serverTimestamp(),
      });
      await setDoc(doc(db, 'profiles', user.uid), {
        uid: user.uid,
        playerId: pid,
        nickname: safeNick,
        level: 1,
        rank: 'BRONZE I',
        av: cleanAvatar(base.avatar),
        wp: base.equippedWeapon ? `${base.equippedWeapon.weapon}:${base.equippedWeapon.skin}`.slice(0, 24) : '',
        look: cleanLook(base.look),
        updatedAt: serverTimestamp(),
      });
      return { ...base, role: derivedRole };
    }
    const d = snap.data();
    return {
      ...base,
      playerId: String(d.playerId || base.playerId),
      nickname: type === 'guest' ? safeNick : String(d.nickname || safeNick),
      gold: typeof d.gold === 'number' ? d.gold : base.gold,
      ruby: typeof d.ruby === 'number' ? d.ruby : base.ruby,
      level: typeof d.level === 'number' ? d.level : base.level,
      exp: typeof d.exp === 'number' ? d.exp : base.exp,
      role: d.role === 'admin' || derivedRole === 'admin' ? 'admin' : 'player',
      rank: typeof d.rank === 'string' ? d.rank : base.rank,
      rankPoints: typeof d.rankPoints === 'number' ? d.rankPoints : base.rankPoints,
      wins: typeof d.wins === 'number' ? d.wins : base.wins,
      matches: typeof d.matches === 'number' ? d.matches : base.matches,
      totalKills: typeof d.totalKills === 'number' ? d.totalKills : base.totalKills,
    };
  } catch (err) {
    logFirestoreWarning(err, OperationType.GET, `${playerPath} | ${profilePath}`);
    return { ...base, role: derivedRole };
  }
}

export async function signInEmail(email: string, password: string): Promise<PlayerProfile> {
  if (!auth) throw { code: 'auth/network-request-failed', message: 'Layanan login tidak tersedia.' };
  const cred = await withTimeout(signInWithEmailAndPassword(auth, email, password), 9000);
  const nick = cred.user.displayName || email.split('@')[0];
  const prof = await ensureRemotePlayer(cred.user, nick, 'email', email);
  saveLocalProfile(prof);
  return prof;
}

export async function registerEmail(nickname: string, email: string, password: string): Promise<PlayerProfile> {
  if (!auth) throw { code: 'auth/network-request-failed', message: 'Layanan daftar tidak tersedia.' };
  const safeNick = sanitizeNick(nickname);
  const cred = await withTimeout(createUserWithEmailAndPassword(auth, email, password), 9000);
  updateProfile(cred.user, { displayName: safeNick }).catch(() => {});
  const prof = await ensureRemotePlayer(cred.user, safeNick, 'email', email);
  saveLocalProfile(prof);
  return prof;
}

export async function signInWithGoogle(): Promise<PlayerProfile> {
  if (!auth) throw { code: 'auth/network-request-failed', message: 'Layanan login Google tidak tersedia.' };
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  const cred = await signInWithPopup(auth, provider);
  const nick = sanitizeNick(cred.user.displayName || (cred.user.email || 'Pejuang').split('@')[0]);
  const prof = await ensureRemotePlayer(cred.user, nick, 'email', cred.user.email || undefined);
  saveLocalProfile(prof);
  return prof;
}

export async function signInGuest(nickname: string): Promise<PlayerProfile> {
  const safeNick = sanitizeNick(nickname);
  if (!auth) {
    const prof = createLocalProfile(safeNick, 'guest');
    saveLocalProfile(prof);
    return prof;
  }
  try {
    const user = auth.currentUser?.isAnonymous ? auth.currentUser : (await withTimeout(signInAnonymously(auth), 6500)).user;
    const prof = await ensureRemotePlayer(user, safeNick, 'guest');
    saveLocalProfile(prof);
    return prof;
  } catch {
    const prof = createLocalProfile(safeNick, 'guest');
    saveLocalProfile(prof);
    return prof;
  }
}

export async function signOutAccount() {
  if (auth) {
    await signOut(auth).catch(() => {});
  }
}

export function loadLocalChat(): ChatMessage[] {
  try {
    const raw = localStorage.getItem(CHAT_STORAGE_KEY);
    if (!raw) {
      return [
        {
          id: 'sys-1',
          uid: 'system',
          name: 'Komando SP',
          avatar: 'shield',
          msg: 'Selamat datang di STRIKEPOINT! Siapkan loadout di Armory lalu tekan MULAI.',
          timestamp: Date.now() - 60000,
        },
        {
          id: 'sys-2',
          uid: 'bot-v',
          name: 'ViperX',
          avatar: 'flame',
          msg: 'Ayo mabar BR-Ranked Solara Island, squad kurang 1!',
          timestamp: Date.now() - 30000,
        },
      ];
    }
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveLocalChat(list: ChatMessage[]) {
  try {
    localStorage.setItem(CHAT_STORAGE_KEY, JSON.stringify(list.slice(-40)));
  } catch {
    // ignore
  }
}

export function subscribeGlobalChat(
  isOnlineAccount: boolean,
  onMessages: (msgs: ChatMessage[]) => void,
): Unsubscribe {
  if (!db || !auth?.currentUser || !isOnlineAccount) {
    onMessages(loadLocalChat());
    return () => {};
  }
  const q = query(collection(db, 'globalChat'), orderBy('t', 'desc'), limit(40));
  return onSnapshot(
    q,
    (snap) => {
      const msgs: ChatMessage[] = snap.docs
        .map((d) => {
          const data = d.data();
          return {
            id: d.id,
            uid: String(data.uid || ''),
            name: String(data.name || 'Pemain'),
            avatar: cleanAvatar(data.av),
            look: data.look ? cleanLook(data.look) : undefined,
            msg: String(data.msg || ''),
            timestamp: toMillis(data.t),
          };
        })
        .reverse();
      onMessages(msgs.length ? msgs : loadLocalChat());
    },
    (error) => {
      logFirestoreWarning(error, OperationType.LIST, 'globalChat');
      onMessages(loadLocalChat());
    },
  );
}

export async function postGlobalChat(profile: PlayerProfile, text: string): Promise<ChatMessage> {
  const safeText = text.trim().slice(0, 140);
  const safeName = sanitizeNick(profile.nickname);
  const msg: ChatMessage = {
    id: 'msg-' + Date.now() + '-' + Math.random().toString(36).slice(2, 6),
    uid: profile.uid,
    name: safeName,
    avatar: cleanAvatar(profile.avatar),
    look: profile.avatar === 'face' ? cleanLook(profile.look) : undefined,
    msg: safeText,
    timestamp: Date.now(),
  };
  if (!safeText) return msg;
  const cached = [...loadLocalChat(), msg].slice(-40);
  saveLocalChat(cached);
  if (db && auth?.currentUser && profile.accountType !== 'local') {
    try {
      await addDoc(collection(db, 'globalChat'), {
        uid: auth.currentUser.uid,
        name: safeName,
        av: cleanAvatar(profile.avatar),
        look: profile.avatar === 'face' ? cleanLook(profile.look) : null,
        msg: safeText,
        t: serverTimestamp(),
      });
    } catch (err) {
      logFirestoreWarning(err, OperationType.CREATE, 'globalChat');
    }
  }
  return msg;
}

export async function createAdminRedeemCode(input: {
  code: string;
  gold: number;
  ruby: number;
  maxUses: number;
  expiresInDays: number;
}): Promise<RedeemCodeDoc> {
  if (!db || !auth?.currentUser) {
    throw new Error('Masuk dengan akun admin terlebih dahulu.');
  }
  const safeCode = sanitizeCode(input.code).toUpperCase();
  if (safeCode.length < 4 || safeCode.length > 32) {
    throw new Error('Kode redeem harus 4–32 karakter (huruf/angka/_/-).');
  }
  const gold = clampInt(input.gold, 0, 50000);
  const ruby = clampInt(input.ruby, 0, 5000);
  if (gold === 0 && ruby === 0) {
    throw new Error('Minimal salah satu hadiah Gold atau Ruby harus > 0.');
  }
  const maxUses = clampInt(input.maxUses, 1, 100000);
  const expiresDays = clampInt(input.expiresInDays, 1, 365);
  const expiresAtDate = new Date(Date.now() + expiresDays * 86400 * 1000);
  const path = `redeemCodes/${safeCode}`;
  try {
    await setDoc(doc(db, 'redeemCodes', safeCode), {
      code: safeCode,
      gold,
      ruby,
      maxUses,
      usedCount: 0,
      active: true,
      expiresAt: Timestamp.fromDate(expiresAtDate),
      createdBy: auth.currentUser.uid,
      createdAt: serverTimestamp(),
    });
    return {
      code: safeCode,
      gold,
      ruby,
      maxUses,
      usedCount: 0,
      active: true,
      expiresAtMs: expiresAtDate.getTime(),
      createdBy: auth.currentUser.uid,
      createdAtMs: Date.now(),
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function listAdminRedeemCodes(): Promise<RedeemCodeDoc[]> {
  if (!db || !auth?.currentUser) return [];
  try {
    const snap = await withTimeout(getDocs(query(collection(db, 'redeemCodes'), orderBy('createdAt', 'desc'), limit(40))), 6000);
    return snap.docs.map((d) => {
      const v = d.data();
      return {
        code: String(v.code || d.id),
        gold: Number(v.gold || 0),
        ruby: Number(v.ruby || 0),
        maxUses: Number(v.maxUses || 1),
        usedCount: Number(v.usedCount || 0),
        active: Boolean(v.active),
        expiresAtMs: toMillis(v.expiresAt),
        createdBy: String(v.createdBy || ''),
        createdAtMs: toMillis(v.createdAt),
      };
    });
  } catch (err) {
    logFirestoreWarning(err, OperationType.LIST, 'redeemCodes');
    return [];
  }
}

export async function toggleAdminRedeemCode(code: string, active: boolean): Promise<void> {
  if (!db || !auth?.currentUser) return;
  const safeCode = sanitizeCode(code).toUpperCase();
  if (!safeCode) return;
  try {
    await updateDoc(doc(db, 'redeemCodes', safeCode), { active });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `redeemCodes/${safeCode}`);
  }
}

export async function deleteAdminRedeemCode(code: string): Promise<void> {
  if (!db || !auth?.currentUser) return;
  const safeCode = sanitizeCode(code).toUpperCase();
  if (!safeCode) return;
  try {
    await deleteDoc(doc(db, 'redeemCodes', safeCode));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `redeemCodes/${safeCode}`);
  }
}

export async function redeemDynamicOrLegacyCode(
  profile: PlayerProfile,
  rawCode: string,
  legacyReward: [number, number] | null,
): Promise<{ ok: boolean; gold: number; ruby: number; error?: string }> {
  const safeCode = sanitizeCode(rawCode).toUpperCase();
  if (safeCode.length < 4) return { ok: false, gold: 0, ruby: 0, error: 'Kode tidak valid.' };
  if (profile.redeemedCodes.includes(safeCode)) {
    return { ok: false, gold: 0, ruby: 0, error: 'Kode sudah pernah diklaim di akun ini.' };
  }

  // Local offline account fallback supports legacy catalog codes only
  if (!db || !auth?.currentUser || profile.accountType === 'local') {
    if (!legacyReward) return { ok: false, gold: 0, ruby: 0, error: 'Masuk dengan akun Google/Email untuk kode event online.' };
    return { ok: true, gold: legacyReward[0], ruby: legacyReward[1] };
  }

  const uid = auth.currentUser.uid;
  const claimRef = doc(db, 'redeems', `${uid}_${safeCode}`);
  const codeRef = doc(db, 'redeemCodes', safeCode);
  const playerRef = doc(db, 'players', uid);

  // 1. Check dynamic Firestore redeem code created by Admin via atomic transaction
  try {
    const dynamicResult = await withTimeout(
      runTransaction(db, async (tx) => {
        const claimSnap = await tx.get(claimRef);
        if (claimSnap.exists()) {
          return { status: 'already' as const, gold: 0, ruby: 0 };
        }
        const codeSnap = await tx.get(codeRef);
        if (!codeSnap.exists()) {
          return { status: 'notfound' as const, gold: 0, ruby: 0 };
        }
        const cd = codeSnap.data();
        if (!cd.active) return { status: 'inactive' as const, gold: 0, ruby: 0 };
        const expMs = toMillis(cd.expiresAt);
        if (expMs < Date.now()) return { status: 'expired' as const, gold: 0, ruby: 0 };
        const maxUses = Number(cd.maxUses || 0);
        const usedCount = Number(cd.usedCount || 0);
        if (usedCount >= maxUses) return { status: 'quota' as const, gold: 0, ruby: 0 };

        const gold = clampInt(Number(cd.gold || 0), 0, 50000);
        const ruby = clampInt(Number(cd.ruby || 0), 0, 5000);

        tx.set(claimRef, { uid, code: safeCode, t: serverTimestamp() });
        tx.update(codeRef, { usedCount: usedCount + 1 });
        tx.update(playerRef, {
          gold: increment(gold),
          ruby: increment(ruby),
          lastRedeem: safeCode,
        });
        return { status: 'ok' as const, gold, ruby };
      }),
      8000,
    );

    if (dynamicResult.status === 'ok') {
      return { ok: true, gold: dynamicResult.gold, ruby: dynamicResult.ruby };
    }
    if (dynamicResult.status === 'already') {
      return { ok: false, gold: 0, ruby: 0, error: 'Kode sudah pernah diklaim di akun ini.' };
    }
    if (dynamicResult.status === 'inactive') {
      return { ok: false, gold: 0, ruby: 0, error: 'Kode sedang dinonaktifkan.' };
    }
    if (dynamicResult.status === 'expired') {
      return { ok: false, gold: 0, ruby: 0, error: 'Kode sudah kedaluwarsa.' };
    }
    if (dynamicResult.status === 'quota') {
      return { ok: false, gold: 0, ruby: 0, error: 'Kuota klaim kode sudah habis.' };
    }
  } catch (err) {
    logFirestoreWarning(err, OperationType.WRITE, `redeemCodes/${safeCode}`);
    if (!legacyReward) {
      return { ok: false, gold: 0, ruby: 0, error: 'Gagal memverifikasi kode ke server.' };
    }
  }

  // 2. Fall back to legacy static catalog codes with atomic claim ledger
  if (!legacyReward) {
    return { ok: false, gold: 0, ruby: 0, error: 'Kode tidak ditemukan atau sudah kedaluwarsa.' };
  }
  try {
    const snap = await withTimeout(getDoc(claimRef), 5000);
    if (snap.exists()) return { ok: false, gold: 0, ruby: 0, error: 'Kode sudah pernah diklaim di akun ini.' };
    const batch = writeBatch(db);
    batch.set(claimRef, { uid, code: safeCode, t: serverTimestamp() });
    batch.update(playerRef, {
      gold: increment(clampInt(legacyReward[0], 0, 50000)),
      ruby: increment(clampInt(legacyReward[1], 0, 5000)),
      lastRedeem: safeCode,
    });
    await withTimeout(batch.commit(), 8000);
    return { ok: true, gold: legacyReward[0], ruby: legacyReward[1] };
  } catch (err) {
    logFirestoreWarning(err, OperationType.WRITE, `redeems/${uid}_${safeCode}`);
    return { ok: false, gold: 0, ruby: 0, error: 'Gagal mengklaim kode. Coba lagi.' };
  }
}

export function subscribeSocial(
  profile: PlayerProfile,
  onFriends: (friends: FriendItem[]) => void,
  onInvites: (invites: InviteItem[]) => void,
  onIncomingReq: (req: FriendItem) => void,
  onIncomingInvite: (inv: InviteItem) => void,
): Unsubscribe {
  const defaultBots: FriendItem[] = [
    {
      uid: 'bot-viper',
      name: 'ViperX',
      playerId: '40291821',
      status: 'accepted',
      online: true,
      look: { hair: '#b81d2c', jacket: '#522026', scarf: '#f2bd14', pants: '#1a1c20', boots: '#8c1018', glasses: '#c8242c' },
      wp: 'ak47:2',
    },
    {
      uid: 'bot-raven',
      name: 'RavenDark',
      playerId: '77102944',
      status: 'accepted',
      online: true,
      look: { hair: '#e6e8f0', jacket: '#20334f', scarf: '#2b8ed0', pants: '#2a3650', boots: '#16181e', glasses: '#2b8ed0' },
      wp: 'm4a1:3',
    },
    {
      uid: 'bot-garuda',
      name: 'Garuda99',
      playerId: '91044312',
      status: 'accepted',
      online: true,
      look: { hair: '#d8b44c', jacket: '#1f3e2e', scarf: '#f2721a', pants: '#3d422c', boots: '#2c3d2c', glasses: 'none' },
      wp: 'scar:1',
    },
  ];

  if (!db || !auth?.currentUser || profile.accountType === 'local') {
    onFriends(defaultBots);
    onInvites([]);
    return () => {};
  }

  const me = auth.currentUser.uid;
  let reqIn: FriendItem[] = [];
  let reqOut: FriendItem[] = [];
  let invIn: InviteItem[] = [];
  let invOut: InviteItem[] = [];
  const seen = new Set<string>();

  const emitFriends = () => {
    const merged = [...defaultBots, ...reqIn, ...reqOut];
    onFriends(merged);
  };
  const emitInvites = () => {
    onInvites([...invIn, ...invOut].sort((a, b) => b.timestamp - a.timestamp));
  };

  const u1 = onSnapshot(
    query(collection(db, 'friendReqs'), where('to', '==', me), limit(30)),
    (snap) => {
      reqIn = snap.docs
        .filter((d) => d.data().status !== 'declined')
        .map((d) => {
          const v = d.data();
          const item: FriendItem = {
            uid: String(v.from),
            name: String(v.fromName || 'Pemain'),
            playerId: String(v.fromPid || '-'),
            status: v.status === 'accepted' ? 'accepted' : 'pending-in',
            docId: d.id,
            online: true,
          };
          if (v.status === 'pending' && !seen.has(d.id)) {
            seen.add(d.id);
            onIncomingReq(item);
          }
          return item;
        });
      emitFriends();
    },
    (error) => {
      logFirestoreWarning(error, OperationType.LIST, 'friendReqs');
      emitFriends();
    },
  );

  const u2 = onSnapshot(
    query(collection(db, 'friendReqs'), where('from', '==', me), limit(30)),
    (snap) => {
      reqOut = snap.docs
        .filter((d) => d.data().status !== 'declined')
        .map((d) => {
          const v = d.data();
          return {
            uid: String(v.to),
            name: String(v.toName || 'Pemain'),
            playerId: String(v.toPid || '-'),
            status: v.status === 'accepted' ? 'accepted' : 'pending-out',
            docId: d.id,
            online: true,
          };
        });
      emitFriends();
    },
    (error) => {
      logFirestoreWarning(error, OperationType.LIST, 'friendReqs');
      emitFriends();
    },
  );

  const u3 = onSnapshot(
    query(collection(db, 'invites'), where('to', '==', me), limit(20)),
    (snap) => {
      invIn = snap.docs.map((d) => {
        const v = d.data();
        const inv: InviteItem = {
          id: d.id,
          from: String(v.from),
          fromName: String(v.fromName || 'Pemain'),
          to: String(v.to),
          toName: String(v.toName || ''),
          size: Number(v.size || 2),
          status: v.status || 'pending',
          timestamp: toMillis(v.t),
          direction: 'in',
        };
        if (inv.status === 'pending' && Date.now() - inv.timestamp < 120000 && !seen.has(d.id)) {
          seen.add(d.id);
          onIncomingInvite(inv);
        }
        return inv;
      });
      emitInvites();
    },
    (error) => logFirestoreWarning(error, OperationType.LIST, 'invites'),
  );

  const u4 = onSnapshot(
    query(collection(db, 'invites'), where('from', '==', me), limit(20)),
    (snap) => {
      invOut = snap.docs.map((d) => {
        const v = d.data();
        return {
          id: d.id,
          from: String(v.from),
          fromName: String(v.fromName || 'Pemain'),
          to: String(v.to),
          toName: String(v.toName || ''),
          size: Number(v.size || 2),
          status: v.status || 'pending',
          timestamp: toMillis(v.t),
          direction: 'out',
        };
      });
      emitInvites();
    },
    (error) => logFirestoreWarning(error, OperationType.LIST, 'invites'),
  );

  emitFriends();
  return () => {
    u1();
    u2();
    u3();
    u4();
  };
}

export async function sendFriendRequestById(profile: PlayerProfile, targetPlayerId: string): Promise<string> {
  if (!db || !auth?.currentUser || profile.accountType === 'local') {
    throw new Error('Masuk dengan akun SP untuk menambah teman online.');
  }
  const cleanPid = targetPlayerId.replace(/[^0-9]/g, '').slice(0, 16);
  if (cleanPid.length < 6) throw new Error('Format ID Pemain tidak valid.');
  try {
    const snap = await withTimeout(
      getDocs(query(collection(db, 'profiles'), where('playerId', '==', cleanPid), limit(1))),
      6000,
    );
    if (snap.empty) throw new Error('ID Pemain tidak ditemukan.');
    const target = snap.docs[0].data();
    if (String(target.uid) === auth.currentUser.uid) throw new Error('Tidak bisa menambahkan dirimu sendiri.');
    await addDoc(collection(db, 'friendReqs'), {
      from: auth.currentUser.uid,
      fromName: sanitizeNick(profile.nickname),
      fromPid: sanitizePid(profile.playerId),
      to: String(target.uid),
      toName: sanitizeNick(String(target.nickname || 'Pemain')),
      toPid: sanitizePid(String(target.playerId || cleanPid)),
      status: 'pending',
      t: serverTimestamp(),
    });
    return String(target.nickname || cleanPid);
  } catch (err) {
    if (err instanceof Error && (err.message.includes('tidak') || err.message.includes('Tidak'))) throw err;
    handleFirestoreError(err, OperationType.CREATE, 'friendReqs');
  }
}

export async function respondFriendReq(docId: string, status: 'accepted' | 'declined') {
  if (!db || !docId) return;
  try {
    await updateDoc(doc(db, 'friendReqs', docId), { status });
  } catch (err) {
    logFirestoreWarning(err, OperationType.UPDATE, `friendReqs/${docId}`);
  }
}

export async function sendTeamInvite(profile: PlayerProfile, friend: FriendItem, teamSize: number) {
  if (!db || !auth?.currentUser || profile.accountType === 'local' || friend.uid.startsWith('bot-')) {
    return;
  }
  try {
    await addDoc(collection(db, 'invites'), {
      from: auth.currentUser.uid,
      fromName: sanitizeNick(profile.nickname),
      to: friend.uid,
      toName: sanitizeNick(friend.name),
      size: clampInt(teamSize, 2, 5),
      status: 'pending',
      t: serverTimestamp(),
    });
  } catch (err) {
    logFirestoreWarning(err, OperationType.CREATE, 'invites');
  }
}

export async function respondTeamInvite(inviteId: string, status: 'accepted' | 'declined' | 'left') {
  if (!db || !inviteId) return;
  try {
    await updateDoc(doc(db, 'invites', inviteId), { status });
  } catch (err) {
    logFirestoreWarning(err, OperationType.UPDATE, `invites/${inviteId}`);
  }
}

export async function clearInvite(inviteId: string) {
  if (!db || !inviteId) return;
  try {
    await deleteDoc(doc(db, 'invites', inviteId));
  } catch (err) {
    logFirestoreWarning(err, OperationType.DELETE, `invites/${inviteId}`);
  }
}
