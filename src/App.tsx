import { useCallback, useEffect, useRef, useState } from 'react';
import { AuthChoiceBundle } from './AuthBundle';
import { CustomHudEditor } from './components/CustomHudEditor';
import { FreeFireHubs } from './components/FreeFireHubs';
import { HubModals } from './components/HubModals';
import { LobbyHUD } from './components/LobbyHUD';
import { MatchHUD } from './components/MatchHUD';
import { ArmoryOverlay, PageHeader, ProfileOverlay, VaultOverlay } from './components/Overlays';
import { RedeemCenter } from './components/RedeemCenter';
import {
  DAILY_MISSIONS,
  DEFAULT_LOOK,
  GAME_MODES,
  LOADOUT_PERKS,
  MAP_LABELS,
  OPERATORS,
  PETS,
  ROYALE_BANNERS,
  SYSTEM_MAILS,
  WEAPONS,
  getRankLabel,
} from './data/catalog';
import { audio } from './services/audio';
import { getT } from './services/i18n';
import { loadSettings, saveSettings } from './services/settings';
import {
  createLocalProfile,
  ensureRemotePlayer,
  friendlyError,
  getFirebaseInstances,
  loadLocalProfile,
  postGlobalChat,
  redeemDynamicOrLegacyCode,
  registerEmail,
  respondFriendReq,
  respondTeamInvite,
  saveLocalProfile,
  sendFriendRequestById,
  sendTeamInvite,
  signInEmail,
  signInGuest,
  signInWithGoogle,
  signOutAccount,
  subscribeGlobalChat,
  subscribeSocial,
  syncRemoteProfile,
  watchAuth,
} from './services/storage';
import {
  finishMatchRoom,
  joinOrCreateMatchRoom,
  leaveMatchRoom,
  pushLocalPlayerState,
  sendCombatEvent,
  startMatchRoom,
  subscribeCombatEvents,
  subscribeMatchRoom,
  type RoomSummary,
} from './services/multiplayer';
import { LobbySceneController, type LobbyCameraMode } from './three/lobbyScene';
import { MatchEngine3D } from './three/matchEngine';
import type {
  AvatarId,
  CharacterLook,
  ChatMessage,
  FriendItem,
  GameModeId,
  GameSettings,
  InviteItem,
  LoadoutPerkId,
  MailItem,
  MatchHudState,
  ModalId,
  NotifItem,
  OperatorSkillId,
  PageId,
  PetId,
  PlayerProfile,
  RoyaleBannerId,
  RoyalePrize,
  ShopItem,
  TeamMember,
  ToastItem,
  WeaponAttachments,
  WeaponId,
  WeaponSkinId,
} from './types/game';

function applyExpAndLevel(profile: PlayerProfile, expGain: number): PlayerProfile {
  let exp = profile.exp + expGain;
  let level = profile.level;
  while (exp >= level * 100) {
    exp -= level * 100;
    level++;
  }
  return { ...profile, exp, level };
}

export default function App() {
  const [page, setPage] = useState<PageId>('loading');
  const [activeModal, setActiveModal] = useState<ModalId>(null);
  const [profile, setProfile] = useState<PlayerProfile>(() => loadLocalProfile() || createLocalProfile('Pejuang', 'local'));
  const [selectedModeId, setSelectedModeId] = useState<GameModeId>('br-ranked');
  const [soundOn, setSoundOn] = useState<boolean>(audio.enabled);
  const [settings, setSettings] = useState<GameSettings>(() => loadSettings());
  const [hudEditorOpen, setHudEditorOpen] = useState(false);

  // Armory preview selection
  const [armoryWeapon, setArmoryWeapon] = useState<WeaponId>('m4a1');
  const [armorySkin, setArmorySkin] = useState<WeaponSkinId>(0);

  // Social & Team
  const [teamSize, setTeamSize] = useState(1);
  const [teamMembers, setTeamMembers] = useState<TeamMember[]>([]);
  const [friends, setFriends] = useState<FriendItem[]>([]);
  const [invites, setInvites] = useState<InviteItem[]>([]);
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [emoteWheelOpen, setEmoteWheelOpen] = useState(false);

  // Feedback
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [notifs, setNotifs] = useState<NotifItem[]>([]);
  const toastSeq = useRef(1);

  // Match engine HUD
  const [matchHud, setMatchHud] = useState<MatchHudState | null>(null);
  const [matchKey, setMatchKey] = useState(0);

  // Real-time multiplayer matchmaking state
  const [mmOpen, setMmOpen] = useState(false);
  const [mmModeId, setMmModeId] = useState<GameModeId>('br-ranked');
  const [mmCountdown, setMmCountdown] = useState(8);
  const [mmRoom, setMmRoom] = useState<RoomSummary | null>(null);
  const [mmIsHost, setMmIsHost] = useState(false);
  const mmRoomRef = useRef<RoomSummary | null>(null);
  mmRoomRef.current = mmRoom;
  const mmIsHostRef = useRef(false);
  mmIsHostRef.current = mmIsHost;
  const [activeRoomId, setActiveRoomId] = useState<string | null>(null);
  const activeRoomRef = useRef<string | null>(null);
  activeRoomRef.current = activeRoomId;
  const mmUnsubRef = useRef<(() => void) | null>(null);
  const lastSyncPayloadRef = useRef('');

  // Android Portrait -> Landscape helper state
  const [isPortraitMobile, setIsPortraitMobile] = useState(false);
  const [portraitPromptDismissed, setPortraitPromptDismissed] = useState(false);
  useEffect(() => {
    const check = () => {
      const portrait = window.innerHeight > window.innerWidth;
      const coarse = window.matchMedia?.('(pointer: coarse)').matches ?? false;
      setIsPortraitMobile(portrait && (coarse || window.innerWidth < 768));
    };
    check();
    window.addEventListener('resize', check);
    window.addEventListener('orientationchange', check);
    return () => {
      window.removeEventListener('resize', check);
      window.removeEventListener('orientationchange', check);
    };
  }, []);

  const lobbyMountRef = useRef<HTMLDivElement>(null);
  const lobbyCtrlRef = useRef<LobbySceneController | null>(null);
  const matchMountRef = useRef<HTMLDivElement>(null);
  const matchCtrlRef = useRef<MatchEngine3D | null>(null);
  const profileRef = useRef(profile);
  profileRef.current = profile;

  const pushToast = useCallback((message: string, tone: ToastItem['tone'] = 'info', duration = 2400) => {
    const id = toastSeq.current++;
    setToasts((prev) => [...prev.slice(-2), { id, message, tone }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, duration);
  }, []);

  const updateProfile = useCallback((updater: (p: PlayerProfile) => PlayerProfile) => {
    setProfile((prev) => {
      const next = updater(prev);
      saveLocalProfile(next);
      syncRemoteProfile(next);
      return next;
    });
  }, []);

  // Mount / dispose Lobby 3D studio scene whenever not in match
  useEffect(() => {
    if (page === 'match') {
      if (lobbyCtrlRef.current) {
        lobbyCtrlRef.current.dispose();
        lobbyCtrlRef.current = null;
      }
      return;
    }
    const el = lobbyMountRef.current;
    if (!el || lobbyCtrlRef.current) return;
    const ctrl = new LobbySceneController(
      el,
      () => {
        audio.click(780);
        setEmoteWheelOpen((open) => !open);
      },
      settings,
    );
    ctrl.setHeroLook(profileRef.current.look);
    ctrl.setHeroWeapon(profileRef.current.equippedWeapon);
    ctrl.setHeroPet(profileRef.current.equippedPet || 'falco');
    ctrl.setShowcaseWeapon(armoryWeapon, armorySkin);
    lobbyCtrlRef.current = ctrl;

    return () => {
      ctrl.dispose();
      lobbyCtrlRef.current = null;
    };
  }, [page === 'match']);

  // Update Lobby 3D camera mode smoothly
  useEffect(() => {
    const ctrl = lobbyCtrlRef.current;
    if (!ctrl || page === 'match') return;
    const map: Record<Exclude<PageId, 'match'>, LobbyCameraMode> = {
      loading: 'choice',
      choice: 'choice',
      login: 'auth',
      guest: 'auth',
      lobby: 'lobby',
      profile: 'profile',
      vault: 'vault',
      armory: 'armory',
      redeem: 'redeem',
    };
    ctrl.setCameraMode(map[page]);
    if (page !== 'lobby') setEmoteWheelOpen(false);
  }, [page]);

  // Sync hero look / weapon / teammates / showcase weapon into 3D scene
  useEffect(() => {
    lobbyCtrlRef.current?.setHeroLook(profile.look);
  }, [profile.look, page]);

  useEffect(() => {
    lobbyCtrlRef.current?.setHeroWeapon(profile.equippedWeapon);
  }, [profile.equippedWeapon, page]);

  useEffect(() => {
    lobbyCtrlRef.current?.setHeroPet(profile.equippedPet || 'falco');
  }, [profile.equippedPet, page]);

  useEffect(() => {
    lobbyCtrlRef.current?.setShowcaseWeapon(armoryWeapon, armorySkin);
  }, [armoryWeapon, armorySkin, page]);

  useEffect(() => {
    lobbyCtrlRef.current?.setTeamMembers(teamMembers);
  }, [teamMembers, page]);

  // Mount / dispose Match 3D Engine when entering / leaving match
  useEffect(() => {
    if (page !== 'match') return;
    const el = matchMountRef.current;
    if (!el) return;

    const modeDef = GAME_MODES.find((m) => m.id === selectedModeId) || GAME_MODES[0];
    const engine = new MatchEngine3D(el, {
      modeId: selectedModeId,
      playerLook: profileRef.current.look,
      playerNickname: profileRef.current.nickname,
      equippedWeapon: profileRef.current.equippedWeapon,
      weaponCustom: profileRef.current.weaponCustom,
      operatorSkill: profileRef.current.operatorSkill || 'kira',
      equippedPet: profileRef.current.equippedPet || 'falco',
      equippedLoadout: profileRef.current.equippedLoadout || 'armor-crate',
      settings,
      onHudUpdate: (state) => setMatchHud(state),
      onLocalCombatEvent: (evt) => {
        const rid = activeRoomRef.current;
        if (rid) void sendCombatEvent(rid, evt);
      },
      onMatchEnd: (res) => {
        if (activeRoomRef.current) {
          void finishMatchRoom(activeRoomRef.current);
        }
        updateProfile((p) => {
          const newRp = Math.max(0, p.rankPoints + res.rankDelta);
          const withExp = applyExpAndLevel(p, res.expEarned);
          const entry = {
            id: 'm-' + Date.now(),
            mode: modeDef.title,
            mapName: MAP_LABELS[modeDef.mapId],
            placement: res.placement,
            totalPlayers: res.totalPlayers,
            kills: res.kills,
            damage: res.damage,
            goldEarned: res.goldEarned,
            expEarned: res.expEarned,
            rankDelta: res.rankDelta,
            booyah: res.booyah,
            timestamp: Date.now(),
          };
          return {
            ...withExp,
            gold: withExp.gold + res.goldEarned,
            ruby: withExp.ruby + res.rubyEarned,
            rankPoints: newRp,
            rank: getRankLabel(newRp),
            wins: withExp.wins + (res.booyah ? 1 : 0),
            matches: withExp.matches + 1,
            totalKills: withExp.totalKills + res.kills,
            totalDamage: withExp.totalDamage + res.damage,
            matchHistory: [entry, ...withExp.matchHistory].slice(0, 30),
            missionProgress: {
              ...withExp.missionProgress,
              matchesPlayed: withExp.missionProgress.matchesPlayed + 1,
              killsToday: withExp.missionProgress.killsToday + res.kills,
              winsToday: withExp.missionProgress.winsToday + (res.booyah ? 1 : 0),
            },
          };
        });
      },
    });
    matchCtrlRef.current = engine;

    return () => {
      engine.dispose();
      matchCtrlRef.current = null;
      setMatchHud(null);
    };
  }, [page, selectedModeId, matchKey, updateProfile]);

  // Leave the previous match room strictly using the captured roomId (prevents Play Again self-kick)
  useEffect(() => {
    const rid = activeRoomId;
    if (!rid) return;
    return () => {
      void leaveMatchRoom(rid);
    };
  }, [activeRoomId]);

  // Live Firestore room & combat sync during an active multiplayer match
  useEffect(() => {
    if (page !== 'match' || !activeRoomId) return;
    const { auth } = getFirebaseInstances();
    const selfUid = auth?.currentUser?.uid || profileRef.current.uid;
    lastSyncPayloadRef.current = '';

    const unsubRoom = subscribeMatchRoom(activeRoomId, (summary) => {
      if (!summary) return;
      matchCtrlRef.current?.syncRemotePlayers(summary.players, selfUid);
    });
    const unsubEvents = subscribeCombatEvents(activeRoomId, selfUid, (evt) => {
      matchCtrlRef.current?.applyRemoteEvent(evt, selfUid);
    });

    // Throttled ~6 Hz delta-checked position & state push
    const timer = window.setInterval(() => {
      const eng = matchCtrlRef.current;
      if (!eng) return;
      const st = eng.getLocalSyncState();
      const sig = `${Math.round(st.x * 5)},${Math.round(st.y * 5)},${Math.round(st.z * 5)},${Math.round(st.yaw * 10)},${st.hp},${st.crouching ? 1 : 0},${st.prone ? 1 : 0},${st.alive ? 1 : 0},${st.weapon}`;
      if (sig === lastSyncPayloadRef.current) return;
      lastSyncPayloadRef.current = sig;
      void pushLocalPlayerState(activeRoomId, st);
    }, 170);

    return () => {
      window.clearInterval(timer);
      unsubRoom();
      unsubEvents();
    };
  }, [page, activeRoomId]);

  // Subscribe to Global Chat & Social when in Lobby
  useEffect(() => {
    if (page === 'loading' || page === 'choice' || page === 'login' || page === 'guest') return;
    const isOnline = profile.accountType !== 'local';
    const uChat = subscribeGlobalChat(isOnline, (msgs) => setChatMessages(msgs));
    const uSoc = subscribeSocial(
      profile,
      (list) => setFriends(list),
      (inv) => setInvites(inv),
      (req) => {
        const nid = toastSeq.current++;
        setNotifs((prev) => [
          ...prev,
          {
            id: nid,
            text: settings.language === 'id' ? `${req.name} ingin berteman denganmu` : `${req.name} sent you a friend request`,
            actions: [
              {
                label: settings.language === 'id' ? 'TERIMA' : 'ACCEPT',
                variant: 'accept',
                onClick: () => {
                  if (req.docId) respondFriendReq(req.docId, 'accepted');
                  setNotifs((n) => n.filter((x) => x.id !== nid));
                  pushToast(settings.language === 'id' ? `Berteman dengan ${req.name}` : `Friends with ${req.name}`, 'success');
                },
              },
              {
                label: settings.language === 'id' ? 'TOLAK' : 'DECLINE',
                variant: 'decline',
                onClick: () => {
                  if (req.docId) respondFriendReq(req.docId, 'declined');
                  setNotifs((n) => n.filter((x) => x.id !== nid));
                },
              },
            ],
          },
        ]);
      },
      (inv) => {
        const nid = toastSeq.current++;
        setNotifs((prev) => [
          ...prev,
          {
            id: nid,
            text: settings.language === 'id' ? `${inv.fromName} mengundangmu masuk ke tim` : `${inv.fromName} invited you to a squad`,
            actions: [
              {
                label: settings.language === 'id' ? 'GABUNG' : 'JOIN',
                variant: 'accept',
                onClick: () => {
                  respondTeamInvite(inv.id, 'accepted');
                  setTeamSize(Math.max(2, inv.size));
                  setTeamMembers([{ uid: inv.from, name: inv.fromName, look: DEFAULT_LOOK }]);
                  setNotifs((n) => n.filter((x) => x.id !== nid));
                  pushToast(settings.language === 'id' ? `Bergabung ke tim ${inv.fromName}` : `Joined ${inv.fromName}'s squad`, 'success');
                },
              },
              {
                label: settings.language === 'id' ? 'TOLAK' : 'DECLINE',
                variant: 'decline',
                onClick: () => {
                  respondTeamInvite(inv.id, 'declined');
                  setNotifs((n) => n.filter((x) => x.id !== nid));
                },
              },
            ],
          },
        ]);
      },
    );
    return () => {
      uChat();
      uSoc();
    };
  }, [profile.uid, profile.accountType, page === 'loading' || page === 'choice' || page === 'login' || page === 'guest']);

  // Handle initial auto-entry after loading screen
  const handleLoadingDone = useCallback(() => {
    let resolved = false;
    let fallbackTimer = 0;
    const unsub = watchAuth(async (user) => {
      if (resolved) return;
      resolved = true;
      window.clearTimeout(fallbackTimer);
      unsub();
      if (user) {
        try {
          const prof = await ensureRemotePlayer(
            user,
            user.displayName || (user.email || 'Pejuang').split('@')[0],
            user.isAnonymous ? 'guest' : 'email',
          );
          setProfile(prof);
          saveLocalProfile(prof);
          setPage('lobby');
          return;
        } catch {
          // fall through to choice
        }
      }
      setPage('choice');
    });
    fallbackTimer = window.setTimeout(() => {
      if (!resolved) {
        resolved = true;
        unsub();
        setPage('choice');
      }
    }, 3500);
  }, []);

  const handleLogin = async (email: string, password: string): Promise<string | null> => {
    try {
      const prof = await signInEmail(email, password);
      setProfile(prof);
      saveLocalProfile(prof);
      setPage('lobby');
      pushToast(settings.language === 'id' ? `Selamat datang kembali, ${prof.nickname}!` : `Welcome back, ${prof.nickname}!`, 'success');
      return null;
    } catch (e) {
      return friendlyError(e);
    }
  };

  const handleRegister = async (nickname: string, email: string, password: string): Promise<string | null> => {
    try {
      const prof = await registerEmail(nickname, email, password);
      setProfile(prof);
      saveLocalProfile(prof);
      setPage('lobby');
      pushToast(settings.language === 'id' ? 'Akun STRIKEPOINT berhasil dibuat!' : 'STRIKEPOINT account created!', 'success');
      return null;
    } catch (e) {
      return friendlyError(e);
    }
  };

  const handleGoogleSignIn = async (): Promise<string | null> => {
    try {
      const prof = await signInWithGoogle();
      setProfile(prof);
      saveLocalProfile(prof);
      setPage('lobby');
      pushToast(
        settings.language === 'id' ? `Login Google berhasil: ${prof.nickname}!` : `Signed in with Google: ${prof.nickname}!`,
        'success',
      );
      return null;
    } catch (e) {
      return friendlyError(e);
    }
  };

  const handleGuestContinue = async (nickname: string): Promise<string | null> => {
    try {
      const prof = await signInGuest(nickname);
      setProfile(prof);
      saveLocalProfile(prof);
      setPage('lobby');
      pushToast(settings.language === 'id' ? `Masuk sebagai ${prof.nickname}` : `Signed in as ${prof.nickname}`, 'success');
      return null;
    } catch (e) {
      return friendlyError(e);
    }
  };

  const handleQuickTest = () => {
    const existing = loadLocalProfile();
    if (existing && existing.accountType === 'local') {
      setProfile(existing);
      setPage('lobby');
      pushToast(settings.language === 'id' ? `Selamat datang kembali, ${existing.nickname}!` : `Welcome back, ${existing.nickname}!`, 'success');
      return;
    }
    const pool = ['Blaze', 'Shadow', 'Viper', 'Ghost', 'Raven', 'Storm', 'Garuda', 'Fang'];
    const nick = pool[Math.floor(Math.random() * pool.length)] + Math.floor(100 + Math.random() * 899);
    const prof = createLocalProfile(nick, 'local');
    setProfile(prof);
    saveLocalProfile(prof);
    setPage('lobby');
    pushToast(settings.language === 'id' ? `Akun lokal siap: ${nick}` : `Local profile ready: ${nick}`, 'success');
  };

  const handleToggleSound = () => {
    const next = audio.toggle();
    setSoundOn(next);
    pushToast(
      settings.language === 'id' ? (next ? 'Suara aktif' : 'Suara dibisukan') : (next ? 'Audio enabled' : 'Audio muted'),
      'info',
      1400,
    );
  };

  const handleUpdateSettings = (patch: Partial<GameSettings>) => {
    setSettings((prev) => {
      const next = { ...prev, ...patch };
      saveSettings(next);
      audio.setVolume(next.sfxVolume);
      lobbyCtrlRef.current?.applySettings(next);
      matchCtrlRef.current?.updateSettings(next);
      return next;
    });
  };

  const handleSelectOperator = (id: OperatorSkillId) => {
    const op = OPERATORS.find((x) => x.id === id);
    updateProfile((p) => ({ ...p, operatorSkill: id }));
    if (op) pushToast(settings.language === 'id' ? `Operator ${op.name} (${op.skillName}) siap dipakai!` : `Operator ${op.name} ready!`, 'success');
  };

  const handleSelectPet = (id: PetId) => {
    const pet = PETS.find((x) => x.id === id);
    updateProfile((p) => ({ ...p, equippedPet: id }));
    if (pet) pushToast(settings.language === 'id' ? `Pet ${pet.name} (${pet.skillName}) aktif!` : `Companion ${pet.name} equipped!`, 'success');
  };

  const handleSelectLoadout = (id: LoadoutPerkId) => {
    const lk = LOADOUT_PERKS.find((x) => x.id === id);
    updateProfile((p) => ({ ...p, equippedLoadout: id }));
    if (lk) pushToast(settings.language === 'id' ? `Loadout ${lk.name} terpasang!` : `Loadout ${lk.name} equipped!`, 'success');
  };

  const handleClaimMail = (mail: MailItem) => {
    const claimed = profile.claimedMailIds || [];
    if (claimed.includes(mail.id)) return;
    updateProfile((p) => {
      const withExp = mail.rewardExp ? applyExpAndLevel(p, mail.rewardExp) : p;
      return {
        ...withExp,
        gold: withExp.gold + (mail.rewardGold || 0),
        ruby: withExp.ruby + (mail.rewardRuby || 0),
        claimedMailIds: Array.from(new Set([...(withExp.claimedMailIds || []), mail.id])),
      };
    });
    audio.victory();
    pushToast(settings.language === 'id' ? `Hadiah pesan "${mail.title}" diklaim!` : `Claimed "${mail.title}" rewards!`, 'success');
  };

  const handleClaimAllMails = (mails: MailItem[]) => {
    const claimed = profile.claimedMailIds || [];
    const fresh = mails.filter((m) => !claimed.includes(m.id));
    if (fresh.length === 0) return;
    const totalGold = fresh.reduce((s, m) => s + (m.rewardGold || 0), 0);
    const totalRuby = fresh.reduce((s, m) => s + (m.rewardRuby || 0), 0);
    const totalExp = fresh.reduce((s, m) => s + (m.rewardExp || 0), 0);
    updateProfile((p) => {
      const withExp = totalExp ? applyExpAndLevel(p, totalExp) : p;
      return {
        ...withExp,
        gold: withExp.gold + totalGold,
        ruby: withExp.ruby + totalRuby,
        claimedMailIds: Array.from(new Set([...(withExp.claimedMailIds || []), ...fresh.map((m) => m.id)])),
      };
    });
    audio.victory();
    pushToast(settings.language === 'id' ? `${fresh.length} hadiah kotak pesan diklaim! +${totalGold.toLocaleString('id-ID')}G` : `Claimed ${fresh.length} mail rewards! +${totalGold.toLocaleString('en-US')}G`, 'success');
  };

  const handleCreateGuild = (name: string, tag: string, motto: string) => {
    const guild = {
      name,
      tag,
      level: 3,
      dogTags: 1240,
      motto,
      weeklyClaimed: false,
      members: [
        { name: profile.nickname, role: 'Leader' as const, rank: profile.rank, online: true, contrib: 420 },
        { name: 'GarudaX', role: 'Officer' as const, rank: 'Heroic I', online: true, contrib: 360 },
        { name: 'ViperID', role: 'Member' as const, rank: 'Diamond III', online: true, contrib: 280 },
        { name: 'NusaPro', role: 'Member' as const, rank: 'Platinum II', online: false, contrib: 180 },
      ],
    };
    updateProfile((p) => ({ ...p, guild }));
    audio.victory();
    pushToast(settings.language === 'id' ? `Bergabung ke Guild [${tag}] ${name}!` : `Joined Guild [${tag}] ${name}!`, 'success');
  };

  const handleLeaveGuild = () => {
    updateProfile((p) => ({ ...p, guild: null }));
    pushToast(settings.language === 'id' ? 'Kamu keluar dari Guild' : 'You left the Guild', 'info');
  };

  const handleClaimGuildWeekly = () => {
    if (!profile.guild || profile.guild.weeklyClaimed) return;
    updateProfile((p) => ({
      ...p,
      gold: p.gold + 800,
      ruby: p.ruby + 25,
      guild: p.guild ? { ...p.guild, weeklyClaimed: true } : null,
    }));
    audio.victory();
    pushToast(settings.language === 'id' ? 'Hadiah mingguan Guild diklaim! +800 Gold, +25 Ruby' : 'Weekly Guild rewards claimed! +800 Gold, +25 Ruby', 'success');
  };

  const tryLockLandscape = async () => {
    try {
      const ori = screen.orientation as ScreenOrientation & { lock?: (o: string) => Promise<void> };
      if (ori && typeof ori.lock === 'function') {
        await ori.lock('landscape');
      }
    } catch {
      // Orientation lock requires fullscreen on Android Chrome and may be blocked in iframes/iOS
    }
  };

  const handleToggleFullscreen = async () => {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
        await tryLockLandscape();
      } else {
        await document.exitFullscreen();
      }
    } catch {
      // safe in restricted iframes
    }
  };

  const handleEnterLandscape = async () => {
    try {
      if (!document.fullscreenElement && document.documentElement.requestFullscreen) {
        await document.documentElement.requestFullscreen();
      }
      await tryLockLandscape();
    } catch {
      // safe fallback
    }
    setPortraitPromptDismissed(true);
  };

  const handleUpdateLook = (patch: Partial<CharacterLook>) => {
    updateProfile((p) => ({ ...p, look: { ...p.look, ...patch } }));
  };

  const handleResetLook = () => {
    updateProfile((p) => ({ ...p, look: { ...DEFAULT_LOOK } }));
    pushToast(settings.language === 'id' ? 'Tampilan dikembalikan ke default' : 'Appearance reset to default', 'info');
  };

  const handleEquipWeapon = (weapon: WeaponId, skin: WeaponSkinId) => {
    updateProfile((p) => ({ ...p, equippedWeapon: { weapon, skin } }));
    pushToast(settings.language === 'id' ? `${WEAPONS[weapon].name} dipakai` : `${WEAPONS[weapon].name} equipped`, 'success');
  };

  const handleUnequipWeapon = () => {
    updateProfile((p) => ({ ...p, equippedWeapon: null }));
    pushToast(settings.language === 'id' ? 'Senjata dilepas' : 'Weapon unequipped', 'info');
  };

  const handleUpdateWeaponCustom = (weapon: WeaponId, patch: Partial<WeaponAttachments>) => {
    updateProfile((p) => {
      const prev = p.weaponCustom?.[weapon] || {
        muzzle: 'none' as const,
        scope: WEAPONS[weapon].defaultScope || 1,
        mag: 1 as const,
        grip: 'none' as const,
      };
      return {
        ...p,
        weaponCustom: {
          ...(p.weaponCustom || {}),
          [weapon]: { ...prev, ...patch },
        },
      };
    });
  };

  const handleBuySkin = (weapon: WeaponId, skin: WeaponSkinId, currency: 'gold' | 'ruby', cost: number) => {
    const curBal = currency === 'gold' ? profile.gold : profile.ruby;
    if (curBal < cost) {
      pushToast(
        settings.language === 'id'
          ? `${currency === 'gold' ? 'Gold' : 'Ruby'} tidak cukup!`
          : `Not enough ${currency === 'gold' ? 'Gold' : 'Ruby'}!`,
        'warning',
      );
      return;
    }
    const key = `${weapon}:${skin}`;
    updateProfile((p) => ({
      ...p,
      gold: currency === 'gold' ? p.gold - cost : p.gold,
      ruby: currency === 'ruby' ? p.ruby - cost : p.ruby,
      unlockedSkins: Array.from(new Set([...p.unlockedSkins, key])),
      equippedWeapon: { weapon, skin },
    }));
    audio.victory();
    pushToast(
      settings.language === 'id'
        ? `Skin ${WEAPONS[weapon].name} terbuka & dipakai!`
        : `${WEAPONS[weapon].name} skin unlocked & equipped!`,
      'success',
    );
  };

  const handleBuyShopItem = (item: ShopItem) => {
    if (item.priceGold && profile.gold < item.priceGold) {
      pushToast(settings.language === 'id' ? 'Gold tidak cukup!' : 'Not enough Gold!', 'warning');
      return;
    }
    if (item.priceRuby && profile.ruby < item.priceRuby) {
      pushToast(settings.language === 'id' ? 'Ruby tidak cukup!' : 'Not enough Ruby!', 'warning');
      return;
    }
    const isSupply = item.category === 'Supply';
    updateProfile((p) => {
      const nextSkins = item.weaponUnlock
        ? Array.from(new Set([...p.unlockedSkins, `${item.weaponUnlock.weapon}:${item.weaponUnlock.skin}`]))
        : p.unlockedSkins;
      return {
        ...p,
        gold: p.gold - (item.priceGold || 0) + (item.bonusGold || 0),
        ruby: p.ruby - (item.priceRuby || 0) + (item.bonusRuby || 0),
        unlockedSkins: nextSkins,
        ownedItems: isSupply ? p.ownedItems : Array.from(new Set([...p.ownedItems, item.id])),
        equippedWeapon: item.weaponUnlock ? { weapon: item.weaponUnlock.weapon, skin: item.weaponUnlock.skin } : p.equippedWeapon,
        look: item.outfitUnlock ? { ...item.outfitUnlock } : p.look,
      };
    });
    audio.victory();
    if (isSupply) {
      const bonus = item.bonusGold
        ? `+${item.bonusGold.toLocaleString('en-US')} Gold`
        : `+${(item.bonusRuby || 0).toLocaleString('en-US')} Ruby`;
      pushToast(settings.language === 'id' ? `${item.name} dibuka: ${bonus}!` : `${item.name} opened: ${bonus}!`, 'success');
    } else {
      pushToast(settings.language === 'id' ? `Berhasil membeli ${item.name}!` : `Purchased ${item.name}!`, 'success');
    }
  };

  const handleSpinBanner = (banner: RoyaleBannerId, count: 1 | 10, forceEpic: boolean): RoyalePrize[] | null => {
    const cfg = ROYALE_BANNERS[banner];
    const cost = count === 10 ? cfg.costTen : cfg.costSingle;
    const balance = cfg.currency === 'gold' ? profile.gold : profile.ruby;
    if (balance < cost) {
      pushToast(
        settings.language === 'id'
          ? `${cfg.currency === 'gold' ? 'Gold' : 'Ruby'} tidak cukup!`
          : `Not enough ${cfg.currency === 'gold' ? 'Gold' : 'Ruby'}!`,
        'warning',
      );
      return null;
    }

    const pickOne = (pool: RoyalePrize[]): RoyalePrize => {
      const totalW = pool.reduce((sum, pr) => sum + pr.weight, 0);
      let r = Math.random() * totalW;
      for (const pr of pool) {
        r -= pr.weight;
        if (r <= 0) return pr;
      }
      return pool[0];
    };

    const epicPool = cfg.prizes.filter((pr) => pr.rarity === 'epic' || pr.rarity === 'legendary');
    const results: RoyalePrize[] = [];
    for (let i = 0; i < count; i++) {
      const mustBeEpic = i === count - 1 && (forceEpic || (count === 10 && !results.some((x) => x.rarity === 'epic' || x.rarity === 'legendary')));
      results.push(pickOne(mustBeEpic && epicPool.length > 0 ? epicPool : cfg.prizes));
    }

    const goldWon = results.reduce((sum, pr) => sum + (pr.gold || 0), 0);
    const rubyWon = results.reduce((sum, pr) => sum + (pr.ruby || 0), 0);
    const unlockedNew = results
      .filter((pr) => pr.weaponUnlock)
      .map((pr) => `${pr.weaponUnlock!.weapon}:${pr.weaponUnlock!.skin}`);

    updateProfile((p) => ({
      ...p,
      gold: (cfg.currency === 'gold' ? p.gold - cost : p.gold) + goldWon,
      ruby: (cfg.currency === 'ruby' ? p.ruby - cost : p.ruby) + rubyWon,
      unlockedSkins: Array.from(new Set([...p.unlockedSkins, ...unlockedNew])),
    }));
    audio.click(940);
    return results;
  };

  const handleClaimMission = (id: string, gold: number, ruby: number, exp: number) => {
    if (profile.claimedMissions.includes(id)) return;
    updateProfile((p) => {
      const withExp = applyExpAndLevel(p, exp);
      return {
        ...withExp,
        gold: withExp.gold + gold,
        ruby: withExp.ruby + ruby,
        claimedMissions: [...withExp.claimedMissions, id],
      };
    });
    audio.victory();
    pushToast(settings.language === 'id' ? `Hadiah diklaim! +${gold} Gold, +${ruby} Ruby` : `Claimed! +${gold} Gold, +${ruby} Ruby`, 'success');
  };

  const handleClaimAllMissions = (items: Array<{ id: string; gold: number; ruby: number; exp: number }>) => {
    const fresh = items.filter((x) => !profile.claimedMissions.includes(x.id));
    if (fresh.length === 0) return;
    const totalGold = fresh.reduce((s, x) => s + x.gold, 0);
    const totalRuby = fresh.reduce((s, x) => s + x.ruby, 0);
    const totalExp = fresh.reduce((s, x) => s + x.exp, 0);
    updateProfile((p) => {
      const withExp = applyExpAndLevel(p, totalExp);
      return {
        ...withExp,
        gold: withExp.gold + totalGold,
        ruby: withExp.ruby + totalRuby,
        claimedMissions: Array.from(new Set([...withExp.claimedMissions, ...fresh.map((x) => x.id)])),
      };
    });
    audio.victory();
    pushToast(
      settings.language === 'id'
        ? `${fresh.length} hadiah diklaim! +${totalGold.toLocaleString('en-US')}G, +${totalRuby}R`
        : `${fresh.length} rewards claimed! +${totalGold.toLocaleString('en-US')}G, +${totalRuby}R`,
      'success',
    );
  };

  const handleClaimEvent = () => {
    if (profile.claimedMissions.includes('event-launch-3d')) return;
    updateProfile((p) => ({
      ...p,
      gold: p.gold + 1000,
      ruby: p.ruby + 50,
      claimedMissions: [...p.claimedMissions, 'event-launch-3d'],
    }));
    audio.victory();
    pushToast(settings.language === 'id' ? 'Hadiah Event diklaim! +1.000 Gold, +50 Ruby' : 'Event reward claimed! +1,000 Gold, +50 Ruby', 'success');
  };

  const handleRedeem = async (
    code: string,
    legacyReward: [number, number] | null,
  ): Promise<{ ok: boolean; gold: number; ruby: number; error?: string }> => {
    const res = await redeemDynamicOrLegacyCode(profile, code, legacyReward);
    if (!res.ok) return res;
    updateProfile((p) => ({
      ...p,
      gold: p.gold + res.gold,
      ruby: p.ruby + res.ruby,
      redeemedCodes: Array.from(new Set([...p.redeemedCodes, code])),
    }));
    audio.victory();
    return res;
  };

  const handleInviteFriend = async (f: FriendItem) => {
    if (teamSize < 2) {
      pushToast(settings.language === 'id' ? 'Pilih ukuran tim Duo/Squad dulu' : 'Select Duo/Squad mode first', 'info');
      return;
    }
    if (teamMembers.length >= teamSize - 1) {
      pushToast(settings.language === 'id' ? 'Tim sudah penuh' : 'Squad is full', 'warning');
      return;
    }
    if (f.uid.startsWith('bot-')) {
      setTeamMembers((prev) => [
        ...prev,
        { uid: f.uid, name: f.name, look: f.look || DEFAULT_LOOK, wp: f.wp },
      ]);
      pushToast(settings.language === 'id' ? `${f.name} bergabung ke tim 3D!` : `${f.name} joined your squad!`, 'success');
      return;
    }
    await sendTeamInvite(profile, f, teamSize);
    pushToast(settings.language === 'id' ? `Undangan dikirim ke ${f.name}` : `Invite sent to ${f.name}`, 'success');
  };

  const handleSetTeamSize = (n: number) => {
    setTeamSize(n);
    if (n === 1) setTeamMembers([]);
    else setTeamMembers((prev) => prev.slice(0, n - 1));
  };

  const handleLogout = async () => {
    if (mmUnsubRef.current) {
      mmUnsubRef.current();
      mmUnsubRef.current = null;
    }
    const pendingRoom = mmRoomRef.current?.roomId || activeRoomRef.current;
    setMmOpen(false);
    setMmRoom(null);
    setActiveRoomId(null);
    if (pendingRoom) await leaveMatchRoom(pendingRoom);
    await signOutAccount();
    setActiveModal(null);
    setTeamSize(1);
    setTeamMembers([]);
    setPage('choice');
    pushToast(settings.language === 'id' ? 'Keluar dari akun' : 'Signed out', 'info');
  };

  const enterMatchImmediate = useCallback((modeId: GameModeId, roomId: string | null) => {
    if (mmUnsubRef.current) {
      mmUnsubRef.current();
      mmUnsubRef.current = null;
    }
    setMmOpen(false);
    setMmRoom(null);
    setSelectedModeId(modeId);
    setActiveRoomId(roomId);
    setActiveModal(null);
    setEmoteWheelOpen(false);
    setMatchKey((k) => k + 1);
    setPage('match');
    void tryLockLandscape();
  }, []);

  const cancelMatchmaking = useCallback(() => {
    if (mmUnsubRef.current) {
      mmUnsubRef.current();
      mmUnsubRef.current = null;
    }
    const rid = mmRoom?.roomId;
    setMmOpen(false);
    setMmRoom(null);
    if (rid) void leaveMatchRoom(rid);
  }, [mmRoom]);

  // Pure countdown tick for online matchmaking queue (never resets on room snapshot updates)
  useEffect(() => {
    if (!mmOpen) return;
    const t = window.setInterval(() => {
      setMmCountdown((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearInterval(t);
  }, [mmOpen]);

  // Launch match cleanly once countdown hits zero (avoids side-effects inside state updater)
  useEffect(() => {
    if (!mmOpen || mmCountdown > 0) return;
    const room = mmRoomRef.current;
    if (room && mmIsHostRef.current) {
      void startMatchRoom(room.roomId);
    }
    enterMatchImmediate(mmModeId, room?.roomId || null);
  }, [mmOpen, mmCountdown, mmModeId, enterMatchImmediate]);

  const startMatch = async (modeOverride?: GameModeId) => {
    const modeId = modeOverride || selectedModeId;
    setActiveModal(null);
    setEmoteWheelOpen(false);

    // Training or offline local profile enters match immediately
    if (modeId === 'training' || profile.accountType === 'local') {
      enterMatchImmediate(modeId, null);
      return;
    }

    // Real-time online matchmaking via Firestore matchRooms
    setMmModeId(modeId);
    setMmCountdown(7);
    setMmRoom(null);
    setMmIsHost(false);
    setMmOpen(true);

    const joined = await joinOrCreateMatchRoom(profile, modeId);
    if (!joined) {
      // Network/rules unavailable -> seamlessly enter match with AI bots
      enterMatchImmediate(modeId, null);
      pushToast(
        settings.language === 'id' ? 'Matchmaking offline — bermain dengan bot AI.' : 'Matchmaking offline — playing with AI bots.',
        'info',
      );
      return;
    }
    setMmIsHost(joined.isHost);
    if (mmUnsubRef.current) mmUnsubRef.current();
    mmUnsubRef.current = subscribeMatchRoom(joined.roomId, (summary) => {
      if (!summary) return;
      setMmRoom(summary);
      if (summary.status === 'active' || summary.playerCount >= summary.maxRealPlayers) {
        enterMatchImmediate(modeId, summary.roomId);
      }
    });
  };

  return (
    <div className="relative w-full h-full overflow-hidden bg-[#090a0d] text-white">
      {/* Live 3D Lobby / Showcase Canvas */}
      {page !== 'match' && (
        <div ref={lobbyMountRef} className="absolute inset-0 w-full h-full z-0" />
      )}

      {/* Live 3D Battle Royale Arena Canvas */}
      {page === 'match' && (
        <div ref={matchMountRef} className="absolute inset-0 w-full h-full z-0" />
      )}

      {/* Auth / Loading Screens */}
      <AuthChoiceBundle
        page={page}
        lang={settings.language}
        onChangeLang={(language) => handleUpdateSettings({ language })}
        onLoadingDone={handleLoadingDone}
        onGoLogin={() => setPage('login')}
        onGoGuest={() => setPage('guest')}
        onGoChoice={() => setPage('choice')}
        onQuickTest={handleQuickTest}
        onGoogleSignIn={handleGoogleSignIn}
        onLogin={handleLogin}
        onRegister={handleRegister}
        onGuestContinue={handleGuestContinue}
      />

      {/* Lobby HUD */}
      {page === 'lobby' && (
        <LobbyHUD
          profile={profile}
          selectedModeId={selectedModeId}
          soundOn={soundOn}
          lang={settings.language}
          teamSize={teamSize}
          teamMembers={teamMembers}
          friends={friends}
          invites={invites}
          chatMessages={chatMessages}
          emoteWheelOpen={emoteWheelOpen}
          unclaimedMailCount={SYSTEM_MAILS.filter((m) => !(profile.claimedMailIds || []).includes(m.id)).length}
          claimableMissionCount={
            DAILY_MISSIONS.filter((m) => {
              const v = m.progressKey === 'loginDone' ? (profile.missionProgress.loginDone ? 1 : 0) : profile.missionProgress[m.progressKey];
              return v >= m.goal && !profile.claimedMissions.includes(m.id);
            }).length
          }
          onCloseEmoteWheel={() => setEmoteWheelOpen(false)}
          onPlayEmote={(id) => {
            setEmoteWheelOpen(false);
            lobbyCtrlRef.current?.playEmote(id);
          }}
          onOpenProfile={() => setPage('profile')}
          onOpenVault={() => setPage('vault')}
          onOpenArmory={() => {
            if (profile.equippedWeapon) {
              setArmoryWeapon(profile.equippedWeapon.weapon);
              setArmorySkin(profile.equippedWeapon.skin);
            }
            setPage('armory');
          }}
          onOpenRedeem={() => setPage('redeem')}
          onOpenModal={(m) => setActiveModal(m)}
          onToggleSound={handleToggleSound}
          onToggleFullscreen={handleToggleFullscreen}
          onStartMatch={() => startMatch()}
          onSetTeamSize={handleSetTeamSize}
          onInviteFriend={handleInviteFriend}
          onAddFriendById={async (id) => {
            try {
              const name = await sendFriendRequestById(profile, id);
              pushToast(
                settings.language === 'id' ? `Permintaan dikirim ke ${name}` : `Request sent to ${name}`,
                'success',
              );
            } catch (e) {
              pushToast(
                (e as Error).message || (settings.language === 'id' ? 'Gagal menambah teman' : 'Failed to add friend'),
                'warning',
              );
            }
          }}
          onRespondFriendReq={(docId, status) => respondFriendReq(docId, status)}
          onLeaveTeam={() => {
            setTeamSize(1);
            setTeamMembers([]);
            pushToast(settings.language === 'id' ? 'Keluar dari tim' : 'Left squad', 'info');
          }}
          onSendChat={async (txt) => {
            const m = await postGlobalChat(profile, txt);
            setChatMessages((prev) => (prev.some((x) => x.id === m.id) ? prev : [...prev.slice(-39), m]));
          }}
          onOpenQuickLook={() => setActiveModal('charQuick')}
        />
      )}

      {/* Profile Overlay */}
      {page === 'profile' && (
        <ProfileOverlay
          profile={profile}
          lang={settings.language}
          onClose={() => setPage('lobby')}
          onOpenAvatar={() => setActiveModal('avatar')}
          onToast={pushToast}
        />
      )}

      {/* Vault 3D Customization Overlay */}
      {page === 'vault' && (
        <VaultOverlay
          profile={profile}
          lang={settings.language}
          onUpdateLook={handleUpdateLook}
          onResetLook={handleResetLook}
          onClose={() => setPage('lobby')}
        />
      )}

      {/* Armory 3D Weapon Inspect Overlay */}
      {page === 'armory' && (
        <ArmoryOverlay
          profile={profile}
          lang={settings.language}
          selectedWeapon={armoryWeapon}
          selectedSkin={armorySkin}
          onSelectWeapon={setArmoryWeapon}
          onSelectSkin={setArmorySkin}
          onEquip={handleEquipWeapon}
          onUnequip={handleUnequipWeapon}
          onBuySkin={handleBuySkin}
          onUpdateWeaponCustom={handleUpdateWeaponCustom}
          onClose={() => setPage('lobby')}
        />
      )}

      {/* Redeem Center Overlay */}
      {page === 'redeem' && (
        <RedeemCenter
          profile={profile}
          lang={settings.language}
          header={
            <PageHeader
              profile={profile}
              title={getT(settings.language).redeemTitle}
              onClose={() => setPage('lobby')}
            />
          }
          onRedeem={handleRedeem}
        />
      )}

      {/* Modals */}
      {page !== 'match' && (
        <HubModals
          activeModal={activeModal}
          profile={profile}
          selectedModeId={selectedModeId}
          soundOn={soundOn}
          settings={settings}
          onUpdateSettings={handleUpdateSettings}
          onSelectOperator={handleSelectOperator}
          onClose={() => setActiveModal(null)}
          onSelectMode={(m) => {
            setSelectedModeId(m);
            const title = GAME_MODES.find((x) => x.id === m)?.title;
            pushToast(settings.language === 'id' ? `Mode dipilih: ${title}` : `Mode selected: ${title}`, 'info', 1400);
          }}
          onStartMode={(m) => startMatch(m)}
          onBuyShopItem={handleBuyShopItem}
          onSpinBanner={handleSpinBanner}
          onClaimMission={handleClaimMission}
          onClaimAllMissions={handleClaimAllMissions}
          onClaimEvent={handleClaimEvent}
          onAddCurrency={(g, r) => {
            updateProfile((p) => ({ ...p, gold: p.gold + g, ruby: p.ruby + r }));
            audio.heal();
            pushToast(
              g > 0 ? `+${g.toLocaleString('en-US')} Gold` : `+${r.toLocaleString('en-US')} Ruby`,
              'success',
            );
          }}
          onAdminBoost={() => {
            updateProfile((p) => ({ ...p, gold: 999999, ruby: 99999, level: 99 }));
            pushToast(settings.language === 'id' ? 'Saldo & Level maksimal!' : 'Balances & Level maxed!', 'success');
          }}
          onAdminReset={() => {
            updateProfile((p) => ({ ...p, gold: 0, ruby: 0 }));
            pushToast(settings.language === 'id' ? 'Saldo direset' : 'Balances reset', 'info');
          }}
          onSetAvatar={(id: AvatarId) => updateProfile((p) => ({ ...p, avatar: id }))}
          onToggleSound={handleToggleSound}
          onUpdateLook={handleUpdateLook}
          onLogout={handleLogout}
          onOpenAdmin={() => setActiveModal('admin')}
          onOpenHudEditor={() => {
            setActiveModal(null);
            setHudEditorOpen(true);
          }}
        />
      )}

      {/* Free Fire Feature Hubs (Pet, Loadout, Guild, Leaderboard, Mail) */}
      {page !== 'match' && (
        <FreeFireHubs
          activeModal={activeModal}
          profile={profile}
          lang={settings.language}
          onClose={() => setActiveModal(null)}
          onSelectPet={handleSelectPet}
          onSelectLoadout={handleSelectLoadout}
          onClaimMail={handleClaimMail}
          onClaimAllMails={handleClaimAllMails}
          onCreateGuild={handleCreateGuild}
          onLeaveGuild={handleLeaveGuild}
          onClaimGuildWeekly={handleClaimGuildWeekly}
        />
      )}

      {/* 3D Match HUD */}
      {page === 'match' && matchHud && (
        <MatchHUD
          hud={matchHud}
          soundOn={soundOn}
          settings={settings}
          onUpdateSettings={handleUpdateSettings}
          onToggleSound={handleToggleSound}
          onMoveInput={(x, y) => matchCtrlRef.current?.setTouchMove(x, y)}
          onAimDelta={(dx, dy) => matchCtrlRef.current?.addAimDelta(dx, dy)}
          onFire={(active) => matchCtrlRef.current?.setFiring(active)}
          onToggleAds={() => matchCtrlRef.current?.toggleAds()}
          onToggleCrouch={() => matchCtrlRef.current?.toggleCrouch()}
          onToggleProne={() => matchCtrlRef.current?.toggleProne()}
          onJump={() => matchCtrlRef.current?.triggerJump()}
          onReload={() => matchCtrlRef.current?.startReload()}
          onGlooWall={() => matchCtrlRef.current?.deployGlooWall()}
          onFrag={() => matchCtrlRef.current?.throwGrenade('frag')}
          onSmoke={() => matchCtrlRef.current?.throwGrenade('smoke')}
          onMedkit={() => matchCtrlRef.current?.useMedkit()}
          onInhaler={() => matchCtrlRef.current?.useInhaler()}
          onRepairKit={() => matchCtrlRef.current?.useRepairKit()}
          onActivateSkill={() => matchCtrlRef.current?.activateOperatorSkill()}
          onPickupLoot={() => matchCtrlRef.current?.pickupNearbyLoot()}
          onToggleVehicle={() => matchCtrlRef.current?.toggleVehicle()}
          onToggleZipline={() => matchCtrlRef.current?.toggleZipline()}
          onInteractSpecial={() => matchCtrlRef.current?.interactSpecial()}
          onPlantMine={() => matchCtrlRef.current?.plantLandmine()}
          onDeployBonfire={() => matchCtrlRef.current?.deployBonfire()}
          onQuickCallout={(msg) => matchCtrlRef.current?.sendQuickCallout(msg)}
          onSwitchWeapon={(slot) => matchCtrlRef.current?.switchWeapon(slot)}
          onSetWaypoint={(nx, nz) => matchCtrlRef.current?.setWaypoint(nx, nz)}
          onClearWaypoint={() => matchCtrlRef.current?.clearWaypoint()}
          onBuyCsItem={(id) => {
            if (!matchCtrlRef.current?.buyCsItem(id)) {
              pushToast(settings.language === 'id' ? 'Dana tidak cukup!' : 'Insufficient funds!', 'warning', 1200);
            }
          }}
          onBuyVendingItem={(id) => {
            if (!matchCtrlRef.current?.buyVendingItem(id)) {
              pushToast(settings.language === 'id' ? 'Koin FF tidak cukup!' : 'Not enough FF Coins!', 'warning', 1200);
            }
          }}
          onTriggerEmote={(emoteId) => matchCtrlRef.current?.triggerEmote(emoteId)}
          onSkipBuyPhase={() => matchCtrlRef.current?.skipBuyPhase()}
          onTogglePause={() => matchCtrlRef.current?.togglePause()}
          onReplay={() => startMatch()}
          onExit={() => {
            setActiveRoomId(null);
            setPage('lobby');
          }}
          onRequestLock={() => matchCtrlRef.current?.requestLock()}
          onOpenHudEditor={() => setHudEditorOpen(true)}
        />
      )}

      {/* Full-Screen Custom HUD Editor */}
      {hudEditorOpen && (
        <CustomHudEditor
          settings={settings}
          onSave={(patch) => {
            handleUpdateSettings(patch);
            pushToast(
              settings.language === 'id' ? 'Tata letak Custom HUD disimpan!' : 'Custom HUD layout saved!',
              'success',
              1800,
            );
          }}
          onClose={() => setHudEditorOpen(false)}
        />
      )}

      {/* Interactive Notifications (Friend/Team Invites) */}
      {notifs.length > 0 && (
        <div className="fixed top-[max(3.5rem,calc(var(--safe-t)+2.75rem))] left-1/2 -translate-x-1/2 z-[70] flex flex-col gap-2 w-[min(92vw,340px)]">
          {notifs.map((n) => (
            <div key={n.id} className="bg-[#f4f5f7] text-[#111] p-3 shadow-2xl border-b-4 border-[#e0202a] text-center">
              <div className="text-xs font-bold mb-2">{n.text}</div>
              <div className="flex justify-center gap-2">
                {n.actions.map((a) => (
                  <button
                    key={a.label}
                    onClick={a.onClick}
                    className={`px-4 py-1 text-xs font-black ${
                      a.variant === 'accept' ? 'bg-[#16a34a] text-white' : 'bg-[#dc2626] text-white'
                    }`}
                  >
                    {a.label}
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Toast Stack */}
      <div className="fixed top-[max(1.25rem,var(--safe-t))] left-1/2 -translate-x-1/2 z-[80] flex flex-col items-center gap-1.5 pointer-events-none">
        {toasts.map((t) => (
          <div
            key={t.id}
            className={`px-4 py-1.5 text-xs font-bold shadow-xl border ${
              t.tone === 'success'
                ? 'bg-[#0f291c] border-[#22c55e] text-[#86efac]'
                : t.tone === 'warning' || t.tone === 'error'
                  ? 'bg-[#2c1215] border-[#ef4444] text-[#fca5a5]'
                  : 'bg-[#151822] border-white/25 text-white'
            }`}
          >
            {t.message}
          </div>
        ))}
      </div>

      {/* Real-time Online Matchmaking Overlay */}
      {mmOpen && (
        <div className="fixed inset-0 z-[78] bg-black/78 flex items-center justify-center p-4">
          <div className="w-full max-w-sm tac-panel-accent p-5 short:p-3 text-center shadow-2xl space-y-3 short:space-y-2">
            <div className="text-[10px] font-bold tracking-[0.22em] text-[#f5c400]" style={{ fontFamily: 'var(--font-tech)' }}>
              {settings.language === 'id' ? 'MATCHMAKING REAL-TIME' : 'REAL-TIME MATCHMAKING'}
            </div>
            <h3 className="text-2xl short:text-lg font-black italic text-white" style={{ fontFamily: 'var(--font-display)' }}>
              {GAME_MODES.find((m) => m.id === mmModeId)?.title || mmModeId.toUpperCase()}
            </h3>
            <div className="flex items-center justify-center gap-4 text-xs font-mono tabular-nums py-2 tac-card">
              <span>
                {settings.language === 'id' ? 'PEMAIN' : 'PLAYERS'}:{' '}
                <strong className="text-[#34d399]">
                  {mmRoom?.playerCount || 1}/{mmRoom?.maxRealPlayers || 8}
                </strong>
              </span>
              <span className="text-white/25">|</span>
              <span>
                {settings.language === 'id' ? 'MULAI' : 'START'}:{' '}
                <strong className="text-[#f5c400]">{mmCountdown}s</strong>
              </span>
            </div>
            <p className="text-[10.5px] text-white/65">
              {settings.language === 'id'
                ? 'Menunggu pemain asli di server. Slot kosong akan diisi bot AI saat waktu habis.'
                : 'Searching for live players. Remaining slots fill with AI bots when countdown ends.'}
            </p>
            <div className="flex gap-2">
              <button
                onClick={cancelMatchmaking}
                className="flex-1 h-9 short:h-8 bg-white/10 hover:bg-white/20 text-white text-xs font-bold chamfer-sm"
              >
                {settings.language === 'id' ? 'BATAL' : 'CANCEL'}
              </button>
              <button
                onClick={() => {
                  if (mmRoom && mmIsHost) void startMatchRoom(mmRoom.roomId);
                  enterMatchImmediate(mmModeId, mmRoom?.roomId || null);
                }}
                className="flex-1 h-9 short:h-8 tac-btn-primary text-xs"
              >
                {settings.language === 'id' ? 'MULAI SEKARANG' : 'START NOW'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Android Portrait Auto-Landscape helper (non-blocking, dismissible) */}
      {isPortraitMobile && !portraitPromptDismissed && (
        <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-[75] w-[min(92vw,340px)] tac-panel-accent px-3 py-2 flex items-center justify-between gap-2.5 shadow-2xl">
          <div className="min-w-0">
            <div className="text-[11px] font-black text-[#f5c400] tracking-wide">
              {settings.language === 'id' ? 'MODE LANDSCAPE' : 'LANDSCAPE MODE'}
            </div>
            <div className="text-[9.5px] text-white/65 truncate">
              {settings.language === 'id'
                ? 'Putar layar atau ketuk untuk fullscreen otomatis'
                : 'Rotate device or tap for fullscreen landscape'}
            </div>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              onClick={handleEnterLandscape}
              className="h-7 px-3 tac-btn-primary text-[10px] whitespace-nowrap"
            >
              {settings.language === 'id' ? 'PUTAR' : 'ROTATE'}
            </button>
            <button
              onClick={() => setPortraitPromptDismissed(true)}
              aria-label="Dismiss"
              className="h-7 w-7 bg-white/10 hover:bg-white/20 text-white/70 text-xs font-bold chamfer-sm"
            >
              ×
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
