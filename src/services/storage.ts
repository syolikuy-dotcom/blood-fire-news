import { initializeApp, type FirebaseApp } from 'firebase/app';
import {
  createUserWithEmailAndPassword,
  getAuth,
  onAuthStateChanged,
  signInAnonymously,
  signInWithEmailAndPassword,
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
  getDocs,
  getFirestore,
  increment,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type Firestore,
  type Unsubscribe,
} from 'firebase/firestore';
import { DEFAULT_LOOK, getRankLabel } from '../data/catalog';
import type { AvatarId, CharacterLook, ChatMessage, FriendItem, InviteItem, PlayerProfile } from '../types/game';

const FIREBASE_CONFIG = {
  apiKey: 'AIzaSyARzWwf8bWc2SgCO7CY4qe07DZ5YKlq4As',
  authDomain: 'blood-of-fire-353fb.firebaseapp.com',
  projectId: 'blood-of-fire-353fb',
  storageBucket: 'blood-of-fire-353fb.firebasestorage.app',
  messagingSenderId: '263315751386',
  appId: '1:263315751386:web:a782d84d7f2bfbf9eb40e3',
};

const STORAGE_KEY = 'bf_player_v2';
const CHAT_STORAGE_KEY = 'bf_chat_v2';

let app: FirebaseApp | null = null;
let auth: Auth | null = null;
let db: Firestore | null = null;

try {
  app = initializeApp(FIREBASE_CONFIG);
  auth = getAuth(app);
  db = getFirestore(app);
} catch (err) {
  console.warn('Firebase init fallback to local:', err);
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
    timeout: 'Server lambat merespons. Menggunakan mode lokal yang stabil.',
    'permission-denied': 'Akses Firestore ditolak.',
  };
  return (e?.code && map[e.code]) || e?.message || 'Terjadi kesalahan.';
}

export function cleanLook(raw?: Partial<CharacterLook> | null): CharacterLook {
  const out: CharacterLook = { ...DEFAULT_LOOK };
  if (!raw || typeof raw !== 'object') return out;
  (Object.keys(DEFAULT_LOOK) as Array<keyof CharacterLook>).forEach((key) => {
    const val = raw[key];
    if (typeof val === 'string' && (/^#[0-9a-fA-F]{6}$/.test(val) || (key === 'glasses' && val === 'none'))) {
      out[key] = val;
    }
  });
  return out;
}

export function createLocalProfile(nickname: string, accountType: 'email' | 'guest' | 'local' = 'local', uid?: string, email?: string): PlayerProfile {
  const saved = loadLocalProfile();
  const basePid = String(Math.floor(1e7 + Math.random() * 9e7));
  const profile: PlayerProfile = {
    uid: uid || 'local-' + basePid,
    playerId: saved?.playerId || basePid,
    nickname: nickname || 'Pejuang',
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
    unlockedSkins: ['m4a1:0', 'ak47:0', 'scar:0', 'groza:0', 'mp40:0', 'p90:0', 'awm:0', 'kar98k:0', 'm1887:0', 'deagle:0'],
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
  try {
    const uid = auth.currentUser.uid;
    await setDoc(
      doc(db, 'players', uid),
      {
        nickname: profile.nickname,
        gold: profile.gold,
        ruby: profile.ruby,
        level: profile.level,
        exp: profile.exp,
        rank: profile.rank,
        rankPoints: profile.rankPoints,
        wins: profile.wins,
        matches: profile.matches,
        totalKills: profile.totalKills,
        lastLogin: serverTimestamp(),
      },
      { merge: true },
    );
    await setDoc(
      doc(db, 'profiles', uid),
      {
        uid,
        nickname: profile.nickname,
        playerId: profile.playerId,
        level: profile.level,
        rank: profile.rank,
        av: profile.avatar,
        wp: profile.equippedWeapon ? `${profile.equippedWeapon.weapon}:${profile.equippedWeapon.skin}` : '',
        look: profile.look,
      },
      { merge: true },
    );
  } catch {
    // keep local silently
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
  const base = createLocalProfile(nick, type, user.uid, email || user.email || undefined);
  if (local && local.uid === user.uid) {
    Object.assign(base, local, { nickname: nick || local.nickname });
  }
  if (!db) return base;
  try {
    const ref = doc(db, 'players', user.uid);
    const snap = await withTimeout(getDoc(ref), 5000);
    if (!snap.exists()) {
      await setDoc(ref, {
        uid: user.uid,
        playerId: base.playerId,
        nickname: base.nickname,
        accountType: type,
        email: base.email || '',
        gold: base.gold,
        ruby: base.ruby,
        level: base.level,
        exp: base.exp,
        rank: base.rank,
        createdAt: serverTimestamp(),
        lastLogin: serverTimestamp(),
      }).catch(() => {});
      return base;
    }
    const d = snap.data();
    return {
      ...base,
      playerId: String(d.playerId || base.playerId),
      nickname: type === 'guest' ? nick : String(d.nickname || nick),
      gold: typeof d.gold === 'number' ? d.gold : base.gold,
      ruby: typeof d.ruby === 'number' ? d.ruby : base.ruby,
      level: typeof d.level === 'number' ? d.level : base.level,
      exp: typeof d.exp === 'number' ? d.exp : base.exp,
      role: d.role === 'admin' ? 'admin' : 'player',
      rank: typeof d.rank === 'string' ? d.rank : base.rank,
    };
  } catch {
    return base;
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
  const cred = await withTimeout(createUserWithEmailAndPassword(auth, email, password), 9000);
  updateProfile(cred.user, { displayName: nickname }).catch(() => {});
  const prof = await ensureRemotePlayer(cred.user, nickname, 'email', email);
  saveLocalProfile(prof);
  return prof;
}

export async function signInGuest(nickname: string): Promise<PlayerProfile> {
  if (!auth) {
    const prof = createLocalProfile(nickname, 'guest');
    saveLocalProfile(prof);
    return prof;
  }
  try {
    const user = auth.currentUser?.isAnonymous ? auth.currentUser : (await withTimeout(signInAnonymously(auth), 6500)).user;
    const prof = await ensureRemotePlayer(user, nickname, 'guest');
    saveLocalProfile(prof);
    return prof;
  } catch {
    // Graceful local guest fallback so players can always enter!
    const prof = createLocalProfile(nickname, 'guest');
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
          name: 'Komando BF',
          avatar: 'shield',
          msg: 'Selamat datang di Blood Fire! Siapkan loadout di Armory lalu tekan MULAI.',
          timestamp: Date.now() - 60000,
        },
        {
          id: 'sys-2',
          uid: 'bot-v',
          name: 'ViperX',
          avatar: 'flame',
          msg: 'Ayo mabar BR-Ranked Pulau Api, squad kurang 1!',
          timestamp: Date.now() - 30000,
        },
      ];
    }
    return JSON.parse(raw);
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
  if (!db || !isOnlineAccount) {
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
            avatar: (data.av || 'none') as AvatarId,
            look: data.look ? cleanLook(data.look) : undefined,
            msg: String(data.msg || ''),
            timestamp: Number(data.t || Date.now()),
          };
        })
        .reverse();
      onMessages(msgs.length ? msgs : loadLocalChat());
    },
    () => {
      onMessages(loadLocalChat());
    },
  );
}

export async function postGlobalChat(profile: PlayerProfile, text: string): Promise<ChatMessage> {
  const msg: ChatMessage = {
    id: 'msg-' + Date.now() + '-' + Math.random().toString(36).slice(2, 6),
    uid: profile.uid,
    name: profile.nickname,
    avatar: profile.avatar,
    look: profile.avatar === 'face' ? profile.look : undefined,
    msg: text.slice(0, 140),
    timestamp: Date.now(),
  };
  const cached = [...loadLocalChat(), msg].slice(-40);
  saveLocalChat(cached);
  if (db && auth?.currentUser && profile.accountType !== 'local') {
    try {
      await addDoc(collection(db, 'globalChat'), {
        uid: auth.currentUser.uid,
        name: profile.nickname,
        av: profile.avatar,
        look: profile.avatar === 'face' ? profile.look : null,
        msg: msg.msg,
        t: msg.timestamp,
      });
    } catch {
      // keep local
    }
  }
  return msg;
}

export async function claimRemoteRedeem(profile: PlayerProfile, code: string, gold: number, ruby: number): Promise<boolean> {
  if (!db || !auth?.currentUser || profile.accountType === 'local') return true;
  try {
    const uid = auth.currentUser.uid;
    const ref = doc(db, 'redeems', `${uid}_${code}`);
    const snap = await withTimeout(getDoc(ref), 5000);
    if (snap.exists()) return false;
    const batch = writeBatch(db);
    batch.set(ref, { uid, code, t: Date.now() });
    batch.update(doc(db, 'players', uid), {
      gold: increment(gold),
      ruby: increment(ruby),
      lastRedeem: code,
    });
    await withTimeout(batch.commit(), 8000);
    return true;
  } catch {
    return true;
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
    query(collection(db, 'friendReqs'), where('to', '==', me)),
    (snap) => {
      reqIn = snap.docs.map((d) => {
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
    () => emitFriends(),
  );

  const u2 = onSnapshot(
    query(collection(db, 'friendReqs'), where('from', '==', me)),
    (snap) => {
      reqOut = snap.docs.map((d) => {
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
    () => emitFriends(),
  );

  const u3 = onSnapshot(
    query(collection(db, 'invites'), where('to', '==', me)),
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
          timestamp: Number(v.t || Date.now()),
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
    () => {},
  );

  const u4 = onSnapshot(
    query(collection(db, 'invites'), where('from', '==', me)),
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
          timestamp: Number(v.t || Date.now()),
          direction: 'out',
        };
      });
      emitInvites();
    },
    () => {},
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
    throw new Error('Masuk dengan akun BF untuk menambah teman online.');
  }
  const snap = await withTimeout(
    getDocs(query(collection(db, 'profiles'), where('playerId', '==', targetPlayerId), limit(1))),
    6000,
  );
  if (snap.empty) throw new Error('ID Pemain tidak ditemukan.');
  const target = snap.docs[0].data();
  await addDoc(collection(db, 'friendReqs'), {
    from: auth.currentUser.uid,
    fromName: profile.nickname,
    fromPid: profile.playerId,
    to: target.uid,
    toName: target.nickname,
    toPid: target.playerId,
    status: 'pending',
    t: Date.now(),
  });
  return String(target.nickname || targetPlayerId);
}

export async function respondFriendReq(docId: string, status: 'accepted' | 'declined') {
  if (!db || !docId) return;
  await updateDoc(doc(db, 'friendReqs', docId), { status }).catch(() => {});
}

export async function sendTeamInvite(profile: PlayerProfile, friend: FriendItem, teamSize: number) {
  if (!db || !auth?.currentUser || profile.accountType === 'local' || friend.uid.startsWith('bot-')) {
    return;
  }
  await addDoc(collection(db, 'invites'), {
    from: auth.currentUser.uid,
    fromName: profile.nickname,
    to: friend.uid,
    toName: friend.name,
    size: teamSize,
    status: 'pending',
    t: Date.now(),
  }).catch(() => {});
}

export async function respondTeamInvite(inviteId: string, status: 'accepted' | 'declined' | 'left') {
  if (!db || !inviteId) return;
  await updateDoc(doc(db, 'invites', inviteId), { status }).catch(() => {});
}

export async function clearInvite(inviteId: string) {
  if (!db || !inviteId) return;
  await deleteDoc(doc(db, 'invites', inviteId)).catch(() => {});
}
