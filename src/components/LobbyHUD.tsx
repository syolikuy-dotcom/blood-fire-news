import { useState } from 'react';
import {
  ShoppingBag,
  Sparkles,
  Calendar,
  ListChecks,
  Ticket,
  Trophy,
  Users,
  MessageSquare,
  Settings,
  Volume2,
  VolumeX,
  Plus,
  Coins,
  Gem,
  Shirt,
  User,
  Crosshair,
  MapPin,
  Box,
  ChevronRight,
  LogOut,
  Send,
  Search,
  UserPlus,
  Maximize2,
  X,
  Zap,
  Mail,
  Shield,
  PawPrint,
  Package,
} from 'lucide-react';
import { EMOTES, GAME_MODES, LOADOUT_PERKS, getRankInfo } from '../data/catalog';
import { audio } from '../services/audio';
import type {
  ChatMessage,
  FriendItem,
  GameModeId,
  InviteItem,
  ModalId,
  PlayerProfile,
  TeamMember,
} from '../types/game';
import { AvatarGlyph } from './Icons';

interface LobbyHUDProps {
  profile: PlayerProfile;
  selectedModeId: GameModeId;
  soundOn: boolean;
  teamSize: number;
  teamMembers: TeamMember[];
  friends: FriendItem[];
  invites: InviteItem[];
  chatMessages: ChatMessage[];
  emoteWheelOpen: boolean;
  unclaimedMailCount: number;
  onCloseEmoteWheel: () => void;
  onPlayEmote: (id: number) => void;
  onOpenProfile: () => void;
  onOpenVault: () => void;
  onOpenArmory: () => void;
  onOpenRedeem: () => void;
  onOpenModal: (m: ModalId) => void;
  onToggleSound: () => void;
  onToggleFullscreen: () => void;
  onStartMatch: () => void;
  onSetTeamSize: (n: number) => void;
  onInviteFriend: (f: FriendItem) => void;
  onAddFriendById: (id: string) => Promise<void>;
  onRespondFriendReq: (docId: string, status: 'accepted' | 'declined') => void;
  onLeaveTeam: () => void;
  onSendChat: (text: string) => Promise<void>;
  onOpenQuickLook: () => void;
}

export function LobbyHUD({
  profile,
  selectedModeId,
  soundOn,
  teamSize,
  teamMembers,
  friends,
  invites,
  chatMessages,
  emoteWheelOpen,
  unclaimedMailCount,
  onCloseEmoteWheel,
  onPlayEmote,
  onOpenProfile,
  onOpenVault,
  onOpenArmory,
  onOpenRedeem,
  onOpenModal,
  onToggleSound,
  onToggleFullscreen,
  onStartMatch,
  onSetTeamSize,
  onInviteFriend,
  onAddFriendById,
  onRespondFriendReq,
  onLeaveTeam,
  onSendChat,
  onOpenQuickLook,
}: LobbyHUDProps) {
  const [teamPickerOpen, setTeamPickerOpen] = useState(false);
  const [friendsOpen, setFriendsOpen] = useState(false);
  const [friendsTab, setFriendsTab] = useState<0 | 1 | 2>(0);
  const [friendSearch, setFriendSearch] = useState('');
  const [friendIdInput, setFriendIdInput] = useState('');
  const [chatOpen, setChatOpen] = useState(false);
  const [chatInput, setChatInput] = useState('');

  const modeDef = GAME_MODES.find((m) => m.id === selectedModeId) || GAME_MODES[0];
  const rankInfo = getRankInfo(profile.rankPoints);
  const activeLoadout = LOADOUT_PERKS.find((l) => l.id === (profile.equippedLoadout || 'armor-crate')) || LOADOUT_PERKS[0];
  const expPct = Math.min(100, (profile.exp / Math.max(100, profile.level * 100)) * 100);
  const lastChat = chatMessages[chatMessages.length - 1];

  const handleChatSend = async (e: React.FormEvent) => {
    e.preventDefault();
    const txt = chatInput.trim();
    if (!txt) return;
    setChatInput('');
    await onSendChat(txt);
  };

  const handleAddFriend = async (e: React.FormEvent) => {
    e.preventDefault();
    const id = friendIdInput.trim();
    if (!id) return;
    await onAddFriendById(id);
    setFriendIdInput('');
  };

  const acceptedFriends = friends.filter(
    (f) => f.status === 'accepted' && (!friendSearch.trim() || f.name.toLowerCase().includes(friendSearch.trim().toLowerCase())),
  );
  const pendingFriends = friends.filter((f) => f.status !== 'accepted');

  return (
    <div className="absolute inset-0 z-10 pointer-events-none">
      {/* Top-Left Player Card */}
      <div className="absolute top-2 left-2 sm:top-4 sm:left-4 short:top-1.5 short:left-2 pointer-events-auto flex flex-col items-start gap-0.5">
        <button
          onClick={() => {
            audio.click();
            onOpenProfile();
          }}
          className="flex items-center group"
        >
          <div className="w-10 h-10 sm:w-14 sm:h-14 short:w-9 short:h-9 border-2 border-[#e0202a] bg-[#0d1016] overflow-hidden shrink-0 z-10">
            <AvatarGlyph avatar={profile.avatar} look={profile.look} />
          </div>
          <div className="-ml-1 bg-[#14161c]/95 border-r-4 border-[#e0202a] pl-2.5 pr-4 py-1 short:py-0.5 min-w-[122px] sm:min-w-[178px] short:min-w-[116px] skew-tab text-left">
            <div className="flex items-center gap-1.5">
              <span className="text-xs sm:text-base short:text-xs font-black italic tracking-wide text-white truncate max-w-[100px] group-hover:text-[#f5c400] transition-colors">
                {profile.nickname}
              </span>
              {profile.role === 'admin' && (
                <span className="text-[8px] font-black bg-[#f5c400] text-black px-1 py-0.5 leading-none">
                  ADMIN
                </span>
              )}
            </div>
            <div className="flex items-center gap-1.5 mt-0.5">
              <span className="text-[9px] sm:text-[11px] short:text-[8.5px] font-black italic bg-[#f5c400] text-[#111] px-1 py-0.5 leading-none tabular-nums">
                Lv.{profile.level}
              </span>
              <div className="flex-1 h-1 sm:h-1.5 bg-white/15 overflow-hidden">
                <div className="h-full bg-white transition-all duration-300" style={{ width: `${expPct}%` }} />
              </div>
            </div>
          </div>
        </button>
        <div className="flex items-center gap-1 text-[9.5px] sm:text-[11px] short:text-[9px] font-mono tabular-nums pl-0.5">
          <span className="text-white/65">ID:{profile.playerId}</span>
          <span className="text-white/30">·</span>
          <span className="font-bold" style={{ color: rankInfo.tier.color }}>
            {profile.rank}
          </span>
          {profile.guild && (
            <>
              <span className="text-white/30">·</span>
              <span className="text-[#f5c400] font-bold">[{profile.guild.tag}]</span>
            </>
          )}
        </div>
      </div>

      {/* Top Center-Right Balances */}
      <div className="hidden sm:flex items-center gap-1.5 absolute top-3.5 short:top-1.5 left-[265px] lg:left-[285px] short:left-[182px] pointer-events-auto">
        <button
          onClick={() => {
            audio.click();
            onOpenModal('topup');
          }}
          className="h-8 short:h-7 px-2.5 short:px-2 bg-[#14161c]/95 border border-white/15 hover:border-[#f5c400] flex items-center gap-1.5 text-xs short:text-[10.5px] font-bold tabular-nums transition-colors"
        >
          <Coins className="w-3.5 h-3.5 text-[#f5c400]" />
          <span>{profile.gold.toLocaleString('id-ID')}</span>
          <Plus className="w-3 h-3 text-white/60" />
        </button>
        <button
          onClick={() => {
            audio.click();
            onOpenModal('topup');
          }}
          className="h-8 short:h-7 px-2.5 short:px-2 bg-[#14161c]/95 border border-white/15 hover:border-[#c084fc] flex items-center gap-1.5 text-xs short:text-[10.5px] font-bold tabular-nums transition-colors"
        >
          <Gem className="w-3.5 h-3.5 text-[#c084fc]" />
          <span>{profile.ruby.toLocaleString('id-ID')}</span>
          <Plus className="w-3 h-3 text-white/60" />
        </button>
      </div>

      {/* Top-Right Utility Bar */}
      <div className="absolute top-2 right-2 sm:top-4 sm:right-4 short:top-1.5 short:right-2 pointer-events-auto flex items-center bg-[#14161c]/95 border-t-2 border-[#e0202a] px-2.5 sm:px-4 short:px-2 h-8 sm:h-9 short:h-7 gap-2.5 sm:gap-3.5 short:gap-2 skew-tab-r">
        <button
          onClick={() => {
            audio.click();
            onOpenModal('mail');
          }}
          aria-label="Kotak Pesan"
          className="relative text-white/85 hover:text-[#f5c400] transition-colors"
          title="Kotak Pesan"
        >
          <Mail className="w-4 h-4" />
          {unclaimedMailCount > 0 && (
            <span className="absolute -top-1.5 -right-2 min-w-[14px] h-[14px] px-0.5 bg-[#e0202a] text-white text-[9px] font-black leading-[14px] text-center tabular-nums">
              {unclaimedMailCount}
            </span>
          )}
        </button>
        <button
          onClick={() => {
            audio.click();
            onOpenModal('leaderboard');
          }}
          aria-label="Leaderboard"
          className="text-white/85 hover:text-[#f5c400] transition-colors"
          title="Leaderboard"
        >
          <Trophy className="w-4 h-4" />
        </button>
        <button
          onClick={() => {
            audio.click();
            setFriendsOpen(true);
          }}
          aria-label="Teman"
          className="text-white/85 hover:text-[#f5c400] transition-colors"
        >
          <Users className="w-4 h-4" />
        </button>
        <button
          onClick={() => {
            audio.click();
            setChatOpen((v) => !v);
          }}
          aria-label="Chat Global"
          className="text-white/85 hover:text-[#f5c400] transition-colors"
        >
          <MessageSquare className="w-4 h-4" />
        </button>
        <button
          onClick={() => {
            onToggleSound();
          }}
          aria-label="Suara"
          className="text-white/85 hover:text-[#f5c400] transition-colors"
        >
          {soundOn ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4 text-white/45" />}
        </button>
        <button
          onClick={onToggleFullscreen}
          aria-label="Layar Penuh"
          className="hidden sm:block text-white/85 hover:text-[#f5c400] transition-colors"
        >
          <Maximize2 className="w-4 h-4" />
        </button>
        <button
          onClick={() => {
            audio.click();
            onOpenModal('settings');
          }}
          aria-label="Pengaturan"
          className="text-white/85 hover:text-[#f5c400] transition-colors"
        >
          <Settings className="w-4 h-4" />
        </button>
      </div>

      {/* Left Vertical Action Rail (2-column compact grid on Android landscape so all 7 buttons are visible!) */}
      <div className="absolute left-2 sm:left-4 short:left-2 top-[96px] sm:top-[116px] short:top-[60px] pointer-events-auto flex flex-col short:grid short:grid-cols-2 gap-1.5 sm:gap-2 short:gap-1 w-[132px] sm:w-[152px] short:w-[228px]">
        {[
          { label: 'SHOP', icon: ShoppingBag, gold: false, action: () => onOpenModal('shop') },
          { label: 'ROYALE', fullLabel: 'LUCK ROYALE', icon: Sparkles, gold: true, action: () => onOpenModal('luckRoyale') },
          { label: 'EVENT', icon: Calendar, gold: false, action: () => onOpenModal('event') },
          { label: 'MISI', icon: ListChecks, gold: false, action: () => onOpenModal('misi') },
          { label: 'GUILD', icon: Shield, gold: false, action: () => onOpenModal('guild') },
          { label: 'REDEEM', icon: Ticket, gold: true, action: onOpenRedeem },
          { label: 'RANKED', icon: Trophy, gold: true, action: () => onOpenModal('modes') },
        ].map((btn) => {
          const Icon = btn.icon;
          return (
            <button
              key={btn.label}
              onClick={() => {
                audio.click();
                btn.action();
              }}
              className={`h-8 sm:h-10 short:h-7 px-2.5 short:px-2 flex items-center gap-2 short:gap-1.5 bg-[#14161c]/95 hover:bg-[#1e222b] border-r-4 short:border-r-2 ${
                btn.gold ? 'border-[#f5c400]' : 'border-[#e0202a]'
              } skew-tab text-left transition-colors`}
            >
              <Icon className={`w-3.5 h-3.5 sm:w-4 sm:h-4 short:w-3 short:h-3 shrink-0 ${btn.gold ? 'text-[#f5c400]' : 'text-white/90'}`} />
              <span className="text-[11px] sm:text-xs short:text-[10px] font-black italic tracking-wide whitespace-nowrap truncate">
                <span className="short:hidden">{btn.fullLabel || btn.label}</span>
                <span className="hidden short:inline">{btn.label}</span>
              </span>
            </button>
          );
        })}
      </div>

      {/* Mobile Currency Row (compact under utility bar) */}
      <div className="flex sm:hidden items-center gap-1.5 absolute top-[54px] right-3 pointer-events-auto">
        <button
          onClick={() => onOpenModal('topup')}
          className="h-7 px-2 bg-[#14161c]/90 border border-white/15 flex items-center gap-1 text-[11px] font-bold tabular-nums"
        >
          <Coins className="w-3.5 h-3.5 text-[#f5c400]" />
          <span>{profile.gold.toLocaleString('id-ID')}</span>
        </button>
        <button
          onClick={() => onOpenModal('topup')}
          className="h-7 px-2 bg-[#14161c]/90 border border-white/15 flex items-center gap-1 text-[11px] font-bold tabular-nums"
        >
          <Gem className="w-3.5 h-3.5 text-[#c084fc]" />
          <span>{profile.ruby.toLocaleString('id-ID')}</span>
        </button>
      </div>

      {/* Right Side Tab to Open Friends */}
      {!friendsOpen && (
        <button
          onClick={() => {
            audio.click();
            setFriendsOpen(true);
          }}
          aria-label="Buka panel teman"
          className="absolute right-0 top-[40%] -translate-y-1/2 pointer-events-auto h-14 w-7 bg-[#f5c400] hover:bg-[#ffd22b] text-[#111] flex items-center justify-center transition-colors"
          style={{ clipPath: 'polygon(0 14%, 100% 0, 100% 100%, 0 86%)' }}
        >
          <Users className="w-4 h-4" />
        </button>
      )}

      {/* Subtle Bottom Center Prompt for 3D Emote (desktop only) */}
      <div className="hidden md:block short:hidden absolute bottom-[64px] left-1/2 -translate-x-1/2 text-[11px] text-white/55 tracking-wide pointer-events-none whitespace-nowrap">
        Geser untuk putar karakter · Ketuk karakter untuk Emote
      </div>

      {/* Bottom-Left Chat Line & Main Navigation */}
      <div className="absolute bottom-2 left-2 sm:bottom-4 sm:left-4 short:bottom-1.5 short:left-2 pointer-events-auto flex flex-col gap-1.5 short:gap-1 w-[calc(100%-212px)] sm:w-[calc(100%-270px)] short:w-[calc(100%-224px)] max-w-[490px] short:max-w-[390px]">
        <button
          onClick={() => {
            audio.click();
            setChatOpen((v) => !v);
          }}
          className="flex items-center gap-2 h-7 sm:h-8 short:h-6 px-2.5 bg-[#1a1c24]/92 hover:bg-[#232732] border border-white/10 text-left skew-tab w-full"
        >
          <MessageSquare className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-[#f5c400] shrink-0" />
          <span className="text-[10.5px] sm:text-xs short:text-[10px] text-white/80 truncate">
            {lastChat ? `${lastChat.name}: ${lastChat.msg}` : 'Chat global: ketuk untuk membuka'}
          </span>
        </button>

        <div className="flex items-center h-10 sm:h-11 short:h-8 bg-[#14161c]/95 border-r-4 border-[#e0202a] skew-tab divide-x divide-white/15 overflow-hidden">
          <button
            onClick={() => {
              audio.click();
              onOpenVault();
            }}
            className="flex-1 h-full flex items-center justify-center gap-1 hover:bg-white/10 transition-colors px-1 min-w-0"
            title="Vault"
          >
            <Shirt className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-white shrink-0" />
            <span className="hidden sm:inline text-[10.5px] short:text-[9.5px] font-black italic tracking-wide whitespace-nowrap">VAULT</span>
          </button>
          <button
            onClick={() => {
              audio.click();
              onOpenQuickLook();
            }}
            className="flex-1 h-full flex items-center justify-center gap-1 hover:bg-white/10 transition-colors px-1 min-w-0"
            title="Karakter"
          >
            <User className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-white shrink-0" />
            <span className="hidden md:inline short:hidden text-[10.5px] font-black italic tracking-wide whitespace-nowrap">KARAKTER</span>
          </button>
          <button
            onClick={() => {
              audio.click();
              onOpenModal('pet');
            }}
            className="flex-1 h-full flex items-center justify-center gap-1 hover:bg-white/10 transition-colors px-1 min-w-0"
            title="Pet Companion"
          >
            <PawPrint className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#f5c400] shrink-0" />
            <span className="hidden sm:inline text-[10.5px] short:text-[9.5px] font-black italic tracking-wide whitespace-nowrap">PET</span>
          </button>
          <button
            onClick={() => {
              audio.click();
              onOpenArmory();
            }}
            className="flex-1 h-full flex items-center justify-center gap-1 hover:bg-white/10 transition-colors px-1 min-w-0"
            title="Senjata"
          >
            <Crosshair className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-white shrink-0" />
            <span className="hidden sm:inline text-[10.5px] short:text-[9.5px] font-black italic tracking-wide whitespace-nowrap">SENJATA</span>
          </button>
          <button
            onClick={() => {
              audio.click();
              onOpenModal('operators');
            }}
            className="flex-1 h-full flex items-center justify-center gap-1 hover:bg-white/10 transition-colors px-1 min-w-0"
            title="Skill Operator"
          >
            <Zap className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#f5c400] shrink-0" />
            <span className="hidden sm:inline text-[10.5px] short:text-[9.5px] font-black italic tracking-wide whitespace-nowrap">SKILL</span>
          </button>
        </div>
      </div>

      {/* Bottom-Right Mode Selector & MULAI CTA */}
      <div className="absolute bottom-2 right-2 sm:bottom-4 sm:right-4 short:bottom-1.5 short:right-2 pointer-events-auto flex flex-col gap-1.5 short:gap-1 w-[192px] sm:w-[242px] short:w-[196px]">
        <div className="flex items-center justify-end gap-1.5">
          <button
            onClick={() => {
              audio.click();
              onOpenModal('loadout');
            }}
            className="h-7 px-2.5 bg-[#14161c]/95 border border-white/15 hover:border-[#f5c400] flex items-center gap-1.5 text-[10px] font-black tracking-wide transition-colors"
            title="Pilih Loadout Taktis"
          >
            <Package className="w-3.5 h-3.5 shrink-0" style={{ color: activeLoadout.color }} />
            <span className="text-white/70">LOADOUT:</span>
            <span style={{ color: activeLoadout.color }}>{activeLoadout.shortTag}</span>
          </button>
          {teamSize > 1 && (
            <button
              onClick={() => {
                audio.click();
                onLeaveTeam();
              }}
              className="h-7 px-2.5 bg-[#14161c]/95 border border-white/20 hover:border-[#e0202a] flex items-center gap-1 text-[10px] font-bold text-white/80 hover:text-white shrink-0"
            >
              <LogOut className="w-3 h-3" />
              <span>{teamMembers.length + 1}/{teamSize}</span>
            </button>
          )}
        </div>

        <div className="relative">
          {teamPickerOpen && (
            <div className="absolute bottom-full mb-1.5 right-0 w-full bg-[#14161c] border border-white/20 shadow-2xl z-30">
              {[
                { label: 'Solo', n: 1 },
                { label: 'Duo', n: 2 },
                { label: 'Trio', n: 3 },
                { label: 'Squad', n: 4 },
                { label: 'Regu', n: 5 },
              ].map((s) => (
                <button
                  key={s.n}
                  onClick={() => {
                    audio.click();
                    onSetTeamSize(s.n);
                    setTeamPickerOpen(false);
                    if (s.n > 1) setFriendsOpen(true);
                  }}
                  className={`w-full h-9 px-3 flex items-center justify-between text-xs font-bold border-b border-white/10 last:border-b-0 ${
                    teamSize === s.n ? 'bg-[#f5c400] text-[#111]' : 'text-white hover:bg-white/10'
                  }`}
                >
                  <span>{s.label}</span>
                  <span className="tabular-nums opacity-75">{s.n} orang</span>
                </button>
              ))}
            </div>
          )}

          <div
            onClick={() => {
              audio.click();
              onOpenModal('modes');
            }}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => e.key === 'Enter' && onOpenModal('modes')}
            className="h-10 sm:h-12 short:h-9 px-2.5 bg-[#14161c]/95 border-l-4 border-[#e0202a] flex items-center justify-between gap-2 cursor-pointer hover:bg-[#1e222b] transition-colors"
          >
            <div className="min-w-0">
              <div className="text-[11px] sm:text-sm short:text-[11px] font-black italic tracking-wide text-white truncate">
                {modeDef.title}
              </div>
              <div className="flex items-center gap-1 text-[10px] sm:text-[11px] short:text-[9px] text-white/65 truncate">
                <MapPin className="w-3 h-3 shrink-0 text-[#f5c400]" />
                <span className="truncate">{modeDef.subtitle}</span>
              </div>
            </div>
            <button
              onClick={(e) => {
                e.stopPropagation();
                audio.click();
                setTeamPickerOpen((v) => !v);
              }}
              className="h-7 sm:h-8 short:h-6 px-2 bg-white/10 hover:bg-[#f5c400] hover:text-[#111] flex items-center gap-1 text-[11px] short:text-[10px] font-black tabular-nums transition-colors shrink-0"
              title="Ukuran Tim"
            >
              <User className="w-3 h-3" />
              <span>{teamSize}</span>
            </button>
          </div>
        </div>

        <div className="flex gap-1.5 h-10 sm:h-12 short:h-9">
          <button
            onClick={() => {
              audio.click();
              onOpenVault();
            }}
            aria-label="Lemari Vault"
            className="w-10 sm:w-12 short:w-9 h-full bg-[#14161c]/95 border border-white/15 hover:border-[#f5c400] flex items-center justify-center shrink-0 transition-colors"
          >
            <Box className="w-4 h-4 sm:w-5 sm:h-5 text-[#f5c400]" />
          </button>
          <button
            onClick={() => {
              audio.unlock();
              audio.matchStart();
              onStartMatch();
            }}
            className="flex-1 h-full bg-gradient-to-b from-[#ffd426] to-[#eda000] hover:from-[#ffe055] hover:to-[#ffb314] text-[#111216] font-black italic text-lg sm:text-2xl short:text-base tracking-wider skew-tab-r transition-colors shadow-lg"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            MULAI
          </button>
        </div>
      </div>

      {/* Radial Emote Wheel */}
      {emoteWheelOpen && (
        <div
          className="absolute inset-0 z-30 pointer-events-auto flex items-center justify-center"
          onClick={onCloseEmoteWheel}
        >
          <div className="relative w-60 h-60 sm:w-72 sm:h-72 short:w-52 short:h-52" onClick={(e) => e.stopPropagation()}>
            <svg viewBox="-110 -110 220 220" className="w-full h-full drop-shadow-2xl">
              {EMOTES.map((em, i) => {
                const R1 = 36;
                const R2 = 104;
                const a1 = ((i * 45 - 22.5) * Math.PI) / 180;
                const a2 = ((i * 45 + 22.5) * Math.PI) / 180;
                const am = ((i * 45) * Math.PI) / 180;
                const p = (r: number, a: number) => `${(r * Math.sin(a)).toFixed(1)},${(-r * Math.cos(a)).toFixed(1)}`;
                const d = `M${p(R2, a1)} A${R2} ${R2} 0 0 1 ${p(R2, a2)} L${p(R1, a2)} A${R1} ${R1} 0 0 0 ${p(R1, a1)}Z`;
                const tx = (72 * Math.sin(am)).toFixed(1);
                const ty = (-72 * Math.cos(am) + 4).toFixed(1);
                return (
                  <g
                    key={em.id}
                    className="cursor-pointer group"
                    onClick={() => {
                      audio.click(860);
                      onPlayEmote(em.id);
                    }}
                  >
                    <path
                      d={d}
                      fill="rgba(16,18,24,0.92)"
                      stroke="rgba(245,196,0,0.42)"
                      strokeWidth="1.2"
                      className="group-hover:fill-[#f5c400] transition-colors"
                    />
                    <text
                      x={tx}
                      y={ty}
                      textAnchor="middle"
                      className="fill-white group-hover:fill-[#111] font-bold italic text-[9px] pointer-events-none select-none"
                    >
                      {em.name}
                    </text>
                  </g>
                );
              })}
            </svg>
            <button
              onClick={onCloseEmoteWheel}
              className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-14 h-14 rounded-full bg-[#14161c] border border-white/25 text-white flex items-center justify-center hover:border-[#e0202a]"
              aria-label="Tutup emote"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>
      )}

      {/* Friends & Team Drawer (full safe height on Android landscape!) */}
      {friendsOpen && (
        <div className="absolute right-0 top-12 sm:top-14 short:top-9 bottom-28 sm:bottom-32 short:bottom-1.5 w-[264px] sm:w-[300px] short:w-[260px] bg-[#0b0d12]/97 border-l-2 border-[#f5c400] pointer-events-auto z-40 flex flex-col shadow-2xl">
          <button
            onClick={() => setFriendsOpen(false)}
            aria-label="Tutup panel teman"
            className="absolute -left-7 top-1/2 -translate-y-1/2 w-7 h-16 bg-[#f5c400] text-[#111] flex items-center justify-center"
            style={{ clipPath: 'polygon(100% 0, 100% 100%, 0 85%, 0 15%)' }}
          >
            <ChevronRight className="w-4 h-4" />
          </button>

          <div className="p-3 border-b border-white/10">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-black italic tracking-wider text-[#f5c400]">TEMAN & TIM</span>
              <span className="text-[11px] text-white/60 tabular-nums">
                Tim {teamMembers.length + 1}/{teamSize}
              </span>
            </div>
            <div className="flex gap-1 bg-white/5 p-0.5">
              {[
                { idx: 0 as const, label: 'Daftar' },
                { idx: 1 as const, label: 'Tambah' },
                { idx: 2 as const, label: 'Riwayat' },
              ].map((t) => (
                <button
                  key={t.idx}
                  onClick={() => setFriendsTab(t.idx)}
                  className={`flex-1 h-7 text-[11px] font-bold transition-colors ${
                    friendsTab === t.idx ? 'bg-[#f5c400] text-[#111]' : 'text-white/70 hover:text-white'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex-1 overflow-y-auto p-3 space-y-2">
            {friendsTab === 0 && (
              <>
                <div className="flex items-center bg-[#181b24] border border-white/15 px-2.5 h-8 mb-2">
                  <Search className="w-3.5 h-3.5 text-white/45 mr-2 shrink-0" />
                  <input
                    value={friendSearch}
                    onChange={(e) => setFriendSearch(e.target.value)}
                    placeholder="Cari nickname..."
                    className="bg-transparent outline-none text-xs text-white w-full placeholder:text-white/40"
                  />
                </div>
                {acceptedFriends.map((f) => {
                  const inTeam = teamMembers.some((m) => m.uid === f.uid);
                  const full = teamMembers.length >= teamSize - 1;
                  return (
                    <div key={f.uid} className="flex items-center gap-2.5 p-2 bg-[#161922] border border-white/10">
                      <div className="w-8 h-8 bg-[#222734] flex items-center justify-center text-xs font-black text-[#f5c400] shrink-0">
                        {f.name[0]?.toUpperCase()}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="text-xs font-bold truncate">{f.name}</div>
                        <div className="text-[10px] text-white/50 font-mono tabular-nums">ID: {f.playerId}</div>
                      </div>
                      <button
                        disabled={inTeam || full || teamSize < 2}
                        onClick={() => {
                          audio.click();
                          onInviteFriend(f);
                        }}
                        className="h-7 px-2.5 text-[11px] font-black bg-[#f5c400] text-[#111] disabled:opacity-35"
                      >
                        {inTeam ? 'TIM' : '+'}
                      </button>
                    </div>
                  );
                })}
                {teamSize < 2 && (
                  <p className="text-[11px] text-white/50 pt-1">
                    Ubah ukuran tim ke Duo/Squad di kanan bawah untuk mengundang teman ke lobi 3D.
                  </p>
                )}
              </>
            )}

            {friendsTab === 1 && (
              <>
                <form onSubmit={handleAddFriend} className="flex gap-1.5 mb-3">
                  <input
                    value={friendIdInput}
                    onChange={(e) => setFriendIdInput(e.target.value)}
                    placeholder="ID Pemain teman..."
                    inputMode="numeric"
                    className="flex-1 h-8 px-2.5 bg-[#181b24] border border-white/15 text-xs outline-none"
                  />
                  <button type="submit" className="h-8 px-3 bg-[#f5c400] text-[#111] text-xs font-black flex items-center gap-1">
                    <UserPlus className="w-3.5 h-3.5" />
                  </button>
                </form>
                {pendingFriends.length === 0 ? (
                  <p className="text-xs text-white/50 text-center py-4">Tidak ada permintaan teman.</p>
                ) : (
                  pendingFriends.map((r) => (
                    <div key={r.uid} className="flex items-center justify-between p-2 bg-[#161922] border border-white/10">
                      <span className="text-xs font-bold truncate">{r.name}</span>
                      {r.status === 'pending-in' && r.docId ? (
                        <div className="flex gap-1">
                          <button
                            onClick={() => onRespondFriendReq(r.docId!, 'accepted')}
                            className="px-2 py-1 text-[10px] font-bold bg-[#22c55e] text-black"
                          >
                            OK
                          </button>
                          <button
                            onClick={() => onRespondFriendReq(r.docId!, 'declined')}
                            className="px-2 py-1 text-[10px] font-bold bg-[#ef4444] text-white"
                          >
                            X
                          </button>
                        </div>
                      ) : (
                        <span className="text-[10px] text-white/50">Menunggu</span>
                      )}
                    </div>
                  ))
                )}
              </>
            )}

            {friendsTab === 2 && (
              <>
                {invites.length === 0 ? (
                  <p className="text-xs text-white/50 text-center py-4">Belum ada riwayat undangan.</p>
                ) : (
                  invites.slice(0, 12).map((inv) => (
                    <div key={inv.id} className="p-2 bg-[#161922] border border-white/10 text-xs">
                      <div className="font-bold">{inv.direction === 'out' ? inv.toName : inv.fromName}</div>
                      <div className="text-[10px] text-white/55">
                        {inv.direction === 'out' ? 'Kamu mengundang' : 'Mengundangmu'} · {inv.status}
                      </div>
                    </div>
                  ))
                )}
              </>
            )}
          </div>
        </div>
      )}

      {/* Global Chat Drawer (safe height on Android landscape!) */}
      {chatOpen && (
        <div className="absolute left-2 sm:left-4 bottom-20 sm:bottom-24 short:top-9 short:bottom-[64px] w-[min(92vw,340px)] h-[240px] short:h-auto bg-[#0b0e14]/97 border border-white/20 pointer-events-auto z-40 flex flex-col shadow-2xl">
          <div className="h-9 px-3 bg-[#151822] flex items-center justify-between border-b border-white/10">
            <span className="text-xs font-black tracking-wider text-[#f5c400]">CHAT GLOBAL</span>
            <button onClick={() => setChatOpen(false)} aria-label="Tutup chat" className="text-white/60 hover:text-white">
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="flex-1 overflow-y-auto p-3 space-y-2.5">
            {chatMessages.map((m) => (
              <div key={m.id} className="flex items-start gap-2">
                <div className="w-7 h-7 shrink-0 border border-white/15 overflow-hidden bg-black">
                  <AvatarGlyph avatar={m.avatar} look={m.look} />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="text-[11px] font-bold text-[#f5c400] truncate">{m.name}</div>
                  <div className="text-xs text-white/90 break-words leading-snug">{m.msg}</div>
                </div>
              </div>
            ))}
          </div>
          <form onSubmit={handleChatSend} className="p-2 bg-[#151822] flex gap-1.5 border-t border-white/10">
            <input
              value={chatInput}
              maxLength={140}
              onChange={(e) => setChatInput(e.target.value)}
              placeholder="Ketik pesan..."
              className="flex-1 h-8 px-2.5 bg-[#0c0e13] border border-white/15 text-xs text-white outline-none focus:border-[#f5c400]"
            />
            <button type="submit" className="h-8 px-3 bg-[#f5c400] hover:bg-[#ffd22b] text-[#111] flex items-center justify-center">
              <Send className="w-3.5 h-3.5" />
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
