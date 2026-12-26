import {
  collection,
  deleteDoc,
  doc,
  getDocs,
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
  type Unsubscribe,
} from 'firebase/firestore';
import type { CharacterLook, GameModeId, PlayerProfile, WeaponId, WeaponSkinId } from '../types/game';
import { cleanLook, getFirebaseInstances, OperationType } from './storage';

export interface RoomSummary {
  roomId: string;
  hostUid: string;
  modeId: GameModeId;
  status: 'waiting' | 'active' | 'finished';
  playerCount: number;
  maxRealPlayers: number;
  players: RemotePlayerState[];
}

export interface RemotePlayerState {
  uid: string;
  name: string;
  team: 'enemy' | 'ally';
  look: CharacterLook;
  weapon: WeaponId;
  skin: WeaponSkinId;
  x: number;
  y: number;
  z: number;
  yaw: number;
  hp: number;
  crouching: boolean;
  prone: boolean;
  alive: boolean;
  kills: number;
  updatedAtMs: number;
}

export interface CombatEventPayload {
  id?: string;
  senderUid: string;
  senderName: string;
  kind: 'fire' | 'hit' | 'kill' | 'gloo';
  targetUid?: string;
  damage?: number;
  isHead?: boolean;
  x: number;
  y: number;
  z: number;
  tx?: number;
  ty?: number;
  tz?: number;
  yaw?: number;
  weapon?: string;
  tMs: number;
}

function toMs(val: unknown): number {
  if (val && typeof val === 'object' && 'toMillis' in val && typeof (val as Timestamp).toMillis === 'function') {
    return (val as Timestamp).toMillis();
  }
  return typeof val === 'number' && Number.isFinite(val) ? val : Date.now();
}

function warnMp(err: unknown, op: OperationType, path: string) {
  console.warn(`Multiplayer [${op}] ${path}:`, err);
}

function sanitizeRoomId(raw: string): string {
  return raw.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 80);
}

function makeRoomId(modeId: GameModeId): string {
  const rand = Math.random().toString(36).slice(2, 8).toUpperCase();
  return sanitizeRoomId(`rm_${modeId.replace(/-/g, '')}_${Date.now().toString(36)}_${rand}`);
}

/**
 * Finds an open waiting room for the requested mode or creates a new one atomically,
 * registers this player's subcollection doc, and places a matching ticket in /matchQueue/{uid}.
 */
export async function joinOrCreateMatchRoom(
  profile: PlayerProfile,
  modeId: GameModeId,
): Promise<{ roomId: string; isHost: boolean } | null> {
  const { auth, db } = getFirebaseInstances();
  if (!db || !auth?.currentUser || profile.accountType === 'local' || modeId === 'training') {
    return null;
  }

  const uid = auth.currentUser.uid;
  const maxRealPlayers = modeId === 'lone-wolf' ? 2 : modeId === 'cs' || modeId === 'cs-ranked' ? 4 : 8;
  const safeName = profile.nickname.trim().slice(0, 24) || 'Player';
  const look = cleanLook(profile.look);
  const wp: WeaponId = profile.equippedWeapon?.weapon || 'm4a1';
  const skin: WeaponSkinId = profile.equippedWeapon?.skin || 0;

  let chosenRoomId = '';
  let isHost = false;

  try {
    const waitingSnap = await getDocs(
      query(
        collection(db, 'matchRooms'),
        where('modeId', '==', modeId),
        where('status', '==', 'waiting'),
        limit(10),
      ),
    );

    const now = Date.now();
    for (const d of waitingSnap.docs) {
      const data = d.data();
      const updatedMs = toMs(data.updatedAt);
      const count = Number(data.playerCount || 0);
      const cap = Number(data.maxRealPlayers || maxRealPlayers);
      // Skip stale rooms (> 45s without update) or full rooms
      if (now - updatedMs > 45000 || count >= cap) continue;
      chosenRoomId = d.id;
      break;
    }

    if (chosenRoomId) {
      const roomRef = doc(db, 'matchRooms', chosenRoomId);
      const joined = await runTransaction(db, async (tx) => {
        const snap = await tx.get(roomRef);
        if (!snap.exists()) return false;
        const data = snap.data();
        if (data.status !== 'waiting') return false;
        const count = Number(data.playerCount || 0);
        const cap = Number(data.maxRealPlayers || maxRealPlayers);
        if (count >= cap) return false;

        tx.update(roomRef, {
          playerCount: count + 1,
          updatedAt: serverTimestamp(),
        });
        tx.set(doc(db, 'matchRooms', chosenRoomId, 'players', uid), {
          uid,
          name: safeName,
          team: 'enemy',
          look,
          weapon: wp,
          skin,
          x: 0,
          y: 0,
          z: 0,
          yaw: 0,
          hp: 200,
          crouching: false,
          prone: false,
          alive: true,
          kills: 0,
          updatedAt: serverTimestamp(),
        });
        return true;
      });

      if (!joined) {
        chosenRoomId = '';
      }
    }

    if (!chosenRoomId) {
      chosenRoomId = makeRoomId(modeId);
      isHost = true;
      const roomRef = doc(db, 'matchRooms', chosenRoomId);
      await setDoc(roomRef, {
        roomId: chosenRoomId,
        hostUid: uid,
        modeId,
        status: 'waiting',
        maxRealPlayers,
        playerCount: 1,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      await setDoc(doc(db, 'matchRooms', chosenRoomId, 'players', uid), {
        uid,
        name: safeName,
        team: 'enemy',
        look,
        weapon: wp,
        skin,
        x: 0,
        y: 0,
        z: 0,
        yaw: 0,
        hp: 200,
        crouching: false,
        prone: false,
        alive: true,
        kills: 0,
        updatedAt: serverTimestamp(),
      });
    }

    await setDoc(doc(db, 'matchQueue', uid), {
      uid,
      nickname: safeName,
      modeId,
      roomId: chosenRoomId,
      status: 'matched',
      updatedAt: serverTimestamp(),
    });

    return { roomId: chosenRoomId, isHost };
  } catch (err) {
    warnMp(err, OperationType.WRITE, 'matchRooms/matchQueue');
    return null;
  }
}

export async function startMatchRoom(roomId: string): Promise<void> {
  const { auth, db } = getFirebaseInstances();
  if (!db || !auth?.currentUser) return;
  try {
    await updateDoc(doc(db, 'matchRooms', sanitizeRoomId(roomId)), {
      status: 'active',
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    warnMp(err, OperationType.UPDATE, `matchRooms/${roomId}`);
  }
}

export async function finishMatchRoom(roomId: string): Promise<void> {
  const { auth, db } = getFirebaseInstances();
  if (!db || !auth?.currentUser) return;
  try {
    await updateDoc(doc(db, 'matchRooms', sanitizeRoomId(roomId)), {
      status: 'finished',
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    warnMp(err, OperationType.UPDATE, `matchRooms/${roomId}`);
  }
}

export async function leaveMatchRoom(roomId: string): Promise<void> {
  const { auth, db } = getFirebaseInstances();
  if (!db || !auth?.currentUser) return;
  const uid = auth.currentUser.uid;
  const rid = sanitizeRoomId(roomId);
  try {
    await deleteDoc(doc(db, 'matchQueue', uid)).catch(() => {});
    if (rid) {
      await deleteDoc(doc(db, 'matchRooms', rid, 'players', uid)).catch(() => {});
    }
  } catch (err) {
    warnMp(err, OperationType.DELETE, `matchRooms/${rid}/players/${uid}`);
  }
}

export function subscribeMatchRoom(
  roomId: string,
  onUpdate: (summary: RoomSummary | null) => void,
): Unsubscribe {
  const { db } = getFirebaseInstances();
  if (!db || !roomId) return () => {};
  const rid = sanitizeRoomId(roomId);

  let latestMeta: Omit<RoomSummary, 'players'> | null = null;
  let latestPlayers: RemotePlayerState[] = [];

  const emit = () => {
    if (!latestMeta) {
      onUpdate(null);
      return;
    }
    onUpdate({
      ...latestMeta,
      players: latestPlayers,
    });
  };

  const uRoom = onSnapshot(
    doc(db, 'matchRooms', rid),
    (snap) => {
      if (!snap.exists()) {
        latestMeta = null;
        emit();
        return;
      }
      const d = snap.data();
      latestMeta = {
        roomId: rid,
        hostUid: String(d.hostUid || ''),
        modeId: (String(d.modeId || 'br-ranked') as GameModeId),
        status: d.status === 'active' || d.status === 'finished' ? d.status : 'waiting',
        playerCount: Number(d.playerCount || latestPlayers.length || 1),
        maxRealPlayers: Number(d.maxRealPlayers || 8),
      };
      emit();
    },
    (error) => warnMp(error, OperationType.GET, `matchRooms/${rid}`),
  );

  const uPlayers = onSnapshot(
    query(collection(db, 'matchRooms', rid, 'players'), limit(12)),
    (snap) => {
      latestPlayers = snap.docs.map((d) => {
        const v = d.data();
        return {
          uid: String(v.uid || d.id),
          name: String(v.name || 'Player'),
          team: v.team === 'ally' ? 'ally' : 'enemy',
          look: cleanLook(v.look),
          weapon: (String(v.weapon || 'm4a1') as WeaponId),
          skin: (Number(v.skin || 0) as WeaponSkinId),
          x: Number(v.x || 0),
          y: Number(v.y || 0),
          z: Number(v.z || 0),
          yaw: Number(v.yaw || 0),
          hp: Number(v.hp ?? 200),
          crouching: Boolean(v.crouching),
          prone: Boolean(v.prone),
          alive: v.alive !== false,
          kills: Number(v.kills || 0),
          updatedAtMs: toMs(v.updatedAt),
        };
      });
      emit();
    },
    (error) => warnMp(error, OperationType.LIST, `matchRooms/${rid}/players`),
  );

  return () => {
    uRoom();
    uPlayers();
  };
}

export async function pushLocalPlayerState(
  roomId: string,
  state: {
    name: string;
    look: CharacterLook;
    weapon: WeaponId;
    skin: WeaponSkinId;
    x: number;
    y: number;
    z: number;
    yaw: number;
    hp: number;
    crouching: boolean;
    prone: boolean;
    alive: boolean;
    kills: number;
  },
): Promise<void> {
  const { auth, db } = getFirebaseInstances();
  if (!db || !auth?.currentUser || !roomId) return;
  const uid = auth.currentUser.uid;
  const rid = sanitizeRoomId(roomId);
  try {
    await updateDoc(doc(db, 'matchRooms', rid, 'players', uid), {
      name: state.name.trim().slice(0, 24) || 'Player',
      weapon: state.weapon,
      skin: state.skin,
      x: Math.round(state.x * 100) / 100,
      y: Math.round(state.y * 100) / 100,
      z: Math.round(state.z * 100) / 100,
      yaw: Math.round(state.yaw * 1000) / 1000,
      hp: Math.max(0, Math.min(250, Math.round(state.hp))),
      crouching: state.crouching,
      prone: state.prone,
      alive: state.alive,
      kills: Math.max(0, Math.min(999, Math.round(state.kills))),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    warnMp(err, OperationType.UPDATE, `matchRooms/${rid}/players/${uid}`);
  }
}

export async function sendCombatEvent(
  roomId: string,
  evt: Omit<CombatEventPayload, 'id' | 'senderUid' | 'tMs'>,
): Promise<void> {
  const { auth, db } = getFirebaseInstances();
  if (!db || !auth?.currentUser || !roomId) return;
  const uid = auth.currentUser.uid;
  const rid = sanitizeRoomId(roomId);
  const evtId = `${uid.slice(0, 8)}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
  try {
    await setDoc(doc(db, 'matchRooms', rid, 'events', evtId), {
      senderUid: uid,
      senderName: evt.senderName.trim().slice(0, 24) || 'Player',
      kind: evt.kind,
      targetUid: evt.targetUid ? evt.targetUid.slice(0, 128) : '',
      damage: Math.max(0, Math.min(250, Math.round(evt.damage || 0))),
      isHead: Boolean(evt.isHead),
      x: Math.round(evt.x * 100) / 100,
      y: Math.round(evt.y * 100) / 100,
      z: Math.round(evt.z * 100) / 100,
      tx: Math.round((evt.tx || 0) * 100) / 100,
      ty: Math.round((evt.ty || 0) * 100) / 100,
      tz: Math.round((evt.tz || 0) * 100) / 100,
      yaw: Math.round((evt.yaw || 0) * 1000) / 1000,
      weapon: String(evt.weapon || '').slice(0, 24),
      t: serverTimestamp(),
    });
  } catch (err) {
    warnMp(err, OperationType.CREATE, `matchRooms/${rid}/events/${evtId}`);
  }
}

export function subscribeCombatEvents(
  roomId: string,
  selfUid: string,
  onEvent: (evt: CombatEventPayload) => void,
): Unsubscribe {
  const { db } = getFirebaseInstances();
  if (!db || !roomId) return () => {};
  const rid = sanitizeRoomId(roomId);
  const seen = new Set<string>();
  const joinedAt = Date.now() - 2500;

  return onSnapshot(
    query(collection(db, 'matchRooms', rid, 'events'), orderBy('t', 'desc'), limit(40)),
    (snap) => {
      snap.docChanges().forEach((chg) => {
        if (chg.type !== 'added') return;
        const id = chg.doc.id;
        if (seen.has(id)) return;
        seen.add(id);
        const v = chg.doc.data();
        const senderUid = String(v.senderUid || '');
        if (!senderUid || senderUid === selfUid) return;
        const tMs = toMs(v.t);
        if (tMs < joinedAt) return;
        onEvent({
          id,
          senderUid,
          senderName: String(v.senderName || 'Player'),
          kind: v.kind === 'hit' || v.kind === 'kill' || v.kind === 'gloo' ? v.kind : 'fire',
          targetUid: v.targetUid ? String(v.targetUid) : undefined,
          damage: Number(v.damage || 0),
          isHead: Boolean(v.isHead),
          x: Number(v.x || 0),
          y: Number(v.y || 0),
          z: Number(v.z || 0),
          tx: Number(v.tx || 0),
          ty: Number(v.ty || 0),
          tz: Number(v.tz || 0),
          yaw: Number(v.yaw || 0),
          weapon: v.weapon ? String(v.weapon) : undefined,
          tMs,
        });
      });
    },
    (error) => warnMp(error, OperationType.LIST, `matchRooms/${rid}/events`),
  );
}
