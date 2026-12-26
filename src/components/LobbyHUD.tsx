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
import { getT } from '../services/i18n';
import { isVerifiedAdminSession } from '../services/storage';
import type {
  ChatMessage,
  FriendItem,
  GameModeId,
  InviteItem,
  LanguageId,
  ModalId,
  PlayerProfile,
  TeamMember,
} from '../types/game';
import { AvatarGlyph } from './Icons';

interface LobbyHUDProps {
  profile: PlayerProfile;
  lang?: LanguageId;
  selectedModeId: GameModeId;
  soundOn: boolean;
  teamSize: number;
  teamMembers: TeamMember[];
  friends: FriendItem[];
  invites: InviteItem[];
  chatMessages: ChatMessage[];
  emoteWheelOpen: boolean;
  unclaimedMailCount: number;
  claimableMissionCount?: number;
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
  lang = 'en',
  selectedModeId,
  soundOn,
  teamSize,
  teamMembers,
  friends,
  invites,
  chatMessages,
  emoteWheelOpen,
  unclaimedMailCount,
  claimableMissionCount = 0,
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
  const t = getT(lang);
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
    <div className="absolute inset-0 z-10 pointer-events-none safe-pad overflow-hidden">
      {/* Unified Non-Overlapping Top Header Row */}
      <div className="absolute top-0 inset-x-0 flex items-start justify-between gap-2 px-2 sm:px-4 short:px-2 pt-2 sm:pt-3.5 short:pt-1.5 pointer-events-none">
        {/* Left: Operator Banner + ID/Rank */}
        <div className="pointer-events-auto flex flex-col items-start gap-0.5 min-w-0 shrink">
          <button
            onClick={() => {
              audio.click();
              onOpenProfile();
            }}
            className="flex items-center group max-w-full"
          >
            <div className="w-10 h-10 sm:w-13 sm:h-13 short:w-8 short:h-8 border-2 border-[#f5c400]/80 bg-[#0b0f17] overflow-hidden shrink-0 z-10 chamfer-sm shadow-lg">
              <AvatarGlyph avatar={profile.avatar} look={profile.look} />
            </div>
            <div className="-ml-1 tac-panel pl-2.5 pr-3.5 sm:pr-4 py-1 short:py-0.5 min-w-[106px] sm:min-w-[168px] short:min-w-[100px] max-w-[175px] sm:max-w-[230px] skew-tab text-left">
              <div className="flex items-center gap-1.5 min-w-0">
                <span
                  className="text-xs sm:text-sm short:text-[11px] font-extrabold italic tracking-wide text-white truncate group-hover:text-[#f5c400] transition-colors"
                  style={{ fontFamily: 'var(--font-tech)' }}
                >
                  {profile.nickname}
                </span>
                {(profile.role === 'admin' || isVerifiedAdminSession() || profile.email?.toLowerCase() === 'saominaja@gmail.com') && (
                  <span className="text-[8px] font-black bg-[#f5c400] text-black px-1 py-0.5 leading-none shrink-0">
                    ADM
                  </span>
                )}
              </div>
              <div className="flex items-center gap-1.5 mt-0.5">
                <span className="text-[9px] sm:text-[10px] short:text-[8px] font-black italic bg-[#f5c400] text-[#0d0f14] px-1 py-0.5 leading-none tabular-nums font-mono shrink-0">
                  Lv.{profile.level}
                </span>
                <div className="flex-1 h-1 sm:h-1.5 bg-white/15 overflow-hidden min-w-[44px]">
                  <div className="h-full bg-gradient-to-r from-[#f5c400] to-white transition-all duration-300" style={{ width: `${expPct}%` }} />
                </div>
              </div>
            </div>
          </button>
          <div className="flex items-center gap-1 text-[9px] sm:text-[10.5px] short:text-[8.5px] font-mono tabular-nums pl-0.5 whitespace-nowrap">
            <span className="text-white/60">ID {profile.playerId}</span>
            <span className="text-white/25">·</span>
            <span className="font-bold" style={{ color: rankInfo.tier.color }}>
              {profile.rank}
            </span>
            {profile.guild && (
              <>
                <span className="text-white/25">·</span>
                <span className="text-[#f5c400] font-bold">[{profile.guild.tag}]</span>
              </>
            )}
          </div>
        </div>

        {/* Center/Right: Currencies + Utility Rail grouped safely */}
        <div className="flex items-center gap-1.5 sm:gap-2.5 short:gap-1.5 shrink-0">
          <div className="hidden sm:flex items-center gap-1.5 pointer-events-auto">
            <button
              onClick={() => {
                audio.click();
                onOpenModal('topup');
              }}
              className="h-8 short:h-7 px-2.5 short:px-2 tac-card hover:border-[#f5c400] flex items-center gap-1.5 text-xs short:text-[10px] font-bold tabular-nums font-mono transition-colors whitespace-nowrap"
            >
              <Coins className="w-3.5 h-3.5 text-[#f5c400] shrink-0" />
              <span>{profile.gold.toLocaleString('en-US')}</span>
              <Plus className="w-3 h-3 text-white/50 shrink-0" />
            </button>
            <button
              onClick={() => {
                audio.click();
                onOpenModal('topup');
              }}
              className="h-8 short:h-7 px-2.5 short:px-2 tac-card hover:border-[#c084fc] flex items-center gap-1.5 text-xs short:text-[10px] font-bold tabular-nums font-mono transition-colors whitespace-nowrap"
            >
              <Gem className="w-3.5 h-3.5 text-[#c084fc] shrink-0" />
              <span>{profile.ruby.toLocaleString('en-US')}</span>
              <Plus className="w-3 h-3 text-white/50 shrink-0" />
            </button>
          </div>

          <div className="pointer-events-auto flex items-center tac-panel px-2 sm:px-3.5 short:px-2 h-8 sm:h-9 short:h-7 gap-2 sm:gap-3 short:gap-1.5 skew-tab-r">
            <button
              onClick={() => {
                audio.click();
                onOpenModal('mail');
              }}
              aria-label={t.mailTitle}
              className="relative p-0.5 text-white/85 hover:text-[#f5c400] transition-colors"
              title={t.mailTitle}
            >
              <Mail className="w-4 h-4 short:w-3.5 short:h-3.5" />
              {unclaimedMailCount > 0 && (
                <span className="absolute -top-1 -right-1.5 min-w-[14px] h-[14px] px-0.5 bg-[#e0202a] text-white text-[8.5px] font-black leading-[14px] text-center tabular-nums">
                  {unclaimedMailCount}
                </span>
              )}
            </button>
            <button
              onClick={() => {
                audio.click();
                onOpenModal('leaderboard');
              }}
              aria-label={t.leaderboardTitle}
              className="p-0.5 text-white/85 hover:text-[#f5c400] transition-colors"
              title={t.leaderboardTitle}
            >
              <Trophy className="w-4 h-4 short:w-3.5 short:h-3.5" />
            </button>
            <button
              onClick={() => {
                audio.click();
                setFriendsOpen(true);
              }}
              aria-label={t.friendsTeam}
              className="p-0.5 text-white/85 hover:text-[#f5c400] transition-colors"
            >
              <Users className="w-4 h-4 short:w-3.5 short:h-3.5" />
            </button>
            <button
              onClick={() => {
                audio.click();
                setChatOpen((v) => !v);
              }}
              aria-label={t.globalChat}
              className="p-0.5 text-white/85 hover:text-[#f5c400] transition-colors"
            >
              <MessageSquare className="w-4 h-4 short:w-3.5 short:h-3.5" />
            </button>
            <button
              onClick={() => onToggleSound()}
              aria-label={t.audio}
              className="p-0.5 text-white/85 hover:text-[#f5c400] transition-colors"
            >
              {soundOn ? <Volume2 className="w-4 h-4 short:w-3.5 short:h-3.5" /> : <VolumeX className="w-4 h-4 short:w-3.5 short:h-3.5 text-white/45" />}
            </button>
            <button
              onClick={onToggleFullscreen}
              aria-label="Fullscreen"
              className="hidden sm:block p-0.5 text-white/85 hover:text-[#f5c400] transition-colors"
            >
              <Maximize2 className="w-4 h-4 short:w-3.5 short:h-3.5" />
            </button>
            <button
              onClick={() => {
                audio.click();
                onOpenModal('settings');
              }}
              aria-label={t.settings}
              className="p-0.5 text-white/85 hover:text-[#f5c400] transition-colors"
            >
              <Settings className="w-4 h-4 short:w-3.5 short:h-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Left Vertical Action Rail (sleek 2-col grid on Android landscape) */}
      <div className="absolute left-[max(0.5rem,var(--safe-l))] sm:left-4 short:left-[max(0.5rem,var(--safe-l))] top-[max(5.75rem,calc(var(--safe-t)+4.5rem))] sm:top-[110px] short:top-[max(3.5rem,calc(var(--safe-t)+2.75rem))] pointer-events-auto flex flex-col short:grid short:grid-cols-2 gap-1.5 sm:gap-2 short:gap-1 w-[132px] sm:w-[154px] short:w-[216px]">
        {[
          { label: t.shop, icon: ShoppingBag, gold: false, badge: 0, action: () => onOpenModal('shop') },
          { label: t.royaleShort, fullLabel: t.luckRoyale, icon: Sparkles, gold: true, badge: 0, action: () => onOpenModal('luckRoyale') },
          { label: t.events, icon: Calendar, gold: false, badge: 0, action: () => onOpenModal('event') },
          { label: t.missions, icon: ListChecks, gold: false, badge: claimableMissionCount, action: () => onOpenModal('misi') },
          { label: t.guild, icon: Shield, gold: false, badge: 0, action: () => onOpenModal('guild') },
          { label: t.redeem, icon: Ticket, gold: true, badge: 0, action: onOpenRedeem },
          { label: t.ranked, icon: Trophy, gold: true, badge: 0, action: () => onOpenModal('modes') },
        ].map((btn) => {
          const Icon = btn.icon;
          return (
            <button
              key={btn.label}
              onClick={() => {
                audio.click();
                btn.action();
              }}
              className={`relative h-8 sm:h-10 short:h-7 px-2.5 short:px-2 flex items-center justify-between gap-1.5 tac-panel hover:bg-[#1e2636] active:scale-[0.98] ${
                btn.gold ? 'border-r-2 border-r-[#f5c400]' : 'border-r-2 border-r-[#e0202a]'
              } skew-tab text-left transition-all`}
            >
              <span className="flex items-center gap-2 short:gap-1.5 min-w-0">
                <Icon className={`w-3.5 h-3.5 sm:w-4 sm:h-4 short:w-3 short:h-3 shrink-0 ${btn.gold ? 'text-[#f5c400]' : 'text-white/90'}`} />
                <span
                  className="text-[11px] sm:text-xs short:text-[10px] font-bold italic tracking-[0.07em] whitespace-nowrap truncate"
                  style={{ fontFamily: 'var(--font-tech)' }}
                >
                  <span className="short:hidden">{btn.fullLabel || btn.label}</span>
                  <span className="hidden short:inline">{btn.label}</span>
                </span>
              </span>
              {btn.badge > 0 && (
                <span className="mr-1 min-w-[15px] h-[15px] px-1 bg-[#e0202a] text-white text-[8.5px] font-black leading-[15px] text-center tabular-nums shrink-0 chamfer-sm">
                  {btn.badge}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Mobile Currency Row */}
      <div className="flex sm:hidden items-center gap-1.5 absolute top-[max(3.375rem,calc(var(--safe-t)+2.75rem))] right-[max(0.75rem,var(--safe-r))] pointer-events-auto">
        <button
          onClick={() => onOpenModal('topup')}
          className="h-7 px-2 tac-card flex items-center gap-1 text-[11px] font-bold tabular-nums font-mono"
        >
          <Coins className="w-3.5 h-3.5 text-[#f5c400]" />
          <span>{profile.gold.toLocaleString('en-US')}</span>
        </button>
        <button
          onClick={() => onOpenModal('topup')}
          className="h-7 px-2 tac-card flex items-center gap-1 text-[11px] font-bold tabular-nums font-mono"
        >
          <Gem className="w-3.5 h-3.5 text-[#c084fc]" />
          <span>{profile.ruby.toLocaleString('en-US')}</span>
        </button>
      </div>

      {/* Right Side Tab to Open Friends */}
      {!friendsOpen && (
        <button
          onClick={() => {
            audio.click();
            setFriendsOpen(true);
          }}
          aria-label={t.friendsTeam}
          className="absolute right-[var(--safe-r)] top-[40%] -translate-y-1/2 pointer-events-auto h-14 w-7 bg-[#f5c400] hover:bg-[#ffd22b] text-[#0c0e13] flex items-center justify-center transition-colors shadow-lg"
          style={{ clipPath: 'polygon(0 14%, 100% 0, 100% 100%, 0 86%)' }}
        >
          <Users className="w-4 h-4" />
        </button>
      )}

      {/* Subtle Bottom Center Prompt for 3D Emote (desktop only) */}
      <div className="hidden md:block short:hidden absolute bottom-[64px] left-1/2 -translate-x-1/2 text-[11px] text-white/55 tracking-wide pointer-events-none whitespace-nowrap">
        {t.dragHintLobby}
      </div>

      {/* Bottom-Left Chat Line & Main Navigation */}
      <div className="absolute bottom-2 left-2 sm:bottom-4 sm:left-4 short:bottom-1.5 short:left-2 pointer-events-auto flex flex-col gap-1.5 short:gap-1 w-[calc(100%-212px)] sm:w-[calc(100%-270px)] short:w-[calc(100%-224px)] max-w-[490px] short:max-w-[390px]">
        <button
          onClick={() => {
            audio.click();
            setChatOpen((v) => !v);
          }}
          className="flex items-center gap-2 h-7 sm:h-8 short:h-6 px-2.5 tac-panel hover:bg-[#1f2533] text-left skew-tab w-full"
        >
          <MessageSquare className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-[#f5c400] shrink-0" />
          <span className="text-[10.5px] sm:text-xs short:text-[10px] text-white/80 truncate">
            {lastChat ? `${lastChat.name}: ${lastChat.msg}` : t.chatPlaceholder}
          </span>
        </button>

        <div className="flex items-center h-10 sm:h-11 short:h-8 tac-panel border-r-2 border-r-[#e0202a] skew-tab divide-x divide-white/10 overflow-hidden">
          {[
            { icon: Shirt, label: t.vault, gold: false, action: onOpenVault },
            { icon: User, label: t.character, gold: false, action: onOpenQuickLook },
            { icon: PawPrint, label: t.pet, gold: true, action: () => onOpenModal('pet') },
            { icon: Crosshair, label: t.armory, gold: false, action: onOpenArmory },
            { icon: Zap, label: t.skill, gold: true, action: () => onOpenModal('operators') },
          ].map((nav) => {
            const Icon = nav.icon;
            return (
              <button
                key={nav.label}
                onClick={() => {
                  audio.click();
                  nav.action();
                }}
                className="flex-1 h-full flex items-center justify-center gap-1 hover:bg-white/10 active:bg-white/15 transition-colors px-1 min-w-0"
                title={nav.label}
              >
                <Icon className={`w-3.5 h-3.5 sm:w-4 sm:h-4 short:w-3.5 short:h-3.5 shrink-0 ${nav.gold ? 'text-[#f5c400]' : 'text-white'}`} />
                <span className="hidden sm:inline short:hidden lg:inline text-[10px] font-bold italic tracking-wider whitespace-nowrap truncate" style={{ fontFamily: 'var(--font-tech)' }}>
                  {nav.label}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Bottom-Right Mode Selector & DEPLOY CTA */}
      <div className="absolute bottom-2 right-2 sm:bottom-4 sm:right-4 short:bottom-1.5 short:right-2 pointer-events-auto flex flex-col gap-1.5 short:gap-1 w-[192px] sm:w-[244px] short:w-[196px]">
        <div className="flex items-center justify-end gap-1.5">
          <button
            onClick={() => {
              audio.click();
              onOpenModal('loadout');
            }}
            className="h-7 px-2.5 tac-card hover:border-[#f5c400] flex items-center gap-1.5 text-[10px] font-bold tracking-wider transition-colors"
            title={t.loadoutTitle}
          >
            <Package className="w-3.5 h-3.5 shrink-0" style={{ color: activeLoadout.color }} />
            <span className="text-white/65">{t.loadout}:</span>
            <span style={{ color: activeLoadout.color }}>{activeLoadout.shortTag}</span>
          </button>
          {teamSize > 1 && (
            <button
              onClick={() => {
                audio.click();
                onLeaveTeam();
              }}
              className="h-7 px-2.5 tac-card hover:border-[#e0202a] flex items-center gap-1 text-[10px] font-bold text-white/80 hover:text-white shrink-0"
            >
              <LogOut className="w-3 h-3" />
              <span>{teamMembers.length + 1}/{teamSize}</span>
            </button>
          )}
        </div>

        <div className="relative">
          {teamPickerOpen && (
            <div className="absolute bottom-full mb-1.5 right-0 w-full tac-panel shadow-2xl z-30">
              {[
                { label: 'Solo', n: 1 },
                { label: 'Duo', n: 2 },
                { label: 'Trio', n: 3 },
                { label: 'Squad', n: 4 },
                { label: '5-Stack', n: 5 },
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
                    teamSize === s.n ? 'bg-[#f5c400] text-[#0c0e13]' : 'text-white hover:bg-white/10'
                  }`}
                >
                  <span>{s.label}</span>
                  <span className="tabular-nums opacity-75 font-mono">{s.n}P</span>
                </button>
              ))}
            </div>
          )}

          <div className="h-10 sm:h-12 short:h-9 px-2.5 tac-panel border-[#f5c400]/25 flex items-center justify-between gap-2 hover:border-[#f5c400]/70 hover:bg-[#1e2636] transition-colors chamfer-sm">
            <button
              type="button"
              onClick={() => {
                audio.click();
                onOpenModal('modes');
              }}
              className="flex-1 min-w-0 text-left h-full flex flex-col justify-center"
            >
              <div
                className="text-[11px] sm:text-sm short:text-[11px] font-bold italic tracking-wider text-white truncate"
                style={{ fontFamily: 'var(--font-tech)' }}
              >
                {modeDef.title}
              </div>
              <div className="flex items-center gap-1 text-[10px] sm:text-[11px] short:text-[9px] text-white/65 truncate">
                <MapPin className="w-3 h-3 shrink-0 text-[#f5c400]" />
                <span className="truncate">{modeDef.subtitle}</span>
              </div>
            </button>
            <button
              type="button"
              onClick={() => {
                audio.click();
                setTeamPickerOpen((v) => !v);
              }}
              className="h-7 sm:h-8 short:h-6 px-2 bg-white/10 hover:bg-[#f5c400] hover:text-[#0c0e13] flex items-center gap-1 text-[11px] short:text-[10px] font-black tabular-nums chamfer-sm transition-colors shrink-0"
              title={t.team}
              aria-label={t.team}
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
            aria-label={t.vaultTitle}
            className="w-10 sm:w-12 short:w-9 h-full tac-card hover:border-[#f5c400] flex items-center justify-center shrink-0 transition-colors"
          >
            <Box className="w-4 h-4 sm:w-5 sm:h-5 text-[#f5c400]" />
          </button>
          <button
            onClick={() => {
              audio.unlock();
              audio.matchStart();
              onStartMatch();
            }}
            className="flex-1 h-full tac-btn-primary tac-sheen text-lg sm:text-2xl short:text-base tracking-wider"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            {t.deploy}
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
                const am = (i * 45 * Math.PI) / 180;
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
                      fill="rgba(12,15,22,0.94)"
                      stroke="rgba(245,196,0,0.45)"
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
              className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-14 h-14 rounded-full bg-[#0f131b] border border-white/25 text-white flex items-center justify-center hover:border-[#e0202a]"
              aria-label={t.close}
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>
      )}

      {/* Friends & Squad Drawer */}
      {friendsOpen && (
        <div className="absolute right-0 top-12 sm:top-14 short:top-9 bottom-28 sm:bottom-32 short:bottom-1.5 w-[264px] sm:w-[300px] short:w-[260px] tac-panel-accent pointer-events-auto z-40 flex flex-col shadow-2xl">
          <button
            onClick={() => setFriendsOpen(false)}
            aria-label={t.close}
            className="absolute -left-7 top-1/2 -translate-y-1/2 w-7 h-16 bg-[#f5c400] text-[#0c0e13] flex items-center justify-center"
            style={{ clipPath: 'polygon(100% 0, 100% 100%, 0 85%, 0 15%)' }}
          >
            <ChevronRight className="w-4 h-4" />
          </button>

          <div className="p-3 border-b border-white/12">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-bold italic tracking-widest text-[#f5c400]" style={{ fontFamily: 'var(--font-tech)' }}>
                {t.friendsTeam}
              </span>
              <span className="text-[10.5px] text-white/60 tabular-nums font-mono">
                {t.team} {teamMembers.length + 1}/{teamSize}
              </span>
            </div>
            <div className="flex gap-1 bg-white/5 p-0.5">
              {[
                { idx: 0 as const, label: t.listTab },
                { idx: 1 as const, label: t.addTab },
                { idx: 2 as const, label: t.historyTab },
              ].map((tb) => (
                <button
                  key={tb.idx}
                  onClick={() => setFriendsTab(tb.idx)}
                  className={`flex-1 h-7 text-[11px] font-bold chamfer-sm transition-colors ${
                    friendsTab === tb.idx ? 'bg-[#f5c400] text-[#0c0e13]' : 'text-white/65 hover:text-white'
                  }`}
                >
                  {tb.label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex-1 overflow-y-auto p-3 space-y-2">
            {friendsTab === 0 && (
              <>
                <div className="flex items-center tac-card px-2.5 h-8 mb-2">
                  <Search className="w-3.5 h-3.5 text-white/45 mr-2 shrink-0" />
                  <input
                    value={friendSearch}
                    onChange={(e) => setFriendSearch(e.target.value)}
                    placeholder={t.searchNick}
                    className="bg-transparent outline-none text-xs text-white w-full placeholder:text-white/40"
                  />
                </div>
                {acceptedFriends.map((f) => {
                  const inTeam = teamMembers.some((m) => m.uid === f.uid);
                  const full = teamMembers.length >= teamSize - 1;
                  return (
                    <div key={f.uid} className="flex items-center gap-2.5 p-2 tac-card">
                      <div className="w-8 h-8 bg-[#1e2432] flex items-center justify-center text-xs font-black text-[#f5c400] shrink-0 chamfer-sm">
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
                        className="h-7 px-2.5 text-[11px] font-black bg-[#f5c400] text-[#0c0e13] chamfer-sm disabled:opacity-35"
                      >
                        {inTeam ? t.team.toUpperCase() : '+'}
                      </button>
                    </div>
                  );
                })}
                {teamSize < 2 && (
                  <p className="text-[11px] text-white/50 pt-1 leading-snug">
                    {lang === 'id'
                      ? 'Ubah ukuran tim ke Duo/Squad di kanan bawah untuk mengundang teman.'
                      : 'Switch squad size to Duo/Squad in the bottom right to invite friends.'}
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
                    placeholder={t.playerIdPlaceholder}
                    inputMode="numeric"
                    className="flex-1 h-8 px-2.5 tac-card text-xs outline-none"
                  />
                  <button type="submit" className="h-8 px-3 bg-[#f5c400] text-[#0c0e13] text-xs font-black flex items-center gap-1 chamfer-sm">
                    <UserPlus className="w-3.5 h-3.5" />
                  </button>
                </form>
                {pendingFriends.length === 0 ? (
                  <p className="text-xs text-white/50 text-center py-4">{t.noRequests}</p>
                ) : (
                  pendingFriends.map((r) => (
                    <div key={r.docId || r.uid} className="flex items-center justify-between p-2 tac-card">
                      <span className="text-xs font-bold truncate">{r.name}</span>
                      {r.status === 'pending-in' && r.docId ? (
                        <div className="flex gap-1">
                          <button
                            onClick={() => onRespondFriendReq(r.docId!, 'accepted')}
                            className="px-2 py-1 text-[10px] font-bold bg-[#22c55e] text-black chamfer-sm"
                          >
                            OK
                          </button>
                          <button
                            onClick={() => onRespondFriendReq(r.docId!, 'declined')}
                            className="px-2 py-1 text-[10px] font-bold bg-[#ef4444] text-white chamfer-sm"
                          >
                            X
                          </button>
                        </div>
                      ) : (
                        <span className="text-[10px] text-white/50">{lang === 'id' ? 'Menunggu' : 'Pending'}</span>
                      )}
                    </div>
                  ))
                )}
              </>
            )}

            {friendsTab === 2 && (
              <>
                {invites.length === 0 ? (
                  <p className="text-xs text-white/50 text-center py-4">{t.noHistory}</p>
                ) : (
                  invites.slice(0, 12).map((inv) => (
                    <div key={inv.id} className="p-2 tac-card text-xs">
                      <div className="font-bold">{inv.direction === 'out' ? inv.toName : inv.fromName}</div>
                      <div className="text-[10px] text-white/55">
                        {inv.direction === 'out'
                          ? lang === 'id' ? 'Terkirim' : 'Outgoing'
                          : lang === 'id' ? 'Masuk' : 'Incoming'}{' '}
                        · {inv.status}
                      </div>
                    </div>
                  ))
                )}
              </>
            )}
          </div>
        </div>
      )}

      {/* Global Chat Drawer */}
      {chatOpen && (
        <div className="absolute left-2 sm:left-4 bottom-20 sm:bottom-24 short:top-9 short:bottom-[64px] w-[min(92vw,340px)] h-[240px] short:h-auto tac-panel-accent pointer-events-auto z-40 flex flex-col shadow-2xl">
          <div className="h-9 px-3 bg-[#090c12] flex items-center justify-between border-b border-white/12">
            <span className="text-xs font-bold tracking-widest text-[#f5c400]" style={{ fontFamily: 'var(--font-tech)' }}>
              {t.globalChat}
            </span>
            <button onClick={() => setChatOpen(false)} aria-label={t.close} className="text-white/60 hover:text-white">
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="flex-1 overflow-y-auto p-3 space-y-2.5">
            {chatMessages.map((m) => (
              <div key={m.id} className="flex items-start gap-2">
                <div className="w-7 h-7 shrink-0 border border-white/15 overflow-hidden bg-black chamfer-sm">
                  <AvatarGlyph avatar={m.avatar} look={m.look} />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="text-[11px] font-bold text-[#f5c400] truncate">{m.name}</div>
                  <div className="text-xs text-white/90 break-words leading-snug">{m.msg}</div>
                </div>
              </div>
            ))}
          </div>
          <form onSubmit={handleChatSend} className="p-2 bg-[#090c12] flex gap-1.5 border-t border-white/12">
            <input
              value={chatInput}
              maxLength={140}
              onChange={(e) => setChatInput(e.target.value)}
              placeholder={lang === 'id' ? 'Ketik pesan...' : 'Type message...'}
              className="flex-1 h-8 px-2.5 tac-card text-xs text-white outline-none focus:border-[#f5c400]"
            />
            <button type="submit" className="h-8 px-3 bg-[#f5c400] hover:bg-[#ffd22b] text-[#0c0e13] flex items-center justify-center chamfer-sm">
              <Send className="w-3.5 h-3.5" />
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
